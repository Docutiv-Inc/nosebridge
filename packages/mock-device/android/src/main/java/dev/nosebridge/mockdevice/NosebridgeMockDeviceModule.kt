package dev.nosebridge.mockdevice

import android.net.Uri
import com.meta.wearable.dat.core.types.ChargingState
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionStatus
import com.meta.wearable.dat.core.types.ThermalLevel
import com.meta.wearable.dat.mockdevice.MockDeviceKit
import com.meta.wearable.dat.mockdevice.api.GlassesModel
import com.meta.wearable.dat.mockdevice.api.MockDeviceKitConfig
import com.meta.wearable.dat.mockdevice.api.MockDeviceKitInterface
import com.meta.wearable.dat.mockdevice.api.MockGlasses
import com.meta.wearable.dat.inputs.types.ButtonType
import com.meta.wearable.dat.inputs.types.CapturePressType
import com.meta.wearable.dat.inputs.types.DragAction
import com.meta.wearable.dat.inputs.types.InputSource
import com.meta.wearable.dat.mockdevice.api.camera.CameraFacing
import com.meta.wearable.dat.mockdevice.api.speech.MockSpeechSource
import com.meta.wearable.dat.motion.types.MotionSample
import com.meta.wearable.dat.motion.types.MotionSource
import com.meta.wearable.dat.motion.types.Quaternion
import com.meta.wearable.dat.motion.types.Vector3
import dev.nosebridge.core.NBException
import dev.nosebridge.core.NosebridgeRuntime
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.sharedobjects.SharedObject

class MockVector3Record : Record {
  @Field val x: Double = 0.0
  @Field val y: Double = 0.0
  @Field val z: Double = 0.0

  fun value() = Vector3(x.toFloat(), y.toFloat(), z.toFloat())
}

class MockQuaternionRecord : Record {
  @Field val x: Double = 0.0
  @Field val y: Double = 0.0
  @Field val z: Double = 0.0
  @Field val w: Double = 1.0

  fun value() = Quaternion(x.toFloat(), y.toFloat(), z.toFloat(), w.toFloat())
}

/** JS `MockMotionSample`: like `MotionSample` from @nosebridge/motion, every reading optional. */
class MockMotionSampleRecord : Record {
  /** Milliseconds on the device's clock. */
  @Field val timestamp: Double = 0.0
  @Field val accelerometer: MockVector3Record? = null
  @Field val gyroscope: MockVector3Record? = null
  @Field val magnetometer: MockVector3Record? = null
  @Field val orientation: MockQuaternionRecord? = null
  @Field val source: String? = null

  fun value() = MotionSample(
    timestampNs = (timestamp * 1_000_000).toLong(),
    accelerometer = accelerometer?.value(),
    gyroscope = gyroscope?.value(),
    magnetometer = magnetometer?.value(),
    orientation = orientation?.value(),
    source = when (source) {
      "glasses" -> MotionSource.GLASSES
      "neuralBand" -> MotionSource.NEURAL_BAND
      else -> MotionSource.UNKNOWN
    },
  )
}

/** JS `MockGlasses`: one simulated pair of glasses. */
class NBMockGlasses(appContext: AppContext, val glasses: MockGlasses) : SharedObject(appContext)

private object MockMap {
  fun model(value: String) = when (value) {
    "rayBanMeta" -> GlassesModel.RAYBAN_META
    "oakleyMetaHSTN" -> GlassesModel.OAKLEY_META_HSTN
    "oakleyMetaVanguard" -> GlassesModel.OAKLEY_META_VANGUARD
    "rayBanMetaOptics" -> GlassesModel.RAYBAN_META_OPTICS
    "metaGlasses" -> GlassesModel.META_GLASSES
    "metaRayBanDisplay" -> GlassesModel.META_RAYBAN_DISPLAY
    else -> throw NBException("INVALID_ARGUMENT", "Unknown glasses model '$value'")
  }

