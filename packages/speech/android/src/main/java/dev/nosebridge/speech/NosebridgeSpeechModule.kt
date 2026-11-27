package dev.nosebridge.speech

import com.meta.wearable.dat.speech.addSpeech
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NosebridgeSpeechModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NosebridgeSpeech")

    Function("addSpeech") { session: NBDeviceSession ->
      NBSpeech(appContext, session.session.addSpeech().unwrap(), session)
    }

    Class("Speech", NBSpeech::class) {
      Property("state") { ref: NBSpeech -> SpeechMap.state(ref.speech.state.value) }
      Property("locale") { ref: NBSpeech -> ref.speech.locale.value }
      Function("start") { ref: NBSpeech -> ref.start() }
      Function("stop") { ref: NBSpeech -> ref.speech.stop() }
      Function("remove") { ref: NBSpeech -> ref.remove() }
    }
  }
}
