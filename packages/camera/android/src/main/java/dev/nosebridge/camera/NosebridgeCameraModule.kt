package dev.nosebridge.camera

import com.meta.wearable.dat.camera.addCamera
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.jni.worklets.Worklet
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NosebridgeCameraModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NosebridgeCamera")

    Function("addCamera") { session: NBDeviceSession, configuration: StreamConfigurationRecord ->
      val config = configuration.toSDK()
      val camera = session.session.addCamera(config).unwrap()
      NBCamera(appContext, camera, session, config)
    }

    Class("Camera", NBCamera::class) {
      Property("state") { ref: NBCamera -> CameraMap.cameraState(ref.camera.state.value) }
      Property("stream") { ref: NBCamera -> ref.stream }
      Property("photo") { ref: NBCamera -> ref.photo }
      Function("stop") { ref: NBCamera -> ref.stop() }
    }

    Class("CameraStream", NBCameraStream::class) {
      Property("state") { ref: NBCameraStream -> CameraMap.streamState(ref.stream.state.value) }
      Property("configuration") { ref: NBCameraStream -> CameraMap.configuration(ref.configuration) }
      Function("start") { ref: NBCameraStream -> ref.start() }
      Function("stop") { ref: NBCameraStream -> ref.stream.stop() }
      // `format` is iOS only: the glasses choose the photo format on Android.
      AsyncFunction("capturePhoto") Coroutine { ref: NBCameraStream, _: Map<String, Any?>? -> ref.capturePhoto() }
      AsyncFunction("takeSnapshot") Coroutine { ref: NBCameraStream -> ref.takeSnapshot() }
      Property("isRecording") { ref: NBCameraStream -> ref.isRecording }
      Function("startRecording") { ref: NBCameraStream, options: Map<String, Any?>? ->
        ref.startRecording(audio = options?.get("audio") as? Boolean ?: true)
      }
      AsyncFunction("stopRecording") Coroutine { ref: NBCameraStream -> ref.stopRecording() }
      // `installOnUIRuntime()` (called from JS) gives Expo the worklets UI runtime.
      Function("setFrameProcessor") { ref: NBCameraStream, worklet: Worklet, options: FrameProcessorOptionsRecord ->
        ref.setFrameProcessor(NBFrameProcessor(worklet, appContext.uiRuntime, options))
      }
      Function("removeFrameProcessor") { ref: NBCameraStream -> ref.setFrameProcessor(null) }
    }

    Class("CameraPhoto", NBCameraPhoto::class) {
      Property("state") { ref: NBCameraPhoto -> ref.state }
      // The capability starts with the camera on Android.
      Function("start") { _: NBCameraPhoto -> }
      Function("stop") { ref: NBCameraPhoto -> ref.stop() }
      AsyncFunction("capture") Coroutine { ref: NBCameraPhoto, options: Map<String, Any?>? ->
        ref.capture(
          CameraMap.photoResolution(options?.get("resolution") as? String ?: "medium"),
          CameraMap.photoQuality(options?.get("quality") as? String ?: "medium"),
        )
      }
    }

    View(NosebridgeCameraView::class) {
      Prop("stream") { view: NosebridgeCameraView, stream: NBCameraStream? -> view.stream = stream }
      Prop("resizeMode") { view: NosebridgeCameraView, mode: String? -> view.resizeMode = mode ?: "contain" }
    }
  }
}
