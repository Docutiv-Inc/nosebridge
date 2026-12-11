import ExpoModulesCore
import ImageIO
import MWDATCamera
import MWDATCore
import NosebridgeCore

/// JS `CameraPhoto`: high-quality still photos taken by the glasses and transferred as files,
/// independently of the video stream (`camera.photo`). Experimental in DAT 1.1.
///
/// Two things the SDK leaves to the app, handled here the way Meta's BirdSpotter sample does:
/// - **Nothing powers the sensor but the video stream.** `Photo.start()` on a cold camera stays
///   `starting`, so `start()` runs the stream until frames flow, starts the photo capability, and
///   stops the stream again once it's `started`.
/// - **Stills and frames compete for the sensor.** A capture while the stream runs fails at once,
///   so `capture` waits for a stopping stream to let go first.
public final class NBCameraPhoto: SharedObject, @unchecked Sendable {
  public let photo: MWDATCamera.Photo
  private let camera: Camera
  private let lock = NSLock()
  private var tokens: [any AnyListenerToken] = []
  private var pending: Promise?
  private var pendingTimeout: DispatchWorkItem?
  /// `Photo` only publishes its state; the listener reports the current value right away.
  private var currentState: PhotoState = .stopped
  /// Set while `start()` runs the stream only to wake the sensor.
  private var wakingStream = false
  private var wakeStartedPhoto = false
  private var wakeToken: (any AnyListenerToken)?

  /// A capture fails when no bytes arrive for this long. Transfer progress resets it, so a large
  /// photo on a slow link isn't cut off; Meta's sample expects about a second for one photo.
  private static let stallTimeout: TimeInterval = 20
  /// How long `capture` waits for a stopping stream to release the sensor.
  private static let streamReleaseTimeout: TimeInterval = 3

  init(camera: Camera) {
    self.camera = camera
    self.photo = camera.photo
    super.init()
    tokens.append(photo.statePublisher.listen { [weak self] state in
      self?.photoStateChanged(state)
    })
    tokens.append(photo.transferProgressPublisher.listen { [weak self] progress in
      guard let self else { return }
      self.armTimeout()
      self.emit(event: "onTransferProgress", payload: [
        "bytesReceived": Double(progress.bytesReceived),
        "totalBytes": Double(progress.totalBytes),
        "fraction": progress.fraction,
      ])
    })
    tokens.append(photo.errorPublisher.listen { [weak self] error in
      guard let self else { return }
      let code = CameraMap.photoErrorCode(error)
      let message = CameraMap.photoErrorMessage(error)
      self.finish(with: .failure(NBException(code: code, message: message)))
      self.emit(event: "onError", payload: ["code": code, "message": message])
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

  // MARK: Start and stop

  func start() {
    // A camera that's already up (its stream is running, or ran) needs no waking.
    if camera.state == .started {
      photo.start()
      return
    }
    lock.lock()
    if wakingStream {
      lock.unlock()
      return
    }
    wakingStream = true
    wakeStartedPhoto = false
    lock.unlock()

    // The SDK calls the listener right away with the current state, so it's registered without
    // holding the lock, and the flag makes `photo.start()` run once.
    let token = camera.stream.statePublisher.listen { [weak self] state in
      guard let self, case .streaming = state else { return }
      self.lock.lock()
      let first = self.wakingStream && !self.wakeStartedPhoto
      if first {
        self.wakeStartedPhoto = true
      }
      self.lock.unlock()
      if first {
        self.photo.start()
      }
    }
    lock.lock()
    wakeToken = token
    lock.unlock()
    if case .streaming = camera.stream.state {
      return
    }
    camera.stream.start()
  }

  func stop() {
    lock.lock()
    let token = wakeToken
    wakeToken = nil
    let waking = wakingStream
    wakingStream = false
    lock.unlock()
    Task { await token?.cancel() }
    if waking {
      camera.stream.stop()
    }
    photo.stop()
  }

  private func photoStateChanged(_ state: PhotoState) {
    lock.lock()
    currentState = state
    let releaseStream = wakingStream && state == .started
    var token: (any AnyListenerToken)?
    if releaseStream {
      wakingStream = false
      token = wakeToken
      wakeToken = nil
    }
    lock.unlock()
    // The frames did their job: the stream has to go before a photo can be taken.
    if releaseStream {
      camera.stream.stop()
      Task { await token?.cancel() }
    }
    if state == .stopped || state == .stopping {
      finish(with: .failure(NBException(code: "NOT_READY", message: "The photo capability stopped")))
    }
    emit(event: "onStateChange", payload: ["state": CameraMap.photoState(state)])
  }

  // MARK: Capture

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
    lock.unlock()

    DispatchQueue.global().async { [weak self] in
      guard let self else { return }
      // `stop()` returns before the stream lets go of the sensor.
      let deadline = Date().addingTimeInterval(Self.streamReleaseTimeout)
      while case .stopping = self.camera.stream.state, Date() < deadline {
        Thread.sleep(forTimeInterval: 0.05)
      }
      self.armTimeout()
      self.photo.capturePhoto(resolution: resolution, quality: quality)
    }
  }

  /// (Re)starts the stall timeout of the pending capture, if any.
  private func armTimeout() {
    let timeout = DispatchWorkItem { [weak self] in
      self?.finish(with: .failure(NBException(code: "TIMEOUT", message: "No photo arrived from the glasses")))
    }
    lock.lock()
    guard pending != nil else {
      lock.unlock()
      return
    }
    pendingTimeout?.cancel()
    pendingTimeout = timeout
    lock.unlock()
    DispatchQueue.global().asyncAfter(deadline: .now() + Self.stallTimeout, execute: timeout)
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
    let tokens = self.tokens + (wakeToken.map { [$0] } ?? [])
    self.tokens.removeAll()
    wakeToken = nil
    wakingStream = false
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
