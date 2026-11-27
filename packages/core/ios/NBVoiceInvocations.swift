import ExpoModulesCore
import MWDATCore

/// JS `VoiceInvocationsStream`: "Hey Meta, open <app>" requests from the glasses.
///
/// The iOS stream listens to one device at a time, so this follows the selector's active device
/// and restarts the stream on each new one (Android's stream takes the selector itself).
/// Experimental: Voice Invocation must be enabled for the app in the Wearables Developer Center.
public final class NBVoiceInvocations: SharedObject, @unchecked Sendable {
  private let lock = NSLock()
  private var tokens: [any AnyListenerToken] = []
  private var follower: Task<Void, Never>?
  private var pending: [String: any ResponseHandle] = [:]
  private var currentState = "stopped"
  @MainActor private var stream: VoiceInvocationsStream?

  init(selector: any DeviceSelector, wearables: any WearablesInterface) {
    super.init()
    follower = Task { @MainActor [weak self] in
      let stream: VoiceInvocationsStream
      do {
        stream = try VoiceInvocationsStream(wearables: wearables)
      } catch {
        self?.emit(event: "onError", payload: NBError.event(for: error))
        return
      }
      // Listeners first, as the SDK asks: invocations can arrive as soon as the stream starts.
      self?.attach(stream)
      for await deviceId in selector.activeDeviceStream() {
        guard let self, !Task.isCancelled else { break }
        guard let deviceId else {
          stream.stop()
          self.setState("stopped")
          continue
        }
        self.setState("starting")
        do {
          // Starting again tears down the stream of the previous device.
          try stream.start(deviceIdentifier: deviceId)
          self.setState("started")
        } catch {
          self.emit(event: "onError", payload: NBError.event(for: error))
          self.setState("stopped")
        }
      }
    }
  }

  var state: String {
    lock.lock()
    defer { lock.unlock() }
    return currentState
  }

  @MainActor private func attach(_ stream: VoiceInvocationsStream) {
    self.stream = stream
    // Registered outside `lock`: publishers may call listeners synchronously.
    let invocationToken = stream.invocationsPublisher.listen { [weak self] invocation in
      self?.receive(invocation)
    }
    let errorToken = stream.errorPublisher.listen { [weak self] error in
      self?.emit(event: "onError", payload: NBError.event(for: error))
    }
    lock.lock()
    tokens = [invocationToken, errorToken]
    lock.unlock()
  }

  private func receive(_ invocation: any VoiceInvocation) {
    guard let launch = invocation as? LaunchApp else { return }
    let id = UUID().uuidString
    lock.lock()
    pending[id] = launch.responseHandle
    lock.unlock()
    emit(event: "onInvocation", payload: [
      "id": id,
      "type": "launchApp",
      "deviceId": launch.deviceIdentifier,
    ])
  }

  private func setState(_ state: String) {
    lock.lock()
    let changed = currentState != state
    currentState = state
    lock.unlock()
    if changed {
      emit(event: "onStateChange", payload: ["state": state])
    }
  }

  /// Answers an invocation once. Resolves with whether Meta AI received the answer.
  func respond(id: String, success: Bool, output: String?) async throws -> Bool {
    lock.lock()
    let handle = pending.removeValue(forKey: id)
    lock.unlock()
    guard let handle else {
      throw NBException(code: "INVALID_REQUEST", message: "This voice invocation was already answered")
    }
    if success {
      return await handle.sendSuccess(actionOutput: output)
    }
    return await handle.sendFailure(actionOutput: output)
  }

  func stop() {
    lock.lock()
    let follower = self.follower
    self.follower = nil
    let tokens = self.tokens
    self.tokens.removeAll()
    lock.unlock()
    follower?.cancel()
    // Strong `self`: on release this runs after JS let go, and the stream must still stop.
    Task { @MainActor in
      self.stream?.stop()
      self.stream = nil
      for token in tokens {
        await token.cancel()
      }
    }
    setState("stopped")
  }

  override public func sharedObjectWillRelease() {
    stop()
    super.sharedObjectWillRelease()
  }
}
