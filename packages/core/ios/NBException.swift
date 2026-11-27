import ExpoModulesCore
import MWDATCore

/// The error thrown to JS by every Nosebridge pod. `code` is one of `NosebridgeErrorCode`
/// (see `src/errors.ts`); the message is the SDK's localized description.
public final class NBException: Exception, @unchecked Sendable {
  public init(code: String, message: String) {
    super.init(name: "NosebridgeError", description: message, code: code)
  }

  /// Wraps any DAT SDK error. Errors from capability modules (camera, display, ...) map their own
  /// types with `NBError.register` so this stays in one place.
  public convenience init(_ error: any Error) {
    self.init(code: NBError.code(for: error), message: NBError.message(for: error))
  }
}

public enum NBError {
  public typealias Mapper = (any Error) -> String?

  nonisolated(unsafe) private static var mappers: [Mapper] = []
  private static let lock = NSLock()

  /// Lets capability pods map their own error types to codes.
  public static func register(_ mapper: @escaping Mapper) {
    lock.lock()
    defer { lock.unlock() }
    mappers.append(mapper)
  }

  public static func code(for error: any Error) -> String {
    if let exception = error as? NBException {
      return exception.code
    }
    if let code = coreCode(for: error) {
      return code
    }
    lock.lock()
    let registered = mappers
    lock.unlock()
    for mapper in registered {
      if let code = mapper(error) {
        return code
      }
    }
    return "UNKNOWN"
  }

  public static func message(for error: any Error) -> String {
    if let datError = error as? any DatError {
      return datError.description
    }
    return error.localizedDescription
  }

  public static func event(for error: any Error) -> [String: Any] {
    return ["code": code(for: error), "message": message(for: error)]
  }

  private static func coreCode(for error: any Error) -> String? {
    switch error {
    case let e as WearablesError:
      switch e {
      case .alreadyConfigured: return "ALREADY_INITIALIZED"
      case .internalError: return "INTERNAL_ERROR"
      default: return "CONFIGURATION_ERROR"
      }
    case let e as RegistrationError:
      switch e {
      case .alreadyRegistered: return "ALREADY_REGISTERED"
      case .configurationInvalid: return "CONFIGURATION_INVALID"
      case .metaAINotInstalled: return "META_AI_NOT_INSTALLED"
      case .networkUnavailable: return "NETWORK_UNAVAILABLE"
      case .unauthorized: return "UNAUTHORIZED"
      case .unknown: return "REGISTRATION_FAILED"
      @unknown default: return "REGISTRATION_FAILED"
      }
    case let e as UnregistrationError:
      switch e {
      case .alreadyUnregistered: return "ALREADY_UNREGISTERED"
      case .configurationInvalid: return "CONFIGURATION_INVALID"
      case .metaAINotInstalled: return "META_AI_NOT_INSTALLED"
      case .unknown: return "UNREGISTRATION_FAILED"
      @unknown default: return "UNREGISTRATION_FAILED"
      }
    case let e as RegistrationRequestError:
      switch e {
      case .invalidRequest: return "INVALID_REQUEST"
      case .alreadyHandled: return "ALREADY_HANDLED"
      case .configurationInvalid: return "CONFIGURATION_INVALID"
      case .networkUnavailable: return "NETWORK_UNAVAILABLE"
      case .metaAINotInstalled: return "META_AI_NOT_INSTALLED"
      case .registrationFailed: return "REGISTRATION_FAILED"
      case .cancellationFailed: return "CANCELLATION_FAILED"
      }
    case is WearablesHandleURLError:
      return "HANDLE_URL_FAILED"
    case let e as PermissionError:
      switch e {
      case .noDevice: return "NO_DEVICE"
      case .noDeviceWithConnection: return "NO_DEVICE_WITH_CONNECTION"
      case .connectionError: return "CONNECTION_ERROR"
      case .metaAINotInstalled: return "META_AI_NOT_INSTALLED"
      case .requestInProgress: return "REQUEST_IN_PROGRESS"
      case .requestTimeout: return "REQUEST_TIMEOUT"
      case .internalError: return "INTERNAL_ERROR"
      @unknown default: return "INTERNAL_ERROR"
      }
    case let e as NavigationError:
      switch e {
      case .metaAINotInstalled: return "META_AI_NOT_INSTALLED"
      case .notRegistered: return "NOT_REGISTERED"
      @unknown default: return "UNKNOWN"
      }
    case let e as DeviceSessionError:
      return sessionCode(e)
    case let e as VoiceInvocationError:
      return voiceInvocationCode(e)
    default:
      return nil
    }
  }

  static func voiceInvocationCode(_ error: VoiceInvocationError) -> String {
    switch error {
    case .deviceNotFound: return "DEVICE_NOT_FOUND"
    case .invalidWearablesInterface: return "INVALID_WEARABLES_INTERFACE"
    case .channelNotConnected: return "CHANNEL_NOT_CONNECTED"
    case .channelError: return "CHANNEL_ERROR"
    case .failToSendInitRequest: return "FAIL_TO_SEND_INIT_REQUEST"
    case .failToSendMessage: return "FAIL_TO_SEND_MESSAGE"
    case .initRequestError: return "INIT_REQUEST_ERROR"
    case .invalidActionMessageProto: return "INVALID_ACTION_MESSAGE_PROTO"
    case .unknownMessageType: return "UNKNOWN_MESSAGE_TYPE"
    case .actionFailed: return "ACTION_FAILED"
    case .invalidSessionState: return "INVALID_SESSION_STATE"
    @unknown default: return "UNKNOWN"
    }
  }

  public static func sessionCode(_ error: DeviceSessionError) -> String {
    switch error {
    case .noEligibleDevice: return "NO_ELIGIBLE_DEVICE"
    case .sessionAlreadyStopped: return "SESSION_ALREADY_STOPPED"
    case .sessionAlreadyExists: return "SESSION_ALREADY_EXISTS"
    case .sessionIdle: return "SESSION_IDLE"
    case .capabilityAlreadyActive: return "CAPABILITY_ALREADY_ACTIVE"
    case .capabilityNotFound: return "CAPABILITY_NOT_FOUND"
    case .unexpectedError: return "INTERNAL_ERROR"
    case .thermalCritical: return "THERMAL_CRITICAL"
    case .thermalEmergency: return "THERMAL_EMERGENCY"
    case .peakPowerShutdown: return "PEAK_POWER_SHUTDOWN"
    case .batteryCritical: return "BATTERY_CRITICAL"
    case .datAppOnTheGlassesUpdateRequired: return "DAT_APP_UPDATE_REQUIRED"
    case .dwaUnavailable: return "DWA_UNAVAILABLE"
    case .insufficientSDKVersion: return "INSUFFICIENT_SDK_VERSION"
    case .dwaOutOfStuRange: return "DWA_OUT_OF_STU_RANGE"
    case .notRegistered: return "NOT_REGISTERED"
    @unknown default: return "UNKNOWN"
    }
  }
}
