package dev.nosebridge.motion

import com.meta.wearable.dat.motion.Motion
import com.meta.wearable.dat.motion.removeMotion
import com.meta.wearable.dat.motion.types.MotionConfiguration
import com.meta.wearable.dat.motion.types.MotionError
import com.meta.wearable.dat.motion.types.MotionSample
import com.meta.wearable.dat.motion.types.MotionSamplingRate
import com.meta.wearable.dat.motion.types.MotionSource
import com.meta.wearable.dat.motion.types.MotionState
import com.meta.wearable.dat.motion.types.Vector3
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

/** JS shape of `MotionConfiguration` (see `src/types.ts`). */
class MotionConfigurationRecord : Record {
  @Field val samplingRate: Int = 10

  fun toSDK() = MotionConfiguration(MotionMap.samplingRate(samplingRate))
}

/**
 * JS `Motion`: accelerometer, gyroscope, magnetometer and orientation samples from the glasses.
 * Experimental. Samples are small, so they go to JS as events at the configured rate.
 */
class NBMotion(
  appContext: AppContext,
  val motion: Motion,
  private val session: NBDeviceSession,
) : SharedObject(appContext) {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private var removed = false

  init {
    scope.launch {
      motion.state.drop(1).collect { emit("onStateChange", mapOf("state" to MotionMap.state(it))) }
    }
    scope.launch {
      motion.errors.filterNotNull().collect {
        emit("onError", mapOf("code" to MotionMap.errorCode(it), "message" to it.description))
      }
    }
    scope.launch {
      motion.samples.collect { emit("onSample", MotionMap.sample(it)) }
    }
  }

  /**
   * Detaches the capability, so `addMotion` works again on the same session. Once only: a later
   * capability on the same session must not be removed by this object.
   */
  fun remove() {
    if (removed) return
    removed = true
    scope.cancel()
    session.session.removeMotion().unwrap()
  }

  override fun sharedObjectDidRelease() {
    runCatching { remove() }
    scope.cancel()
    super.sharedObjectDidRelease()
  }
}

object MotionMap {
  fun samplingRate(hz: Int) = when (hz) {
    5 -> MotionSamplingRate.HZ_5
    10 -> MotionSamplingRate.HZ_10
    15 -> MotionSamplingRate.HZ_15
    24 -> MotionSamplingRate.HZ_24
    30 -> MotionSamplingRate.HZ_30
    60 -> MotionSamplingRate.HZ_60
    else -> throw NBException("INVALID_ARGUMENT", "Unsupported sampling rate $hz Hz (use 5, 10, 15, 24, 30 or 60)")
  }

  fun samplingRate(rate: MotionSamplingRate) = when (rate) {
    MotionSamplingRate.HZ_5 -> 5
    MotionSamplingRate.HZ_10 -> 10
    MotionSamplingRate.HZ_15 -> 15
    MotionSamplingRate.HZ_24 -> 24
    MotionSamplingRate.HZ_30 -> 30
    MotionSamplingRate.HZ_60 -> 60
  }

  fun state(state: MotionState) = when (state) {
    MotionState.STOPPED -> "stopped"
    MotionState.STARTING -> "starting"
    MotionState.STARTED -> "started"
    MotionState.STOPPING -> "stopping"
    MotionState.PAUSED -> "paused"
  }

  fun sample(sample: MotionSample): Map<String, Any?> = mapOf(
    // Nanoseconds don't fit a JS number exactly; milliseconds with a fraction do.
    "timestamp" to sample.timestampNs / 1_000_000.0,
    "accelerometer" to vector(sample.accelerometer),
    "gyroscope" to vector(sample.gyroscope),
    "magnetometer" to vector(sample.magnetometer),
    "orientation" to sample.orientation?.let {
      mapOf("x" to it.x.toDouble(), "y" to it.y.toDouble(), "z" to it.z.toDouble(), "w" to it.w.toDouble())
    },
    "source" to when (sample.source) {
      MotionSource.GLASSES -> "glasses"
      MotionSource.NEURAL_BAND -> "neuralBand"
      MotionSource.UNKNOWN -> "unknown"
    },
  )

  private fun vector(v: Vector3?) = v?.let { mapOf("x" to it.x.toDouble(), "y" to it.y.toDouble(), "z" to it.z.toDouble()) }

  /** The SDK's names match the shared JS codes. */
  fun errorCode(error: MotionError) = error.name
}