  fun permission(value: String) = when (value) {
    "camera" -> Permission.CAMERA
    "microphone" -> Permission.MICROPHONE
    else -> throw NBException("INVALID_ARGUMENT", "Unknown permission '$value'")
  }

  fun permissionStatus(value: String): PermissionStatus = when (value) {
    "granted" -> PermissionStatus.Granted
    "denied" -> PermissionStatus.Denied
    else -> throw NBException("INVALID_ARGUMENT", "Unknown permission status '$value'")
  }

  fun chargingState(value: String) = when (value) {
    "unknown" -> ChargingState.UNKNOWN
    "charging" -> ChargingState.CHARGING
    "notCharging" -> ChargingState.NOT_CHARGING
    else -> throw NBException("INVALID_ARGUMENT", "Unknown charging state '$value'")
  }

  fun thermalLevel(value: String) = when (value) {
    "unknown" -> ThermalLevel.UNKNOWN
    "none" -> ThermalLevel.NONE
    "light" -> ThermalLevel.LIGHT
    "moderate" -> ThermalLevel.MODERATE
    "severe" -> ThermalLevel.SEVERE
    "critical" -> ThermalLevel.CRITICAL
    "emergency" -> ThermalLevel.EMERGENCY
    "shutdown" -> ThermalLevel.SHUTDOWN
    else -> throw NBException("INVALID_ARGUMENT", "Unknown thermal level '$value'")
  }

  fun inputSource(value: String?) = when (value ?: "captouch") {
    "captouch" -> InputSource.CAPTOUCH
    "neuralBand" -> InputSource.NEURAL_BAND
    "captureButton" -> InputSource.CAPTURE_BUTTON
    "actionButton" -> InputSource.ACTION_BUTTON
    "neuralBandDrag" -> InputSource.NEURAL_BAND_DRAG
    "unknown" -> InputSource.UNKNOWN
    else -> throw NBException("INVALID_ARGUMENT", "Unknown input source '$value'")
  }

  fun capturePressType(value: String) = when (value) {
    "shortPress" -> CapturePressType.SHORT_PRESS
    "hold" -> CapturePressType.HOLD
    "doublePress" -> CapturePressType.DOUBLE_PRESS
    else -> throw NBException("INVALID_ARGUMENT", "Unknown capture press '$value'")
  }

  fun dragAction(value: String) = when (value) {
    "down" -> DragAction.DOWN
    "move" -> DragAction.MOVE
    "up" -> DragAction.UP
    else -> throw NBException("INVALID_ARGUMENT", "Unknown drag action '$value'")
  }

  fun fileUri(uri: String): Uri {
    val parsed = Uri.parse(uri)
    if (parsed.scheme != "file" && parsed.scheme != "content") {
      throw NBException("INVALID_ARGUMENT", "Expected a file:// or content:// URI, got '$uri'")
    }
    return parsed
  }
}

class NosebridgeMockDeviceModule : Module() {
  private val kit: MockDeviceKitInterface
    get() = MockDeviceKit.getInstance(
      appContext.reactContext ?: throw NBException("NO_CONTEXT", "React context is not available"),
    )

