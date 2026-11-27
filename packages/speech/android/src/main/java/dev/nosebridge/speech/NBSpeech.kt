package dev.nosebridge.speech

import com.meta.wearable.dat.speech.Speech
import com.meta.wearable.dat.speech.removeSpeech
import com.meta.wearable.dat.speech.types.SpeechError
import com.meta.wearable.dat.speech.types.SpeechState
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.sharedobjects.SharedObject
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.launch

/** JS `Speech`: on-device speech recognition on the glasses. Experimental. */
class NBSpeech(
  appContext: AppContext,
  val speech: Speech,
  private val session: NBDeviceSession,
) : SharedObject(appContext) {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private var removed = false

  init {
    scope.launch {
      speech.state.drop(1).collect { emit("onStateChange", mapOf("state" to SpeechMap.state(it))) }
    }
    scope.launch {
      // A StateFlow: the current value (if any) came before JS was listening.
      speech.transcriptions.drop(1).filterNotNull().collect {
        emit("onTranscription", mapOf("text" to it.text, "isFinal" to it.isFinal, "confidence" to it.confidence.toDouble()))
      }
    }
    scope.launch {
      speech.locale.drop(1).filterNotNull().collect { emit("onLocaleChange", mapOf("locale" to it)) }
    }
    scope.launch {
      speech.errors.filterNotNull().collect { emitError(it) }
    }
  }

  /** Failures arrive through `onError`, as on iOS. */
  fun start() {
    speech.start().fold(onSuccess = {}, onFailure = { error, _ -> emitError(error) })
  }

  private fun emitError(error: SpeechError) {
    // `errorDetails` carries the device's own explanation, when there is one.
    val message = speech.errorDetails.value ?: error.description
    emit("onError", mapOf("code" to SpeechMap.errorCode(error), "message" to message))
  }

  /**
   * Detaches the capability, so `addSpeech` works again on the same session. Once only: a later
   * capability on the same session must not be removed by this object.
   */
  fun remove() {
    if (removed) return
    removed = true
    scope.cancel()
    speech.stop()
    session.session.removeSpeech().unwrap()
  }

  override fun sharedObjectDidRelease() {
    runCatching { remove() }
    scope.cancel()
    super.sharedObjectDidRelease()
  }
}

object SpeechMap {
  fun state(state: SpeechState) = when (state) {
    SpeechState.STARTING -> "starting"
    SpeechState.STARTED -> "started"
    SpeechState.STOPPING -> "stopping"
    SpeechState.STOPPED -> "stopped"
  }

  fun errorCode(error: SpeechError) = when (error.name) {
    "UNAVAILABLE" -> "SPEECH_UNAVAILABLE"
    "START_FAILED" -> "SPEECH_START_FAILED"
    "UNEXPECTED_ERROR" -> "INTERNAL_ERROR"
    else -> error.name
  }
}
