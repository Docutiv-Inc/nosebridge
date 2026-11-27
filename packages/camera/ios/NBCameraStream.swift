import AVFoundation
import CoreMedia
import ExpoModulesCore
import MWDATCamera
import MWDATCore
import NosebridgeCore
import UIKit

/// Receives every video frame of a stream on the SDK's delivery thread. Keep work short.
/// Public so other native modules (ML, WebRTC, recording) can consume frames without going
/// through JS: `NBCameraStream.addFrameConsumer(_:)`.
public protocol NBFrameConsumer: AnyObject {
  func stream(_ stream: NBCameraStream, didReceive frame: VideoFrame)
  /// Audio from the glasses, when the stream was configured with `audio` (experimental in DAT).
  func stream(_ stream: NBCameraStream, didReceive audio: AudioFrame)
}

extension NBFrameConsumer {
  public func stream(_ stream: NBCameraStream, didReceive audio: AudioFrame) {}
}

private final class WeakConsumer {
  weak var value: (any NBFrameConsumer)?
  init(_ value: any NBFrameConsumer) { self.value = value }
}

/// JS `CameraStream`.
public final class NBCameraStream: SharedObject, @unchecked Sendable {
  public let stream: MWDATCamera.Stream
  private let lock = NSLock()
  private var tokens: [any AnyListenerToken] = []
  private var consumers: [WeakConsumer] = []
  private var lastFrame: VideoFrame?
  private var recorder: NBRecorder?
  private var frameProcessor: NBFrameProcessor?
  /// The format of the stream's audio, once the first audio frame arrived.
  private(set) var audioFormat: AVAudioFormat?
  private var pendingPhoto: Promise?
  private var pendingPhotoTimeout: DispatchWorkItem?

  init(stream: MWDATCamera.Stream) {
    self.stream = stream
    super.init()
    tokens.append(stream.statePublisher.listen { [weak self] state in
      self?.emit(event: "onStateChange", payload: ["state": CameraMap.streamState(state)])
    })
    tokens.append(stream.errorPublisher.listen { [weak self] error in
      guard let self else { return }
      if case .photoCaptureFailed = error {
        self.finishPhoto(with: .failure(NBException(error)))
      }
      self.emit(event: "onError", payload: NBError.event(for: error))
    })
    tokens.append(stream.videoFramePublisher.listen { [weak self] frame in
      self?.deliver(frame)
    })
    tokens.append(stream.photoDataPublisher.listen { [weak self] photo in
      self?.finishPhoto(with: .success(photo))
    })
    if stream.streamConfiguration.audioCodec != nil {
      tokens.append(stream.audioFramePublisher.listen { [weak self] audio in
        self?.deliver(audio)
      })
    }
  }

  // MARK: Frames

  public func addFrameConsumer(_ consumer: any NBFrameConsumer) {
    lock.lock()
    consumers.removeAll { $0.value == nil || $0.value === consumer }
    consumers.append(WeakConsumer(consumer))
    let frame = lastFrame
    lock.unlock()
    // Show the last frame right away, for example when a view mounts during a pause.
    if let frame {
      consumer.stream(self, didReceive: frame)
    }
  }

  public func removeFrameConsumer(_ consumer: any NBFrameConsumer) {
    lock.lock()
    consumers.removeAll { $0.value == nil || $0.value === consumer }
    lock.unlock()
  }

  private func deliver(_ frame: VideoFrame) {
    lock.lock()
    lastFrame = frame
    let targets = consumers.compactMap(\.value)
    lock.unlock()
    for consumer in targets {
      consumer.stream(self, didReceive: frame)
    }
  }

  private func deliver(_ audio: AudioFrame) {
    lock.lock()
    if audioFormat == nil {
      audioFormat = audio.pcmBuffer.format
    }
    let targets = consumers.compactMap(\.value)
    lock.unlock()
    for consumer in targets {
      consumer.stream(self, didReceive: audio)
    }
  }

  func snapshot() throws -> [String: Any] {
    lock.lock()
    let frame = lastFrame
    lock.unlock()
    guard let frame, let image = frame.makeUIImage(), let data = image.jpegData(compressionQuality: 0.9) else {
      throw NBException(code: "NO_FRAME", message: "No video frame has been received yet")
    }
    let url = try MediaFiles.write(data, extension: "jpg")
    return [
      "uri": url.absoluteString,
      "width": Int(image.size.width * image.scale),
      "height": Int(image.size.height * image.scale),
    ]
  }

  // MARK: Frame processor

