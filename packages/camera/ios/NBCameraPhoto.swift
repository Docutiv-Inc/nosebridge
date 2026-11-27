import ExpoModulesCore
import ImageIO
import MWDATCamera
import MWDATCore
import NosebridgeCore

/// JS `CameraPhoto`: high-quality still photos taken by the glasses and transferred as files,
/// independently of the video stream (`camera.photo`). Experimental in DAT 1.1.
public final class NBCameraPhoto: SharedObject, @unchecked Sendable {
  public let photo: MWDATCamera.Photo
  private let lock = NSLock()
  private var tokens: [any AnyListenerToken] = []
  private var pending: Promise?
  private var pendingTimeout: DispatchWorkItem?
  /// `Photo` only publishes its state; the listener reports the current value right away.
  private var currentState: PhotoState = .stopped

  init(photo: MWDATCamera.Photo) {
    self.photo = photo
    super.init()
    tokens.append(photo.statePublisher.listen { [weak self] state in
      guard let self else { return }
      self.lock.lock()
      self.currentState = state
      self.lock.unlock()
      self.emit(event: "onStateChange", payload: ["state": CameraMap.photoState(state)])
    })
    tokens.append(photo.transferProgressPublisher.listen { [weak self] progress in
      self?.emit(event: "onTransferProgress", payload: [
        "bytesReceived": Double(progress.bytesReceived),
        "totalBytes": Double(progress.totalBytes),
        "fraction": progress.fraction,
      ])
    })
    tokens.append(photo.errorPublisher.listen { [weak self] error in
      guard let self else { return }
      self.finish(with: .failure(NBException(error)))
      self.emit(event: "onError", payload: NBError.event(for: error))
    })
    tokens.append(photo.photoDataPublisher.listen { [weak self] data in
      self?.finish(with: .success(data))
    })
  }

  var state: String {
    lock.lock()
    defer { lock.unlock() }
    return CameraMap.photoState(currentState)
  }

  func capture(resolution: PhotoResolution, quality: PhotoQuality, promise: Promise) {
    lock.lock()
    if pending != nil {
      lock.unlock()
      promise.reject(NBException(code: "CAPTURE_IN_PROGRESS", message: "A photo capture is already in progress"))
      return
    }
    guard case .started = currentState else {
      lock.unlock()
      promise.reject(NBException(code: "NOT_READY", message: "Start the photo capability and wait for 'started' before capturing"))
      return
    }
    pending = promise
    // Full-resolution photos travel over Wi-Fi and can take a while; errors arrive through
    // `errorPublisher`, so this is only a safety net.
    let timeout = DispatchWorkItem { [weak self] in
      self?.finish(with: .failure(NBException(code: "TIMEOUT", message: "No photo arrived from the glasses")))
    }
    pendingTimeout = timeout
    lock.unlock()

    DispatchQueue.global().asyncAfter(deadline: .now() + 60, execute: timeout)
    photo.capturePhoto(resolution: resolution, quality: quality)
  }

  private func finish(with result: Result<PhotoCaptureData, NBException>) {
    lock.lock()
    let promise = pending
    pending = nil
    pendingTimeout?.cancel()
    pendingTimeout = nil
    lock.unlock()
    guard let promise else { return }

    switch result {
    case let .failure(error):
      promise.reject(error)
    case let .success(capture):
      do {
        promise.resolve(try PhotoFiles.save(capture))
      } catch {
        promise.reject(NBException(code: "INTERNAL_ERROR", message: "Could not save the photo: \(error.localizedDescription)"))
      }
    }
  }

  func cancelListeners() {
    lock.lock()
    let tokens = self.tokens
    self.tokens.removeAll()
    lock.unlock()
    finish(with: .failure(NBException(code: "NOT_READY", message: "The photo capability was stopped")))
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

/// Saves a standalone capture and describes it for JS. The glasses send JPEG or HEIC bytes without
/// saying which, so the format and size come from the image data itself.
enum PhotoFiles {
  static func save(_ capture: PhotoCaptureData) throws -> [String: Any] {
    let source = CGImageSourceCreateWithData(capture.imageData as CFData, nil)
    let type = source.flatMap { CGImageSourceGetType($0) } as String?
    let format = type?.contains("heic") == true || type?.contains("heif") == true ? "heic" : "jpeg"
    let properties = source.flatMap { CGImageSourceCopyPropertiesAtIndex($0, 0, nil) } as? [CFString: Any]
    var width = properties?[kCGImagePropertyPixelWidth] as? Int ?? 0
    var height = properties?[kCGImagePropertyPixelHeight] as? Int ?? 0
    // Orientations 5–8 rotate the image by 90°: report the size people see.
    if let orientation = properties?[kCGImagePropertyOrientation] as? Int, (5...8).contains(orientation) {
      swap(&width, &height)
    }
    let url = try MediaFiles.write(capture.imageData, extension: format == "heic" ? "heic" : "jpg")
    return [
      "uri": url.absoluteString,
      "format": format,
      "width": width,
      "height": height,
      "timestamp": capture.timestamp.timeIntervalSince1970 * 1000,
    ]
  }
}
