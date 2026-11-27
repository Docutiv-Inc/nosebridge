import ExpoModulesCore
import MWDATCore
import MWDATMockDevice
import NosebridgeCore

/// JS `MockGlasses`: one simulated pair of glasses.
public final class NBMockGlasses: SharedObject, @unchecked Sendable {
  public let glasses: any MockGlasses

  init(glasses: any MockGlasses) {
    self.glasses = glasses
    super.init()
  }
}

enum MockMap {
  static func model(_ value: String) throws -> GlassesModel {
    switch value {
    case "rayBanMeta": return .rayBanMeta
    case "oakleyMetaHSTN": return .oakleyMetaHSTN
    case "oakleyMetaVanguard": return .oakleyMetaVanguard
    case "rayBanMetaOptics": return .rayBanMetaOptics
    case "metaGlasses": return .metaGlasses
    case "metaRayBanDisplay": return .metaRayBanDisplay
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown glasses model '\(value)'")
    }
  }

  static func permission(_ value: String) throws -> Permission {
    switch value {
    case "camera": return .camera
    case "microphone": return .microphone
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown permission '\(value)'")
    }
  }

  static func permissionStatus(_ value: String) throws -> PermissionStatus {
    switch value {
    case "granted": return .granted
    case "denied": return .denied
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown permission status '\(value)'")
    }
  }

  static func chargingState(_ value: String) throws -> ChargingState {
    switch value {
    case "unknown": return .unknown
    case "charging": return .charging
    case "notCharging": return .notCharging
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown charging state '\(value)'")
    }
  }

  static func thermalLevel(_ value: String) throws -> ThermalLevel {
    switch value {
    case "unknown": return .unknown
    case "none": return .none
    case "light": return .light
    case "moderate": return .moderate
    case "severe": return .severe
    case "critical": return .critical
    case "emergency": return .emergency
    case "shutdown": return .shutdown
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown thermal level '\(value)'")
    }
  }

  static func inputSource(_ value: String?) throws -> InputSource {
    switch value ?? "captouch" {
    case "captouch": return .captouch
    case "neuralBand": return .neuralBand
    case "captureButton": return .captureButton
    case "actionButton": return .actionButton
    case "neuralBandDrag": return .neuralBandDrag
    case "unknown": return .unknown
    case let other: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown input source '\(other)'")
    }
  }

  static func capturePressType(_ value: String) throws -> CapturePressType {
    switch value {
    case "shortPress": return .shortPress
    case "hold": return .hold
    case "doublePress": return .doublePress
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown capture press '\(value)'")
    }
  }

  static func dragAction(_ value: String) throws -> DragAction {
    switch value {
    case "down": return .down
    case "move": return .move
    case "up": return .up
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown drag action '\(value)'")
    }
  }

  static func motionSource(_ value: String?) -> MotionSource {
    switch value {
    case "glasses": return .glasses
    case "neuralBand": return .neuralBand
    default: return .unknown
    }
  }

  static func fileURL(_ uri: String) throws -> URL {
    guard let url = URL(string: uri), url.isFileURL else {
      throw NBException(code: "INVALID_ARGUMENT", message: "Expected a file:// URI, got '\(uri)'")
    }
    return url
  }
}

struct MockVector3Record: Record {
  @Field var x: Double = 0
  @Field var y: Double = 0
  @Field var z: Double = 0

  var value: Vector3 { Vector3(x: Float(x), y: Float(y), z: Float(z)) }
}

struct MockQuaternionRecord: Record {
  @Field var x: Double = 0
  @Field var y: Double = 0
  @Field var z: Double = 0
  @Field var w: Double = 1

  var value: Quaternion { Quaternion(x: Float(x), y: Float(y), z: Float(z), w: Float(w)) }
}

/// JS `MockMotionSample`: like `MotionSample` from @nosebridge/motion, every reading optional.
struct MockMotionSampleRecord: Record {
  /// Milliseconds on the device's clock.
  @Field var timestamp: Double = 0
  @Field var accelerometer: MockVector3Record?
  @Field var gyroscope: MockVector3Record?
  @Field var magnetometer: MockVector3Record?
  @Field var orientation: MockQuaternionRecord?
  @Field var source: String?

  var value: MotionSample {
    MotionSample(
      timestampNs: Int64(timestamp * 1_000_000),
      accelerometer: accelerometer?.value,
      gyroscope: gyroscope?.value,
      magnetometer: magnetometer?.value,
      orientation: orientation?.value,
      source: MockMap.motionSource(source)
    )
  }
}

public final class NosebridgeMockDeviceModule: Module {
  private var kit: any MockDeviceKitInterface { MockDeviceKit.shared }