  override fun definition() = ModuleDefinition {
    Name("NosebridgeMockDevice")

    Function("isEnabled") { kit.isEnabled }

    Function("enable") { initiallyRegistered: Boolean, initialPermissionsGranted: Boolean, isDevMode: Boolean? ->
      // MockDeviceKit initializes Wearables itself when needed; keep Nosebridge's state in sync.
      kit.enable(
        MockDeviceKitConfig(
          initiallyRegistered = initiallyRegistered,
          initialPermissionsGranted = initialPermissionsGranted,
          isDevMode = isDevMode,
        ),
      )
      appContext.reactContext?.let { NosebridgeRuntime.initialize(it) }
    }

    AsyncFunction("disable") { kit.disable() }

    Function("pairGlasses") { model: String ->
      NBMockGlasses(appContext, kit.pairGlasses(MockMap.model(model)).unwrap())
    }

    AsyncFunction("unpair") { glasses: NBMockGlasses -> kit.unpairDevice(glasses.glasses) }

    Function("getPairedDeviceIds") { kit.pairedDevices.map { it.deviceIdentifier.identifier } }

    Function("setPermissionStatus") { permission: String, status: String ->
      kit.permissions.set(MockMap.permission(permission), MockMap.permissionStatus(status))
    }

    Function("setPermissionRequestResult") { permission: String, status: String ->
      kit.permissions.setRequestResult(MockMap.permission(permission), MockMap.permissionStatus(status))
    }

    // `portFilePath` is iOS only.
    AsyncFunction("startTestServer") { port: Int, _: String? -> kit.startTestServer(port).unwrap() }

    AsyncFunction("stopTestServer") { kit.stopTestServer() }

    Class("MockGlasses", NBMockGlasses::class) {
      Property("deviceId") { ref: NBMockGlasses -> ref.glasses.deviceIdentifier.identifier }
      Function("powerOn") { ref: NBMockGlasses -> ref.glasses.powerOn() }
      Function("powerOff") { ref: NBMockGlasses -> ref.glasses.powerOff() }
      Function("don") { ref: NBMockGlasses -> ref.glasses.don() }
      Function("doff") { ref: NBMockGlasses -> ref.glasses.doff() }
      Function("fold") { ref: NBMockGlasses -> ref.glasses.fold() }
      Function("unfold") { ref: NBMockGlasses -> ref.glasses.unfold() }
      // Android has no "unknown" battery level; `null` maps to 0.
      Function("setBatteryLevel") { ref: NBMockGlasses, level: Int? -> ref.glasses.setBatteryLevel(level ?: 0) }
      Function("setChargingState") { ref: NBMockGlasses, state: String ->
        ref.glasses.setChargingState(MockMap.chargingState(state))
      }
      Function("setThermalLevel") { ref: NBMockGlasses, level: String ->
        ref.glasses.setThermalLevel(MockMap.thermalLevel(level))
      }
      Function("tap") { ref: NBMockGlasses -> ref.glasses.services.captouch.tap() }
      Function("tapAndHold") { ref: NBMockGlasses -> ref.glasses.services.captouch.tapAndHold() }
      Function("setCameraFeedFile") { ref: NBMockGlasses, uri: String ->
        ref.glasses.services.camera.setCameraFeed(MockMap.fileUri(uri))
      }
      Function("setCameraFeedPhoneCamera") { ref: NBMockGlasses, facing: String ->
        ref.glasses.services.camera.setCameraFeed(if (facing == "front") CameraFacing.FRONT else CameraFacing.BACK)
      }
      Function("setCapturedImage") { ref: NBMockGlasses, uri: String ->
        ref.glasses.services.camera.setCapturedImage(MockMap.fileUri(uri))
      }
      // `camera.photo` (experimental): what a capture returns, and a one-off failure.
      Function("setCapturedPhoto") { ref: NBMockGlasses, uri: String ->
        ref.glasses.services.cameraCapture.setCapturedPhoto(MockMap.fileUri(uri))
      }
      Function("simulatePhotoCaptureFailure") { ref: NBMockGlasses ->
        ref.glasses.services.cameraCapture.simulateCaptureFailure()
      }
      Function("setDATAppUpdateRequired") { ref: NBMockGlasses, required: Boolean ->
        ref.glasses.services.setDATAppUpdateRequirementEnabled(required)
      }
      Function("setFirmwareUpdateRequired") { ref: NBMockGlasses, required: Boolean ->
        ref.glasses.services.setFirmwareUpdateRequirementEnabled(required)
      }
      Function("sendDisplayClick") { ref: NBMockGlasses, identifier: String ->
        ref.glasses.services.display.sendClick(identifier)
      }

      // Inputs (experimental): delivered to `Inputs` from @nosebridge/inputs.
      Function("simulateNav") { ref: NBMockGlasses, direction: String, source: String? ->
        val input = ref.glasses.services.input
        val from = MockMap.inputSource(source)
        when (direction) {
          "up" -> input.navUp(from)
          "down" -> input.navDown(from)
          "left" -> input.navLeft(from)
          "right" -> input.navRight(from)
          else -> throw NBException("INVALID_ARGUMENT", "Unknown direction '$direction'")
        }
      }
      Function("simulateSelect") { ref: NBMockGlasses, source: String? ->
        ref.glasses.services.input.select(MockMap.inputSource(source))
      }
      Function("simulateBack") { ref: NBMockGlasses, source: String? ->
        ref.glasses.services.input.back(MockMap.inputSource(source))
      }
      Function("simulateCapture") { ref: NBMockGlasses, pressType: String ->
        ref.glasses.services.input.capture(MockMap.capturePressType(pressType))
      }
      Function("simulateButton") { ref: NBMockGlasses -> ref.glasses.services.input.button(ButtonType.ACTION) }
      Function("simulateDrag") { ref: NBMockGlasses, action: String, x: Double, y: Double, dx: Double, dy: Double ->
        ref.glasses.services.input.drag(MockMap.dragAction(action), x.toFloat(), y.toFloat(), dx.toFloat(), dy.toFloat())
      }

      // Motion (experimental): replayed to `Motion` from @nosebridge/motion once it's started.
      Function("setMotionFeedFile") { ref: NBMockGlasses, uri: String ->
        ref.glasses.services.motion.setMotionFeed(MockMap.fileUri(uri))
      }
      Function("setMotionFeed") { ref: NBMockGlasses, samples: List<MockMotionSampleRecord>, loop: Boolean ->
        ref.glasses.services.motion.setMotionFeed(samples.map { it.value() }, loop)
      }
      Property("isMotionStreaming") { ref: NBMockGlasses -> ref.glasses.services.motion.isStreaming }

      // Speech (experimental): transcriptions for `Speech` from @nosebridge/speech.
      Function("setSpeechSource") { ref: NBMockGlasses, source: String ->
        ref.glasses.services.speech.setTranscriptionSource(
          if (source == "liveDeviceAsr") MockSpeechSource.LIVE_DEVICE_ASR else MockSpeechSource.INJECTED,
        )
      }
      Function("simulateTranscription") { ref: NBMockGlasses, text: String, isFinal: Boolean, confidence: Double ->
        ref.glasses.services.speech.simulateTranscription(text, isFinal, confidence.toFloat())
      }
      Function("simulateSpeechError") { ref: NBMockGlasses, errorCode: Int, message: String ->
        ref.glasses.services.speech.simulateError(errorCode, message)
      }
      Function("simulateSpeechCompletion") { ref: NBMockGlasses -> ref.glasses.services.speech.simulateCompletion() }
      Function("setSpeechLocale") { ref: NBMockGlasses, locale: String -> ref.glasses.services.speech.setLocale(locale) }
      Property("isSpeechListening") { ref: NBMockGlasses -> ref.glasses.services.speech.isListening }

      // Voice invocations (experimental): "Hey Meta, open <app>".
      Function("simulateLaunchAppAction") { ref: NBMockGlasses ->
        ref.glasses.services.voiceInvocation.simulateLaunchAppAction()
      }
      Function("simulateIncompleteAction") { ref: NBMockGlasses ->
        ref.glasses.services.voiceInvocation.simulateIncompleteAction()
      }
      Property("hasVoiceInvocationApps") { ref: NBMockGlasses -> ref.glasses.services.voiceInvocation.hasConnectedApps }
    }

    View(MockDisplayPreviewView::class) {
      Prop("glasses") { view: MockDisplayPreviewView, glasses: NBMockGlasses? -> view.glasses = glasses }
    }
  }
}
