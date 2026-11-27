import ExpoModulesCore
import ExpoModulesWorklets
import MWDATCamera
import MWDATCore
import NosebridgeCore

public final class NosebridgeCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NosebridgeCamera")

    OnCreate {
      _ = CameraMap.registerErrorCodes
    }

    Function("addCamera") { (session: NBDeviceSession, configuration: StreamConfigurationRecord) throws -> NBCamera in
      let config = try configuration.toSDK()
      let camera: Camera?
      do {
        camera = try session.session.addCamera(config: config)
      } catch {
        throw NBException(error)
      }
      guard let camera else {
        throw NBException(code: "SESSION_IDLE", message: "The session must be started before adding a camera")
      }
      return NBCamera(camera: camera)
    }

    Class("Camera", NBCamera.self) {
      Property("state") { (ref: NBCamera) -> String in
        CameraMap.cameraState(ref.camera.state)
      }
      Property("stream") { (ref: NBCamera) -> NBCameraStream in
        ref.stream
      }
      Property("photo") { (ref: NBCamera) -> NBCameraPhoto in
        ref.photo
      }
      Function("stop") { (ref: NBCamera) in
        ref.stop()
      }
    }

    Class("CameraStream", NBCameraStream.self) {
      Property("state") { (ref: NBCameraStream) -> String in
        CameraMap.streamState(ref.stream.state)
      }
      Property("configuration") { (ref: NBCameraStream) -> [String: Any] in
        CameraMap.configuration(ref.stream.streamConfiguration)
      }
      Function("start") { (ref: NBCameraStream) in
        ref.stream.start()
      }
      Function("stop") { (ref: NBCameraStream) in
        ref.stream.stop()
      }
      AsyncFunction("capturePhoto") { (ref: NBCameraStream, options: [String: Any]?, promise: Promise) in
        do {
          let format = try CameraMap.photoFormat(options?["format"] as? String ?? "jpeg")
          ref.capturePhoto(format: format, promise: promise)
        } catch {
          promise.reject(error)
        }
      }
      AsyncFunction("takeSnapshot") { (ref: NBCameraStream) throws -> [String: Any] in
        try ref.snapshot()
      }
      Property("isRecording") { (ref: NBCameraStream) -> Bool in
        ref.isRecording
      }
      Function("startRecording") { (ref: NBCameraStream, options: [String: Any]?) throws in
        try ref.startRecording(audio: options?["audio"] as? Bool ?? true)
      }
      AsyncFunction("stopRecording") { (ref: NBCameraStream, promise: Promise) in
        ref.stopRecording(promise: promise)
      }
      // `installOnUIRuntime()` (called from JS) gives Expo the worklets UI runtime.
      Function("setFrameProcessor") { (ref: NBCameraStream, worklet: Worklet, options: FrameProcessorOptionsRecord) throws in
        guard let runtime = try self.appContext?.uiRuntime as? WorkletRuntime else {
          throw NBException(code: "WORKLETS_UNAVAILABLE", message: "The worklets UI runtime isn't installed. Is react-native-worklets installed?")
        }
        ref.setFrameProcessor(NBFrameProcessor(worklet: worklet, runtime: runtime, options: options))
      }
      Function("removeFrameProcessor") { (ref: NBCameraStream) in
        ref.setFrameProcessor(nil)
      }
    }

    Class("CameraPhoto", NBCameraPhoto.self) {
      Property("state") { (ref: NBCameraPhoto) -> String in
        ref.state
      }
      Function("start") { (ref: NBCameraPhoto) in
        ref.photo.start()
      }
      Function("stop") { (ref: NBCameraPhoto) in
        ref.photo.stop()
      }
      AsyncFunction("capture") { (ref: NBCameraPhoto, options: [String: Any]?, promise: Promise) in
        do {
          let resolution = try CameraMap.photoResolution(options?["resolution"] as? String ?? "medium")
          let quality = try CameraMap.photoQuality(options?["quality"] as? String ?? "medium")
          ref.capture(resolution: resolution, quality: quality, promise: promise)
        } catch {
          promise.reject(error)
        }
      }
    }

    View(NosebridgeCameraView.self) {
      Prop("stream") { (view: NosebridgeCameraView, stream: NBCameraStream?) in
        view.stream = stream
      }
      Prop("resizeMode") { (view: NosebridgeCameraView, mode: String?) in
        view.resizeMode = mode ?? "contain"
      }
    }
  }
}
