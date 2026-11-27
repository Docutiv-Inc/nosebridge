package dev.nosebridge.camera

import android.content.Context
import com.meta.wearable.dat.camera.photo.types.PhotoQuality
import com.meta.wearable.dat.camera.photo.types.PhotoResolution
import com.meta.wearable.dat.camera.photo.types.PhotoState
import com.meta.wearable.dat.camera.types.AudioCodec
import com.meta.wearable.dat.camera.types.AudioSampleRate
import com.meta.wearable.dat.camera.types.CameraState
import com.meta.wearable.dat.camera.types.StreamConfiguration
import com.meta.wearable.dat.camera.types.StreamState
import com.meta.wearable.dat.camera.types.VideoQuality
import dev.nosebridge.core.NBException
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import java.util.UUID

/** JS shape of `AudioConfiguration` (see `src/types.ts`). */
class AudioConfigurationRecord : Record {
  @Field val sampleRate: Int = 16000
  @Field val channels: Int = 1

  fun toSDK(): AudioCodec {
    val rate = when (sampleRate) {
      16000 -> AudioSampleRate.RATE_16000
      44100 -> AudioSampleRate.RATE_44100
      48000 -> AudioSampleRate.RATE_48000
      else -> throw NBException("INVALID_ARGUMENT", "sampleRate must be 16000, 44100 or 48000 (got $sampleRate)")
    }
    if (channels != 1 && channels != 2) {
      throw NBException("INVALID_ARGUMENT", "channels must be 1 or 2 (got $channels)")
    }
    return AudioCodec.PCM(rate, channels)
  }
}

/** JS shape of `StreamConfiguration` (see `src/types.ts`). */
class StreamConfigurationRecord : Record {
  @Field val codec: String = "raw"
  @Field val resolution: String = "medium"
  @Field val frameRate: Int = 24
  @Field val audio: AudioConfigurationRecord? = null

  fun toSDK(): StreamConfiguration {
    val quality = when (resolution) {
      "low" -> VideoQuality.LOW
      "medium" -> VideoQuality.MEDIUM
      "high" -> VideoQuality.HIGH
      else -> throw NBException("INVALID_ARGUMENT", "Unknown resolution '$resolution'")
    }
    val compress = when (codec) {
      "raw" -> false
      "hevc" -> true
      else -> throw NBException("INVALID_ARGUMENT", "Unknown codec '$codec'")
    }
    if (frameRate !in listOf(2, 7, 15, 24, 30)) {
      throw NBException("INVALID_ARGUMENT", "frameRate must be 2, 7, 15, 24 or 30 (got $frameRate)")
    }
    return StreamConfiguration(
      audioCodec = audio?.toSDK(),
      videoQuality = quality,
      frameRate = frameRate,
      compressVideo = compress,
    )
  }
}

object CameraMap {
  fun streamState(state: StreamState): String = when (state) {
    StreamState.STARTING -> "starting"
    StreamState.STARTED -> "started"
    StreamState.STREAMING -> "streaming"
    StreamState.STOPPING -> "stopping"
    StreamState.STOPPED -> "stopped"
    StreamState.PAUSED -> "paused"
    StreamState.CLOSED -> "closed"
  }

  fun cameraState(state: CameraState): String = when (state) {
    CameraState.STARTING -> "starting"
    CameraState.STARTED -> "started"
    CameraState.STOPPING -> "stopping"
    CameraState.STOPPED -> "stopped"
  }

  fun configuration(config: StreamConfiguration): Map<String, Any> = buildMap {
    put("codec", if (config.compressVideo) "hevc" else "raw")
    put(
      "resolution",
      when (config.videoQuality) {
        VideoQuality.LOW -> "low"
        VideoQuality.MEDIUM -> "medium"
        VideoQuality.HIGH -> "high"
      },
    )
    put("frameRate", config.frameRate)
    (config.audioCodec as? AudioCodec.PCM)?.let {
      put("audio", mapOf("sampleRate" to sampleRateHz(it.sampleRate), "channels" to it.numberOfChannels))
    }
  }

  fun sampleRateHz(rate: AudioSampleRate): Int = when (rate) {
    AudioSampleRate.RATE_16000 -> 16000
    AudioSampleRate.RATE_44100 -> 44100
    AudioSampleRate.RATE_48000 -> 48000
  }

  fun photoState(state: PhotoState): String = when (state) {
    PhotoState.STOPPED -> "stopped"
    PhotoState.STARTING -> "starting"
    PhotoState.STARTED -> "started"
    PhotoState.STOPPING -> "stopping"
  }

  fun photoResolution(value: String) = when (value) {
    "small" -> PhotoResolution.SMALL
    "medium" -> PhotoResolution.MEDIUM
    "large" -> PhotoResolution.LARGE
    "full" -> PhotoResolution.FULL
    else -> throw NBException("INVALID_ARGUMENT", "Unknown photo resolution '$value'")
  }

  fun photoQuality(value: String) = when (value) {
    "low" -> PhotoQuality.LOW
    "medium" -> PhotoQuality.MEDIUM
    "high" -> PhotoQuality.HIGH
    else -> throw NBException("INVALID_ARGUMENT", "Unknown photo quality '$value'")
  }
}

/** Writes captured media to `cache/nosebridge/` and returns the file. */
object MediaFiles {
  fun create(context: Context, extension: String): File {
    val directory = File(context.cacheDir, "nosebridge").apply { mkdirs() }
    return File(directory, "${UUID.randomUUID()}.$extension")
  }
}
