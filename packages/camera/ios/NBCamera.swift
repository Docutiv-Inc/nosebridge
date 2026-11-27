import ExpoModulesCore
import MWDATCamera
import MWDATCore
import NosebridgeCore

/// JS `Camera`.
public final class NBCamera: SharedObject, @unchecked Sendable {
  public let camera: Camera
  public let stream: NBCameraStream
  private var stateToken: (any AnyListenerToken)?
  private let photoLock = NSLock()
  private var _photo: NBCameraPhoto?

  /// Created on first use: most apps only stream, and the photo capability is experimental.
  var photo: NBCameraPhoto {
    photoLock.lock()
    defer { photoLock.unlock() }
    if let photo = _photo {
      return photo
    }
    let photo = NBCameraPhoto(photo: camera.photo)
    _photo = photo
    return photo
  }

  init(camera: Camera) {
    self.camera = camera
    self.stream = NBCameraStream(stream: camera.stream)
    super.init()
    stateToken = camera.statePublisher.listen { [weak self] state in
      self?.emit(event: "onStateChange", payload: ["state": CameraMap.cameraState(state)])
    }
  }

  /// Stopping the camera cascades to its stream and detaches it from the session.
  func stop() {
    camera.stop()
  }

  override public func sharedObjectWillRelease() {
    let token = stateToken
    stateToken = nil
    camera.stop()
    stream.cancelListeners()
    photoLock.lock()
    let photo = _photo
    photoLock.unlock()
    photo?.cancelListeners()
    Task {
      await token?.cancel()
    }
    super.sharedObjectWillRelease()
  }
}