  /// Replaces the frame processor; `nil` removes it.
  func setFrameProcessor(_ processor: NBFrameProcessor?) {
    lock.lock()
    let previous = frameProcessor
    frameProcessor = processor
    consumers.removeAll { $0.value == nil || $0.value === previous }
    if let processor {
      consumers.append(WeakConsumer(processor))
    }
    lock.unlock()
  }

  // MARK: Recording

  var isRecording: Bool {
    lock.lock()
    defer { lock.unlock() }
    return recorder != nil
  }

  func startRecording(audio: Bool) throws {
    lock.lock()
    defer { lock.unlock() }
    guard recorder == nil else {
      throw NBException(code: "RECORDING_IN_PROGRESS", message: "The stream is already recording")
    }
    guard case .streaming = stream.state else {
      throw NBException(code: "NOT_STREAMING", message: "Recording needs a streaming stream")
    }
    let url = try MediaFiles.url(extension: "mp4")
    let withAudio = audio && stream.streamConfiguration.audioCodec != nil
    let recorder = NBRecorder(url: url, includeAudio: withAudio, audioFormat: withAudio ? audioFormat : nil)
    self.recorder = recorder
    consumers.removeAll { $0.value == nil }
    consumers.append(WeakConsumer(recorder))
  }

  func stopRecording(promise: Promise) {
    lock.lock()
    let recorder = self.recorder
    self.recorder = nil
    consumers.removeAll { $0.value == nil || $0.value === recorder }
    lock.unlock()
    guard let recorder else {
      promise.reject(NBException(code: "NOT_RECORDING", message: "The stream isn't recording"))
      return
    }
    recorder.finish { result in
      switch result {
      case let .success(recording):
        promise.resolve([
          "uri": recording.url.absoluteString,
          "duration": recording.duration,
          "width": recording.width,
          "height": recording.height,
          "hasAudio": recording.hasAudio,
        ])
      case let .failure(error):
        promise.reject(error)
      }
    }
  }

  // MARK: Photos

  func capturePhoto(format: PhotoCaptureFormat, promise: Promise) {
    lock.lock()
    if pendingPhoto != nil {
      lock.unlock()
      promise.reject(NBException(code: "CAPTURE_IN_PROGRESS", message: "A photo capture is already in progress"))
      return
    }
    pendingPhoto = promise
    // The SDK reports `photoCaptureFailed` after 10 s; this is only a safety net.
    let timeout = DispatchWorkItem { [weak self] in
      self?.finishPhoto(with: .failure(NBException(code: "TIMEOUT", message: "No photo arrived from the glasses")))
    }
    pendingPhotoTimeout = timeout
    lock.unlock()

    DispatchQueue.global().asyncAfter(deadline: .now() + 15, execute: timeout)
    if !stream.capturePhoto(format: format) {
      finishPhoto(with: .failure(NBException(
        code: "NOT_STREAMING",
        message: "The photo capture could not start. The stream must be streaming."
      )))
    }
  }

  private func finishPhoto(with result: Result<PhotoData, NBException>) {
    lock.lock()
    let promise = pendingPhoto
    pendingPhoto = nil
    pendingPhotoTimeout?.cancel()
    pendingPhotoTimeout = nil
    lock.unlock()
    guard let promise else { return }

    switch result {
    case let .failure(error):
      promise.reject(error)
    case let .success(photo):
      do {
        let format = CameraMap.photoFormatName(photo.format)
        let url = try MediaFiles.write(photo.data, extension: format == "heic" ? "heic" : "jpg")
        let image = UIImage(data: photo.data)
        promise.resolve([
          "uri": url.absoluteString,
          "format": format,
          "width": Int((image?.size.width ?? 0) * (image?.scale ?? 1)),
          "height": Int((image?.size.height ?? 0) * (image?.scale ?? 1)),
        ])
      } catch {
        promise.reject(NBException(code: "INTERNAL_ERROR", message: "Could not save the photo: \(error.localizedDescription)"))
      }
    }
  }

  // MARK: Lifecycle

  func cancelListeners() {
    lock.lock()
    let tokens = self.tokens
    self.tokens.removeAll()
    consumers.removeAll()
    let recorder = self.recorder
    self.recorder = nil
    frameProcessor = nil
    lock.unlock()
    // Nobody can ask for this file any more: the stream object is gone.
    recorder?.cancel()
    finishPhoto(with: .failure(NBException(code: "NOT_STREAMING", message: "The stream was stopped")))
    Task {
      for token in tokens {
        await token.cancel()
      }
    }
  }

  override public func sharedObjectWillRelease() {
    cancelListeners()
    super.sharedObjectWillRelease()
  }
}
