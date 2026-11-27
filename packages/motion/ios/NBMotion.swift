import ExpoModulesCore
import MWDATCore
import MWDATMotion
import NosebridgeCore

/// JS shape of `MotionConfiguration` (see `src/types.ts`).
struct MotionConfigurationRecord: Record {
  @Field var samplingRate: Int = 10

  func toSDK() throws -> MotionConfiguration {
    MotionConfiguration(samplingRate: try MotionMap.samplingRate(samplingRate))
  }
}

/// JS `Motion`: accelerometer, gyroscope, magnetometer and orientation samples from the glasses.
/// Experimental. Samples are small, so they go to JS as events at the configured rate.
public final class NBMotion: SharedObject, @unchecked Sendable {
  public let motion: Motion
  private let session: NBDeviceSession
  private let lock = NSLock()
  private var tokens: [any AnyListenerToken] = []
  private var samplesTask: Task<Void, Never>?
  private var removed = false

  init(motion: Motion, session: NBDeviceSession) {
    self.motion = motion
    self.session = session
    super.init()
    let stateToken = motion.statePublisher.listen { [weak self] state in
      self?.emit(event: "onStateChange", payload: ["state": MotionMap.state(state)])
    }
    let errorToken = motion.errorPublisher.listen { [weak self] error in
      self?.emit(event: "onError", payload: NBError.event(for: error))
    }
    let samples = motion.samples
    let task = Task { [weak self] in
      for await sample in samples {
        guard let self else { return }
        self.emit(event: "onSample", payload: MotionMap.sample(sample))
      }
    }
    lock.lock()
    tokens = [stateToken, errorToken]
    samplesTask = task
    lock.unlock()
  }

  /// Detaches the capability, so `addMotion` works again on the same session. Once only: a later
  /// capability on the same session must not be removed by this object.
  func remove() throws {
    lock.lock()
    let alreadyRemoved = removed
    removed = true
    let tokens = self.tokens
    self.tokens.removeAll()
    let task = samplesTask
    samplesTask = nil
    lock.unlock()
    task?.cancel()
    Task {
      for token in tokens {
        await token.cancel()
      }
    }
    guard !alreadyRemoved else { return }
    motion.stop()
    do {
      try session.session.removeMotion()
    } catch {
      throw NBException(error)
    }
  }

  override public func sharedObjectWillRelease() {
    try? remove()
    super.sharedObjectWillRelease()
  }
}

enum MotionMap {
  /// Registers motion error codes with `NBError` once per process.
  static let registerErrorCodes: Void = NBError.register(MotionMap.errorCode)

  static func samplingRate(_ hz: Int) throws -> MotionSamplingRate {
    switch hz {
    case 5: return .hz5
    case 10: return .hz10
    case 15: return .hz15
    case 24: return .hz24
    case 30: return .hz30
    case 60: return .hz60
    default:
      throw NBException(code: "INVALID_ARGUMENT", message: "Unsupported sampling rate \(hz) Hz (use 5, 10, 15, 24, 30 or 60)")
    }
  }

  static func samplingRate(_ rate: MotionSamplingRate) -> Int {
    switch rate {
    case .hz5: return 5
    case .hz10: return 10
    case .hz15: return 15
    case .hz24: return 24
    case .hz30: return 30
    case .hz60: return 60
    }
  }

  static func state(_ state: MotionState) -> String {
    switch state {
    case .stopped: return "stopped"
    case .starting: return "starting"
    case .started: return "started"
    case .stopping: return "stopping"
    @unknown default: return "stopped"
    }
  }

  static func sample(_ sample: MotionSample) -> [String: Any] {
    [
      // Nanoseconds don't fit a JS number exactly; milliseconds with a fraction do.
      "timestamp": Double(sample.timestampNs) / 1_000_000,
      "accelerometer": vector(sample.accelerometer),
      "gyroscope": vector(sample.gyroscope),
      "magnetometer": vector(sample.magnetometer),
      "orientation": sample.orientation.map { q -> Any in
        ["x": Double(q.x), "y": Double(q.y), "z": Double(q.z), "w": Double(q.w)]
      } ?? NSNull(),
      "source": source(sample.source),
    ]
  }

  private static func vector(_ v: Vector3?) -> Any {
    guard let v else { return NSNull() }
    return ["x": Double(v.x), "y": Double(v.y), "z": Double(v.z)]
  }

  private static func source(_ source: MotionSource) -> String {
    switch source {
    case .glasses: return "glasses"
    case .neuralBand: return "neuralBand"
    case .unknown: return "unknown"
    }
  }

  static func errorCode(_ error: any Error) -> String? {
    guard let error = error as? MotionError else { return nil }
    switch error {
    case .sensorUnavailable: return "SENSOR_UNAVAILABLE"
    case .capabilityClosed: return "CAPABILITY_CLOSED"
    case .deviceDisconnected: return "DEVICE_DISCONNECTED"
    @unknown default: return "UNKNOWN"
    }
  }
}
