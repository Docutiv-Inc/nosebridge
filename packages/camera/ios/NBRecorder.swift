import AVFoundation
import CoreMedia
import MWDATCamera
import NosebridgeCore

/// Records a stream to an MP4 file. `hevc` streams are written as they arrive (no re-encoding);
/// `raw` streams are encoded to H.264. Audio, when the stream has it, is encoded to AAC.
///
/// Every SDK callback hops onto `queue`, so the writer is only touched from one thread.
final class NBRecorder: NBFrameConsumer {
  struct Result {
    let url: URL
    let duration: Double
    let width: Int
    let height: Int
    let hasAudio: Bool
  }

  private let queue = DispatchQueue(label: "dev.nosebridge.camera.recorder")
  private let url: URL
  private let includeAudio: Bool
  private var writer: AVAssetWriter?
  private var videoInput: AVAssetWriterInput?
  private var audioInput: AVAssetWriterInput?
  private var audioFormat: CMAudioFormatDescription?
  private var firstVideoTime: CMTime?
  private var lastVideoTime: CMTime = .zero
  /// Added to audio timestamps when the glasses' audio clock doesn't match the video clock.
  private var audioOffset: CMTime?
  private var size: (width: Int, height: Int) = (0, 0)
  private var failure: Error?
  private var finishing = false

  init(url: URL, includeAudio: Bool, audioFormat: AVAudioFormat?) {
    self.url = url
    self.includeAudio = includeAudio
    if let audioFormat {
      self.audioFormat = Self.formatDescription(audioFormat)
    }
  }

  private static func formatDescription(_ format: AVAudioFormat) -> CMAudioFormatDescription? {
    var description: CMAudioFormatDescription?
    CMAudioFormatDescriptionCreate(
      allocator: kCFAllocatorDefault,
      asbd: format.streamDescription,
      layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil,
      formatDescriptionOut: &description
    )
    return description
  }

  // MARK: NBFrameConsumer

  func stream(_ stream: NBCameraStream, didReceive frame: VideoFrame) {
    let buffer = frame.sampleBuffer
    queue.async { self.append(video: buffer) }
  }

  func stream(_ stream: NBCameraStream, didReceive audio: AudioFrame) {
    guard includeAudio else { return }
    let pcm = audio.pcmBuffer
    let time = audio.presentationTimeStamp
    queue.async { self.append(audio: pcm, at: time) }
  }

  // MARK: Writing

  private func append(video buffer: CMSampleBuffer) {
    guard !finishing, failure == nil, let format = CMSampleBufferGetFormatDescription(buffer) else { return }
    let time = CMSampleBufferGetPresentationTimeStamp(buffer)

    if writer == nil {
      // A passthrough file must start on a key frame, or players show garbage until the next one.
      guard isKeyFrame(buffer) else { return }
      do {
        try startWriter(format: format, at: time)
      } catch {
        failure = error
        return
      }
    }
    guard let videoInput, videoInput.isReadyForMoreMediaData, time > lastVideoTime || firstVideoTime == time else {
      return
    }
    if videoInput.append(buffer) {
      lastVideoTime = time
    } else if let error = writer?.error {
      failure = error
    }
  }

  private func startWriter(format: CMFormatDescription, at time: CMTime) throws {
    let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
    let dimensions = CMVideoFormatDescriptionGetDimensions(format)
    size = (Int(dimensions.width), Int(dimensions.height))

    let compressed = CMFormatDescriptionGetMediaSubType(format) == kCMVideoCodecType_HEVC
    let settings: [String: Any]? = compressed ? nil : [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: dimensions.width,
      AVVideoHeightKey: dimensions.height,
    ]
    let video = AVAssetWriterInput(mediaType: .video, outputSettings: settings, sourceFormatHint: compressed ? format : nil)
    video.expectsMediaDataInRealTime = true
    guard writer.canAdd(video) else {
      throw NBException(code: "RECORDING_FAILED", message: "The video can't be written to an MP4 file")
    }
    writer.add(video)

    if includeAudio, let audioFormat {
      addAudioInput(to: writer, format: audioFormat)
    }

    guard writer.startWriting() else {
      throw writer.error ?? NBException(code: "RECORDING_FAILED", message: "The recording couldn't start")
    }
    writer.startSession(atSourceTime: time)
    self.writer = writer
    videoInput = video
    firstVideoTime = time
    lastVideoTime = time
  }

  private func addAudioInput(to writer: AVAssetWriter, format: CMAudioFormatDescription) {
    guard let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(format)?.pointee else { return }
    // No fixed bit rate: the AAC encoder's limits depend on the sample rate (64 kbps is too much
    // for 16 kHz mono), so it picks one itself.
    let input = AVAssetWriterInput(mediaType: .audio, outputSettings: [
      AVFormatIDKey: kAudioFormatMPEG4AAC,
      AVSampleRateKey: asbd.mSampleRate,
      AVNumberOfChannelsKey: asbd.mChannelsPerFrame,
    ])
    input.expectsMediaDataInRealTime = true
    if writer.canAdd(input) {
      writer.add(input)
      audioInput = input
    }
  }

