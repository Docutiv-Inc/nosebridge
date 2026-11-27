import ExpoModulesCore
import MWDATCore
import MWDATSpeech
import NosebridgeCore

/// JS `Speech`: on-device speech recognition on the glasses. Experimental.
public final class NBSpeech: SharedObject, @unchecked Sendable {
  public let speech: Speech
  private let session: NBDeviceSession
  private let lock = NSLock()
  private var tokens: [any AnyListenerToken] = []
  private var removed = false

  init(speech: Speech, session: NBDeviceSession) {
    self.speech = speech
    self.session = session
    super.init()
    let stateToken = speech.statePublisher.listen { [weak self] state in
      self?.emit(event: "onStateChange", payload: ["state": SpeechMap.state(state)])
    }
    let transcriptionToken = speech.transcriptionPublisher.listen { [weak self] result in
      self?.emit(event: "onTranscription", payload: [
        "text": result.text,
        "isFinal": result.isFinal,
        "confidence": Double(result.confidence),
      ])
    }
    let localeToken = speech.localePublisher.listen { [weak self] locale in
      self?.emit(event: "onLocaleChange", payload: ["locale": locale])
    }
    let errorToken = speech.errorPublisher.listen { [weak self] error in
      self?.emit(event: "onError", payload: NBError.event(for: error))
    }
    lock.lock()
    tokens = [stateToken, transcriptionToken, localeToken, errorToken]
    lock.unlock()
  }

  /// Detaches the capability, so `addSpeech` works again on the same session. Once only: a later
  /// capability on the same session must not be removed by this object.
  func remove() throws {
    lock.lock()
    let alreadyRemoved = removed
    removed = true
    let tokens = self.tokens
    self.tokens.removeAll()
    lock.unlock()
    Task {
      for token in tokens {
        await token.cancel()
      }
    }
    guard !alreadyRemoved else { return }
    speech.stop()
    do {
      try session.session.removeSpeech()
    } catch {
      throw NBException(error)
    }
  }

  override public func sharedObjectWillRelease() {
    try? remove()
    super.sharedObjectWillRelease()
  }
}

enum SpeechMap {
  /// Registers speech error codes with `NBError` once per process.
  static let registerErrorCodes: Void = NBError.register(SpeechMap.errorCode)

  static func state(_ state: SpeechState) -> String {
    switch state {
    case .starting: return "starting"
    case .started: return "started"
    case .stopping: return "stopping"
    case .stopped: return "stopped"
    }
  }

  static func errorCode(_ error: any Error) -> String? {
    guard let error = error as? SpeechError else { return nil }
    switch error {
    case .deviceDisconnected: return "DEVICE_DISCONNECTED"
    case .invalidState: return "INVALID_STATE"
    case .unavailable: return "SPEECH_UNAVAILABLE"
    case .alreadyListening: return "ALREADY_LISTENING"
    case .startFailed: return "SPEECH_START_FAILED"
    case .unexpectedError: return "INTERNAL_ERROR"
    @unknown default: return "UNKNOWN"
    }
  }
}
