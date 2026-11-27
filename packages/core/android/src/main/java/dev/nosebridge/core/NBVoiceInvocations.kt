package dev.nosebridge.core

import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.selectors.DeviceSelector
import com.meta.wearable.dat.core.voiceinvocations.VoiceInvocationsStream
import com.meta.wearable.dat.core.voiceinvocations.startVoiceInvocationsStream
import com.meta.wearable.dat.core.voiceinvocations.types.SessionState
import com.meta.wearable.dat.core.voiceinvocations.types.actions.LaunchApp
import com.meta.wearable.dat.core.voiceinvocations.types.actions.ResponseHandle
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.sharedobjects.SharedObject
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/**
 * JS `VoiceInvocationsStream`: "Hey Meta, open <app>" requests from the glasses. The SDK's stream
 * starts as soon as it's created and follows the selector's device by itself.
 *
 * Experimental: Voice Invocation must be enabled for the app in the Wearables Developer Center.
 */
class NBVoiceInvocations(appContext: AppContext, selector: DeviceSelector) : SharedObject(appContext) {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val stream: VoiceInvocationsStream = Wearables.startVoiceInvocationsStream(selector)
  private val pending = ConcurrentHashMap<String, ResponseHandle>()
  @Volatile private var closed = false

  init {
    scope.launch {
      stream.state.drop(1).collect { emit("onStateChange", mapOf("state" to stateName(it))) }
    }
    scope.launch {
      stream.invocations.collect { invocation ->
        if (invocation is LaunchApp) {
          val id = UUID.randomUUID().toString()
          pending[id] = invocation.responseHandle
          // Android's LaunchApp doesn't say which device asked.
          emit("onInvocation", mapOf("id" to id, "type" to "launchApp", "deviceId" to null))
        }
      }
    }
    scope.launch {
      stream.errors.collect { emit("onError", NBErrors.event(it)) }
    }
  }

  val state: String
    get() = if (closed) "stopped" else stateName(stream.state.value)

  /** Answers an invocation once. Resolves with whether Meta AI received the answer. */
  suspend fun respond(id: String, success: Boolean, output: String?): Boolean {
    val handle = pending.remove(id)
      ?: throw NBException("INVALID_REQUEST", "This voice invocation was already answered")
    return if (success) handle.sendSuccess(output) else handle.sendFailure(output)
  }

  fun stop() {
    if (closed) return
    closed = true
    stream.close()
    emit("onStateChange", mapOf("state" to "stopped"))
  }

  override fun sharedObjectDidRelease() {
    stop()
    scope.cancel()
    super.sharedObjectDidRelease()
  }

  private fun stateName(state: SessionState) = when (state) {
    SessionState.STARTING -> "starting"
    SessionState.STARTED -> "started"
    SessionState.STOPPED -> "stopped"
  }
}
