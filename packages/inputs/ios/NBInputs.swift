import ExpoModulesCore
import MWDATCore
import MWDATInputs
import NosebridgeCore

/// JS shape of `InputsConfiguration` (see `src/types.ts`).
struct InputsConfigurationRecord: Record {
  @Field var sources: [String]?
  @Field var consumeBack: Bool = true

  func toSDK() throws -> InputsConfiguration {
    guard let sources else {
      return InputsConfiguration(consumeBack: consumeBack)
    }
    return InputsConfiguration(sources: Set(try sources.map(InputsMap.source)), consumeBack: consumeBack)
  }
}

/// JS `Inputs`: buttons, touchpad and Neural Band gestures from the glasses. Experimental.
///
/// The capability has no start or stop: it delivers events from the moment it's added until it's
/// removed from the session.
public final class NBInputs: SharedObject, @unchecked Sendable {
  public let inputs: Inputs
  private let session: NBDeviceSession
  private let lock = NSLock()
  private var tokens: [any AnyListenerToken] = []
  private var eventsTask: Task<Void, Never>?
  private var removed = false

  init(inputs: Inputs, session: NBDeviceSession) {
    self.inputs = inputs
    self.session = session
    super.init()
    let stateToken = inputs.statePublisher.listen { [weak self] state in
      self?.emit(event: "onStateChange", payload: ["state": InputsMap.state(state)])
    }
    let errorToken = inputs.errorPublisher.listen { [weak self] error in
      self?.emit(event: "onError", payload: NBError.event(for: error))
    }
    let events = inputs.events
    let task = Task { [weak self] in
      for await event in events {
        guard let self else { return }
        self.emit(event: "onInput", payload: InputsMap.event(event))
      }
    }
    lock.lock()
    tokens = [stateToken, errorToken]
    eventsTask = task
    lock.unlock()
  }

  var configuration: [String: Any] {
    [
      "sources": inputs.configuration.sources.map(InputsMap.source).sorted(),
      "consumeBack": inputs.configuration.consumeBack,
    ]
  }

  /// Detaches the capability, so `addInputs` works again on the same session. Once only: a later
  /// capability on the same session must not be removed by this object.
  func remove() throws {
    lock.lock()
    let alreadyRemoved = removed
    removed = true
    let tokens = self.tokens
    self.tokens.removeAll()
    let task = eventsTask
    eventsTask = nil
    lock.unlock()
    task?.cancel()
    Task {
      for token in tokens {
        await token.cancel()
      }
    }
    guard !alreadyRemoved else { return }
    do {
      try session.session.removeInputs()
    } catch {
      throw NBException(error)
    }
  }

  override public func sharedObjectWillRelease() {
    try? remove()
    super.sharedObjectWillRelease()
  }
}

enum InputsMap {
  /// Registers inputs error codes with `NBError` once per process.
  static let registerErrorCodes: Void = NBError.register(InputsMap.errorCode)

  static func state(_ state: InputsState) -> String {
    switch state {
    case .inactive: return "inactive"
    case .activating: return "activating"
    case .active: return "active"
    case .deactivating: return "deactivating"
    @unknown default: return "inactive"
    }
  }

  static func source(_ source: InputSource) -> String {
    switch source {
    case .captouch: return "captouch"
    case .neuralBand: return "neuralBand"
    case .captureButton: return "captureButton"
    case .actionButton: return "actionButton"
    case .neuralBandDrag: return "neuralBandDrag"
    case .unknown: return "unknown"
    }
  }

  static func source(_ value: String) throws -> InputSource {
    switch value {
    case "captouch": return .captouch
    case "neuralBand": return .neuralBand
    case "captureButton": return .captureButton
    case "actionButton": return .actionButton
    case "neuralBandDrag": return .neuralBandDrag
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown input source '\(value)'")
    }
  }

  static func event(_ event: InputEvent) -> [String: Any] {
    var payload: [String: Any] = [
      "source": source(event.source),
      "timestamp": Double(event.timestampMs),
    ]
    switch event {
    case let .nav(direction, _, _):
      payload["type"] = "nav"
      payload["direction"] = navDirection(direction)
    case .select:
      payload["type"] = "select"
    case .back:
      payload["type"] = "back"
    case .button:
      payload["type"] = "button"
      payload["button"] = "action"
    case let .capture(pressType, _, _):
      payload["type"] = "capture"
      payload["pressType"] = capturePressType(pressType)
    case let .drag(action, x, y, dx, dy, _, _):
      payload["type"] = "drag"
      payload["action"] = dragAction(action)
      payload["x"] = Double(x)
      payload["y"] = Double(y)
      payload["dx"] = Double(dx)
      payload["dy"] = Double(dy)
    @unknown default:
      payload["type"] = "unknown"
    }
    return payload
  }

  private static func navDirection(_ direction: NavDirection) -> String {
    switch direction {
    case .up: return "up"
    case .down: return "down"
    case .left: return "left"
    case .right: return "right"
    }
  }

  private static func capturePressType(_ type: CapturePressType) -> String {
    switch type {
    case .shortPress: return "shortPress"
    case .hold: return "hold"
    case .doublePress: return "doublePress"
    }
  }

  private static func dragAction(_ action: DragAction) -> String {
    switch action {
    case .down: return "down"
    case .move: return "move"
    case .up: return "up"
    }
  }

  static func errorCode(_ error: any Error) -> String? {
    guard let error = error as? InputsError else { return nil }
    switch error {
    case .permissionDenied: return "PERMISSION_DENIED"
    case .connectionClosed: return "CONNECTION_CLOSED"
    case .activationTimeout: return "ACTIVATION_TIMEOUT"
    case .activationFailed: return "ACTIVATION_FAILED"
    case .capabilityUnavailable: return "CAPABILITY_UNAVAILABLE"
    case .deviceDisconnected: return "DEVICE_DISCONNECTED"
    case .communicationError: return "COMMUNICATION_ERROR"
    @unknown default: return "UNKNOWN"
    }
  }
}