  public func definition() -> ModuleDefinition {
    Name("NosebridgeMockDevice")

    Function("isEnabled") { () -> Bool in
      self.kit.isEnabled
    }

    // `isDevMode` is Android only: iOS doesn't report developer-mode registration.
    Function("enable") { (initiallyRegistered: Bool, initialPermissionsGranted: Bool, _: Bool?) throws in
      // MockDeviceKit drives the real `Wearables` instance, so the SDK must be configured first.
      _ = try NosebridgeRuntime.shared.wearables()
      self.kit.enable(config: MockDeviceKitConfig(
        initiallyRegistered: initiallyRegistered,
        initialPermissionsGranted: initialPermissionsGranted
      ))
    }

    AsyncFunction("disable") { () async in
      await self.kit.disable()
    }

    Function("pairGlasses") { (model: String) throws -> NBMockGlasses in
      do {
        return NBMockGlasses(glasses: try self.kit.pairGlasses(model: try MockMap.model(model)))
      } catch let error as MockDeviceKitError {
        switch error {
        case .notEnabled:
          throw NBException(code: "MOCK_NOT_ENABLED", message: "Call MockDeviceKit.enable() before pairing glasses")
        case .testServerUnavailable:
          throw NBException(code: "MOCK_TEST_SERVER_UNAVAILABLE", message: error.description)
        @unknown default:
          throw NBException(code: "UNKNOWN", message: error.description)
        }
      }
    }

    AsyncFunction("unpair") { (glasses: NBMockGlasses) async in
      await self.kit.unpairDevice(glasses.glasses)
    }

    Function("getPairedDeviceIds") { () -> [String] in
      self.kit.pairedDevices.map(\.deviceIdentifier)
    }

    Function("setPermissionStatus") { (permission: String, status: String) throws in
      self.kit.permissions.set(try MockMap.permission(permission), try MockMap.permissionStatus(status))
    }

    Function("setPermissionRequestResult") { (permission: String, status: String) throws in
      self.kit.permissions.setRequestResult(try MockMap.permission(permission), result: try MockMap.permissionStatus(status))
    }

    AsyncFunction("startTestServer") { (port: Int, portFilePath: String?) async throws -> Int in
      do {
        return Int(try await self.kit.startTestServer(port: UInt16(clamping: port), portFilePath: portFilePath))
      } catch {
        throw NBException(code: "MOCK_TEST_SERVER_UNAVAILABLE", message: error.localizedDescription)
      }
    }

    AsyncFunction("stopTestServer") { () async in
      await self.kit.stopTestServer()
    }

    Class("MockGlasses", NBMockGlasses.self) {
      Property("deviceId") { (ref: NBMockGlasses) -> String in
        ref.glasses.deviceIdentifier
      }
      Function("powerOn") { (ref: NBMockGlasses) in ref.glasses.powerOn() }
      Function("powerOff") { (ref: NBMockGlasses) in ref.glasses.powerOff() }
      Function("don") { (ref: NBMockGlasses) in ref.glasses.don() }
      Function("doff") { (ref: NBMockGlasses) in ref.glasses.doff() }
      Function("fold") { (ref: NBMockGlasses) in ref.glasses.fold() }
      Function("unfold") { (ref: NBMockGlasses) in ref.glasses.unfold() }
      Function("setBatteryLevel") { (ref: NBMockGlasses, level: Int?) in
        ref.glasses.setBatteryLevel(level)
      }
      Function("setChargingState") { (ref: NBMockGlasses, state: String) throws in
        ref.glasses.setChargingState(try MockMap.chargingState(state))
      }
      Function("setThermalLevel") { (ref: NBMockGlasses, level: String) throws in
        ref.glasses.setThermalLevel(try MockMap.thermalLevel(level))
      }
      Function("tap") { (ref: NBMockGlasses) in ref.glasses.services.captouch.tap() }
      Function("tapAndHold") { (ref: NBMockGlasses) in ref.glasses.services.captouch.tapAndHold() }
      Function("setCameraFeedFile") { (ref: NBMockGlasses, uri: String) throws in
        ref.glasses.services.camera.setCameraFeed(fileURL: try MockMap.fileURL(uri))
      }
      Function("setCameraFeedPhoneCamera") { (ref: NBMockGlasses, facing: String) in
        ref.glasses.services.camera.setCameraFeed(cameraFacing: facing == "front" ? .front : .back)
      }
      Function("setCapturedImage") { (ref: NBMockGlasses, uri: String) throws in
        ref.glasses.services.camera.setCapturedImage(fileURL: try MockMap.fileURL(uri))
      }
      // `camera.photo` (experimental): what a capture returns, and a one-off failure.
      Function("setCapturedPhoto") { (ref: NBMockGlasses, uri: String) throws in
        ref.glasses.services.cameraCapture.setCapturedPhoto(fileURL: try MockMap.fileURL(uri))
      }
      Function("simulatePhotoCaptureFailure") { (ref: NBMockGlasses) in
        ref.glasses.services.cameraCapture.simulateCaptureFailure()
      }
      Function("setDATAppUpdateRequired") { (ref: NBMockGlasses, required: Bool) in
        ref.glasses.services.setDATAppUpdateRequirementEnabled(required)
      }
      Function("setFirmwareUpdateRequired") { (ref: NBMockGlasses, required: Bool) in
        ref.glasses.services.setFirmwareUpdateRequirementEnabled(required)
      }
      Function("sendDisplayClick") { (ref: NBMockGlasses, identifier: String) -> Bool in
        ref.glasses.services.display.sendClick(identifier: identifier)
      }

      // Inputs (experimental): delivered to `Inputs` from @nosebridge/inputs.
      Function("simulateNav") { (ref: NBMockGlasses, direction: String, source: String?) throws in
        let input = ref.glasses.services.input
        let source = try MockMap.inputSource(source)
        switch direction {
        case "up": input.navUp(source: source)
        case "down": input.navDown(source: source)
        case "left": input.navLeft(source: source)
        case "right": input.navRight(source: source)
        default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown direction '\(direction)'")
        }
      }
      Function("simulateSelect") { (ref: NBMockGlasses, source: String?) throws in
        ref.glasses.services.input.select(source: try MockMap.inputSource(source))
      }
      Function("simulateBack") { (ref: NBMockGlasses, source: String?) throws in
        ref.glasses.services.input.back(source: try MockMap.inputSource(source))
      }
      Function("simulateCapture") { (ref: NBMockGlasses, pressType: String) throws in
        ref.glasses.services.input.capture(pressType: try MockMap.capturePressType(pressType))
      }
      Function("simulateButton") { (ref: NBMockGlasses) in
        ref.glasses.services.input.button(type: .action)
      }
      Function("simulateDrag") { (ref: NBMockGlasses, action: String, x: Double, y: Double, dx: Double, dy: Double) throws in
        ref.glasses.services.input.drag(
          action: try MockMap.dragAction(action), x: Float(x), y: Float(y), dx: Float(dx), dy: Float(dy)
        )
      }

      // Motion (experimental): replayed to `Motion` from @nosebridge/motion once it's started.
      Function("setMotionFeedFile") { (ref: NBMockGlasses, uri: String) throws in
        ref.glasses.services.motion.setMotionFeed(fileURL: try MockMap.fileURL(uri))
      }
      // `loop` is Android only: the iOS kit has no such option.
      Function("setMotionFeed") { (ref: NBMockGlasses, samples: [MockMotionSampleRecord], _: Bool) in
        ref.glasses.services.motion.setMotionFeed(samples.map(\.value))
      }
      Property("isMotionStreaming") { (ref: NBMockGlasses) -> Bool in
        ref.glasses.services.motion.isStreaming
      }

      // Speech (experimental): transcriptions for `Speech` from @nosebridge/speech.
      Function("setSpeechSource") { (ref: NBMockGlasses, source: String) in
        ref.glasses.services.speech.setTranscriptionSource(source == "liveDeviceAsr" ? .liveDeviceAsr : .injected)
      }
      Function("simulateTranscription") { (ref: NBMockGlasses, text: String, isFinal: Bool, confidence: Double) in
        ref.glasses.services.speech.simulateTranscription(text: text, isFinal: isFinal, confidence: Float(confidence))
      }
      Function("simulateSpeechError") { (ref: NBMockGlasses, errorCode: Int, message: String) in
        ref.glasses.services.speech.simulateError(errorCode: Int32(clamping: errorCode), message: message)
      }
      Function("simulateSpeechCompletion") { (ref: NBMockGlasses) in
        ref.glasses.services.speech.simulateCompletion()
      }
      Function("setSpeechLocale") { (ref: NBMockGlasses, locale: String) in
        ref.glasses.services.speech.setLocale(locale)
      }
      Property("isSpeechListening") { (ref: NBMockGlasses) -> Bool in
        ref.glasses.services.speech.isListening
      }

      // Voice invocations (experimental): "Hey Meta, open <app>".
      Function("simulateLaunchAppAction") { (ref: NBMockGlasses) -> String? in
        ref.glasses.services.voiceInvocation.simulateLaunchAppAction()
      }
      Function("simulateIncompleteAction") { (ref: NBMockGlasses) -> String? in
        ref.glasses.services.voiceInvocation.simulateIncompleteAction()
      }
      Property("hasVoiceInvocationApps") { (ref: NBMockGlasses) -> Bool in
        ref.glasses.services.voiceInvocation.hasConnectedApps
      }
    }

    View(NBMockDisplayPreviewView.self) {
      Prop("glasses") { (view: NBMockDisplayPreviewView, glasses: NBMockGlasses?) in
        view.glasses = glasses
      }
    }
  }
}
