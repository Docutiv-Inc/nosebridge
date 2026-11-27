import ExpoModulesCore
import MWDATCore

/// JS `DeviceSession`. Public so capability pods (camera, display, ...) can accept it as an
/// argument and attach to `session`.
public final class NBDeviceSession: SharedObject, @unchecked Sendable {
  public let session: DeviceSession
  private var tokens: [any AnyListenerToken] = []
  private let lock = NSLock()

  init(session: DeviceSession) {
    self.session = session
    super.init()
    // Subscribe right away so JS never misses the first transitions after `start()`.
    let stateToken = session.statePublisher.listen { [weak self] state in
      self?.emit(event: "onStateChange", payload: ["state": NBMap.sessionState(state)])
    }
    let errorToken = session.errorPublisher.listen { [weak self] error in
      self?.emit(event: "onError", payload: NBError.event(for: error))
    }
    tokens = [stateToken, errorToken]
  }

  /// Keeps capability listener tokens alive for the session's lifetime.
  public func retain(_ token: any AnyListenerToken) {
    lock.lock()
    tokens.append(token)
    lock.unlock()
  }

  public var deviceId: String? {
    return session.device?.identifier ?? (session.deviceId.isEmpty ? nil : session.deviceId)
  }

  public func start() throws {
    do {
      try session.start()
    } catch {
      throw NBException(error)
    }
  }

  override public func sharedObjectWillRelease() {
    lock.lock()
    let tokens = self.tokens
    self.tokens.removeAll()
    lock.unlock()
    // A released session can't be reached from JS anymore, so don't leave it running.
    session.stop()
    Task {
      for token in tokens {
        await token.cancel()
      }
    }
    super.sharedObjectWillRelease()
  }
}
