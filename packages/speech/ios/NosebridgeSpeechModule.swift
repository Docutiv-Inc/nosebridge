import ExpoModulesCore
import MWDATCore
import MWDATSpeech
import NosebridgeCore

public final class NosebridgeSpeechModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NosebridgeSpeech")

    OnCreate {
      _ = SpeechMap.registerErrorCodes
    }

    Function("addSpeech") { (session: NBDeviceSession) throws -> NBSpeech in
      let speech: Speech?
      do {
        speech = try session.session.addSpeech()
      } catch {
        throw NBException(error)
      }
      guard let speech else {
        throw NBException(code: "SESSION_IDLE", message: "The session must be started before adding speech")
      }
      return NBSpeech(speech: speech, session: session)
    }

    Class("Speech", NBSpeech.self) {
      Property("state") { (ref: NBSpeech) -> String in
        SpeechMap.state(ref.speech.state)
      }
      Property("locale") { (ref: NBSpeech) -> String? in
        ref.speech.locale
      }
      // Failures arrive through `onError`, as on Android.
      Function("start") { (ref: NBSpeech) in
        ref.speech.start()
      }
      Function("stop") { (ref: NBSpeech) in
        ref.speech.stop()
      }
      Function("remove") { (ref: NBSpeech) throws in
        try ref.remove()
      }
    }
  }
}
