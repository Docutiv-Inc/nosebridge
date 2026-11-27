package dev.nosebridge.inputs

import com.meta.wearable.dat.inputs.Inputs
import com.meta.wearable.dat.inputs.removeInputs
import com.meta.wearable.dat.inputs.types.CapturePressType
import com.meta.wearable.dat.inputs.types.DragAction
import com.meta.wearable.dat.inputs.types.InputEvent
import com.meta.wearable.dat.inputs.types.InputSource
import com.meta.wearable.dat.inputs.types.InputsConfiguration
import com.meta.wearable.dat.inputs.types.InputsError
import com.meta.wearable.dat.inputs.types.InputsState
import com.meta.wearable.dat.inputs.types.NavDirection
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.NBException
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.sharedobjects.SharedObject
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.launch

/** JS shape of `InputsConfiguration` (see `src/types.ts`). */
class InputsConfigurationRecord : Record {
  @Field val sources: List<String>? = null
  @Field val consumeBack: Boolean = true

  fun toSDK(): InputsConfiguration {
    val chosen = sources ?: return InputsConfiguration(consumeBack = consumeBack)
    return InputsConfiguration(sources = chosen.map(InputsMap::source).toSet(), consumeBack = consumeBack)
  }
}

/**
 * JS `Inputs`: buttons, touchpad and Neural Band gestures from the glasses. Experimental.
 *
 * The capability has no start or stop: it delivers events from the moment it's added until it's
 * removed from the session.
 */
class NBInputs(
  appContext: AppContext,
  val inputs: Inputs,
  private val session: NBDeviceSession,
) : SharedObject(appContext) {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private var removed = false

  init {
    scope.launch {
      inputs.state.drop(1).collect { emit("onStateChange", mapOf("state" to InputsMap.state(it))) }
    }
    scope.launch {
      inputs.errors.filterNotNull().collect {
        emit("onError", mapOf("code" to InputsMap.errorCode(it), "message" to it.description))
      }
    }
    scope.launch {
      inputs.events.collect { emit("onInput", InputsMap.event(it)) }
    }
  }

  val configuration: Map<String, Any>
    get() = mapOf(
      "sources" to inputs.configuration.sources.map(InputsMap::source).sorted(),
      "consumeBack" to inputs.configuration.consumeBack,
    )

  /**
   * Detaches the capability, so `addInputs` works again on the same session. Once only: a later
   * capability on the same session must not be removed by this object.
   */
  fun remove() {
    if (removed) return
    removed = true
    scope.cancel()
    session.session.removeInputs().unwrap()
  }

  override fun sharedObjectDidRelease() {
    runCatching { remove() }
    scope.cancel()
    super.sharedObjectDidRelease()
  }
}

object InputsMap {
  fun state(state: InputsState) = when (state) {
    InputsState.INACTIVE -> "inactive"
    InputsState.ACTIVATING -> "activating"
    InputsState.ACTIVE -> "active"
    InputsState.DEACTIVATING -> "deactivating"
  }

  fun source(source: InputSource) = when (source) {
    InputSource.CAPTOUCH -> "captouch"
    InputSource.NEURAL_BAND -> "neuralBand"
    InputSource.CAPTURE_BUTTON -> "captureButton"
    InputSource.ACTION_BUTTON -> "actionButton"
    InputSource.NEURAL_BAND_DRAG -> "neuralBandDrag"
    InputSource.UNKNOWN -> "unknown"
  }

  fun source(value: String) = when (value) {
    "captouch" -> InputSource.CAPTOUCH
    "neuralBand" -> InputSource.NEURAL_BAND
    "captureButton" -> InputSource.CAPTURE_BUTTON
    "actionButton" -> InputSource.ACTION_BUTTON
    "neuralBandDrag" -> InputSource.NEURAL_BAND_DRAG
    else -> throw NBException("INVALID_ARGUMENT", "Unknown input source '$value'")
  }

  fun event(event: InputEvent): Map<String, Any?> {
    val payload = mutableMapOf<String, Any?>(
      "source" to source(event.source),
      "timestamp" to event.timestampMs.toDouble(),
    )
    when (event) {
      is InputEvent.Nav -> {
        payload["type"] = "nav"
        payload["direction"] = when (event.direction) {
          NavDirection.UP -> "up"
          NavDirection.DOWN -> "down"
          NavDirection.LEFT -> "left"
          NavDirection.RIGHT -> "right"
        }
      }
      is InputEvent.Select -> payload["type"] = "select"
      is InputEvent.Back -> payload["type"] = "back"
      is InputEvent.Button -> {
        payload["type"] = "button"
        payload["button"] = "action"
      }
      is InputEvent.Capture -> {
        payload["type"] = "capture"
        payload["pressType"] = when (event.pressType) {
          CapturePressType.SHORT_PRESS -> "shortPress"
          CapturePressType.HOLD -> "hold"
          CapturePressType.DOUBLE_PRESS -> "doublePress"
        }
      }
      is InputEvent.Drag -> {
        payload["type"] = "drag"
        payload["action"] = when (event.action) {
          DragAction.DOWN -> "down"
          DragAction.MOVE -> "move"
          DragAction.UP -> "up"
        }
        payload["x"] = event.x.toDouble()
        payload["y"] = event.y.toDouble()
        payload["dx"] = event.dx.toDouble()
        payload["dy"] = event.dy.toDouble()
      }
      else -> payload["type"] = "unknown"
    }
    return payload
  }

  /** The SDK's names match the shared JS codes. */
  fun errorCode(error: InputsError) = error.name
}