  private func append(audio pcm: AVAudioPCMBuffer, at time: CMTime) {
    guard !finishing, failure == nil else { return }
    if audioFormat == nil {
      // Audio inputs have to exist before writing starts. The stream usually knows the format
      // already; if audio only starts now, a recording that already began has no audio track.
      audioFormat = Self.formatDescription(pcm.format)
      if writer != nil { return }
    }
    guard let firstVideoTime, let audioInput, let audioFormat, audioInput.isReadyForMoreMediaData else { return }

    if audioOffset == nil {
      // The SDK doesn't promise that audio and video share a clock. When they are far apart,
      // line the audio up with the latest video frame instead.
      let gap = CMTimeAbsoluteValue(CMTimeSubtract(time, lastVideoTime))
      audioOffset = gap > CMTime(seconds: 1, preferredTimescale: 600) ? CMTimeSubtract(lastVideoTime, time) : .zero
    }
    let start = CMTimeAdd(time, audioOffset ?? .zero)
    guard start >= firstVideoTime, let sample = makeSampleBuffer(pcm, format: audioFormat, at: start) else { return }
    if !audioInput.append(sample), let error = writer?.error {
      failure = error
    }
  }

  private func makeSampleBuffer(_ pcm: AVAudioPCMBuffer, format: CMAudioFormatDescription, at time: CMTime) -> CMSampleBuffer? {
    let frames = CMItemCount(pcm.frameLength)
    guard frames > 0 else { return nil }
    var timing = CMSampleTimingInfo(
      duration: CMTime(value: 1, timescale: CMTimeScale(pcm.format.sampleRate)),
      presentationTimeStamp: time,
      decodeTimeStamp: .invalid
    )
    var sample: CMSampleBuffer?
    guard CMSampleBufferCreate(
      allocator: kCFAllocatorDefault, dataBuffer: nil, dataReady: false,
      makeDataReadyCallback: nil, refcon: nil, formatDescription: format,
      sampleCount: frames, sampleTimingEntryCount: 1, sampleTimingArray: &timing,
      sampleSizeEntryCount: 0, sampleSizeArray: nil, sampleBufferOut: &sample
    ) == noErr, let sample else { return nil }
    guard CMSampleBufferSetDataBufferFromAudioBufferList(
      sample, blockBufferAllocator: kCFAllocatorDefault, blockBufferMemoryAllocator: kCFAllocatorDefault,
      flags: 0, bufferList: pcm.audioBufferList
    ) == noErr else { return nil }
    return sample
  }

  private func isKeyFrame(_ buffer: CMSampleBuffer) -> Bool {
    guard let attachments = CMSampleBufferGetSampleAttachmentsArray(buffer, createIfNecessary: false),
          CFArrayGetCount(attachments) > 0 else {
      return true
    }
    let dict = unsafeBitCast(CFArrayGetValueAtIndex(attachments, 0), to: CFDictionary.self) as NSDictionary
    return (dict[kCMSampleAttachmentKey_NotSync] as? Bool) != true
  }

  // MARK: Finishing

  /// Finishes the file. Fails when no key frame arrived, so there's nothing to play.
  func finish(completion: @escaping (Swift.Result<Result, NBException>) -> Void) {
    queue.async {
      self.finishing = true
      if let failure = self.failure {
        self.writer?.cancelWriting()
        completion(.failure(NBException(code: "RECORDING_FAILED", message: failure.localizedDescription)))
        return
      }
      guard let writer = self.writer, let first = self.firstVideoTime else {
        completion(.failure(NBException(code: "NO_FRAME", message: "No video arrived while recording")))
        return
      }
      let duration = CMTimeSubtract(self.lastVideoTime, first).seconds
      self.videoInput?.markAsFinished()
      self.audioInput?.markAsFinished()
      writer.endSession(atSourceTime: self.lastVideoTime)
      writer.finishWriting {
        if writer.status == .completed {
          completion(.success(Result(
            url: self.url,
            duration: duration,
            width: self.size.width,
            height: self.size.height,
            hasAudio: self.audioInput != nil
          )))
        } else {
          completion(.failure(NBException(
            code: "RECORDING_FAILED",
            message: writer.error?.localizedDescription ?? "The recording couldn't be saved"
          )))
        }
      }
    }
  }

  func cancel() {
    queue.async {
      self.finishing = true
      self.writer?.cancelWriting()
      try? FileManager.default.removeItem(at: self.url)
    }
  }
}
