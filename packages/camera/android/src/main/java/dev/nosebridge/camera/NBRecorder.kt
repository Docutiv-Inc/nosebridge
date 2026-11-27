package dev.nosebridge.camera

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.util.Log
import com.meta.wearable.dat.camera.types.AudioCodec
import com.meta.wearable.dat.camera.types.AudioFrame
import com.meta.wearable.dat.camera.types.VideoFrame
import dev.nosebridge.core.NBException
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.Executors
import kotlin.math.abs

/**
 * Records a stream to an MP4 file. Compressed (`hevc`) frames are muxed as they arrive; decoded
 * (`raw`, I420) frames are encoded to H.264. PCM audio, when the stream has it, is encoded to AAC.
 *
 * Every call hops onto one thread, so MediaMuxer and the codecs are only touched from there.
 */
class NBRecorder(
  private val file: File,
  private val compressed: Boolean,
  private val audio: AudioCodec.PCM?,
) : NBFrameConsumer {
  class Result(val file: File, val durationUs: Long, val width: Int, val height: Int, val hasAudio: Boolean)

  private val executor = Executors.newSingleThreadExecutor { Thread(it, "nosebridge-recorder") }
  private var muxer: MediaMuxer? = null
  private var started = false
  private var finishing = false
  private var failure: Throwable? = null

  private var videoTrack = -1
  private var audioTrack = -1
  private var width = 0
  private var height = 0
  private var hevcConfig: ByteArray? = null
  private var videoEncoder: MediaCodec? = null
  private var audioEncoder: MediaCodec? = null

  private var firstVideoUs = -1L
  private var lastVideoUs = -1L
  private var audioOffsetUs: Long? = null
  private val info = MediaCodec.BufferInfo()

  // MARK: NBFrameConsumer

  override fun onFrame(frame: VideoFrame) {
    // The buffer is only valid during this call.
    val bytes = ByteArray(frame.buffer.remaining()).also { frame.buffer.duplicate().get(it) }
    val time = frame.presentationTimeUs
    val (w, h, codecConfig) = Triple(frame.width, frame.height, frame.isCodecConfig)
    executor.execute { guarded { appendVideo(bytes, w, h, time, codecConfig) } }
  }

  override fun onAudio(frame: AudioFrame) {
    if (audio == null) return
    val bytes = ByteArray(frame.buffer.remaining()).also { frame.buffer.duplicate().get(it) }
    val time = frame.presentationTimeUs
    executor.execute { guarded { appendAudio(bytes, time) } }
  }

  private inline fun guarded(block: () -> Unit) {
    if (finishing || failure != null) return
    try {
      block()
    } catch (e: Exception) {
      Log.w(TAG, "Recording failed", e)
      failure = e
    }
  }

  // MARK: Video

  private fun appendVideo(bytes: ByteArray, w: Int, h: Int, timeUs: Long, codecConfig: Boolean) {
    if (compressed) appendCompressed(bytes, w, h, timeUs, codecConfig) else encodeRaw(bytes, w, h, timeUs)
  }

  private fun appendCompressed(bytes: ByteArray, w: Int, h: Int, timeUs: Long, codecConfig: Boolean) {
    if (codecConfig) {
      hevcConfig = bytes
      return
    }
    val keyFrame = Hevc.isKeyFrame(bytes)
    if (videoTrack < 0) {
      // A passthrough file must start on a key frame, with the parameter sets that describe it.
      val config = hevcConfig ?: return
      if (!keyFrame) return
      val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_HEVC, w, h).apply {
        setByteBuffer("csd-0", ByteBuffer.wrap(config))
      }
      width = w
      height = h
      videoTrack = muxer().addTrack(format)
      startMuxerIfReady()
    }
    writeVideo(ByteBuffer.wrap(bytes), bytes.size, timeUs, if (keyFrame) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0)
  }

  private fun encodeRaw(bytes: ByteArray, w: Int, h: Int, timeUs: Long) {
    val encoder = videoEncoder ?: startVideoEncoder(w, h)
    val index = encoder.dequeueInputBuffer(10_000)
    if (index >= 0) {
      val image = encoder.getInputImage(index)
      if (image != null) {
        I420.copyInto(bytes, w, h, image)
        encoder.queueInputBuffer(index, 0, w * h * 3 / 2, timeUs, 0)
      } else {
        encoder.queueInputBuffer(index, 0, 0, timeUs, 0)
      }
    }
    drainVideoEncoder(endOfStream = false)
  }

  private fun startVideoEncoder(w: Int, h: Int): MediaCodec {
    width = w
    height = h
    val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, w, h).apply {
      setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
      setInteger(MediaFormat.KEY_BIT_RATE, w * h * 4)
      setInteger(MediaFormat.KEY_FRAME_RATE, 30)
      setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
    }
    return MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC).also {
      it.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
      it.start()
      videoEncoder = it
    }
  }

  private fun drainVideoEncoder(endOfStream: Boolean) {
    val encoder = videoEncoder ?: return
    while (true) {
      val index = encoder.dequeueOutputBuffer(info, if (endOfStream) 10_000 else 0)
      when {
        index == MediaCodec.INFO_TRY_AGAIN_LATER -> if (!endOfStream) return
        index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
          videoTrack = muxer().addTrack(encoder.outputFormat)
          startMuxerIfReady()
        }
        index >= 0 -> {
          val buffer = encoder.getOutputBuffer(index)
          val isConfig = info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
          if (buffer != null && !isConfig && info.size > 0) {
            writeVideo(buffer, info.size, info.presentationTimeUs, info.flags)
          }
          encoder.releaseOutputBuffer(index, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
        }
      }
    }
  }

  private fun writeVideo(buffer: ByteBuffer, size: Int, timeUs: Long, flags: Int) {
    if (!started) return
    if (firstVideoUs < 0) firstVideoUs = timeUs
    if (timeUs <= lastVideoUs) return // the muxer needs increasing timestamps
    lastVideoUs = timeUs
    val sample = MediaCodec.BufferInfo().apply { set(0, size, timeUs - firstVideoUs, flags) }
    buffer.position(0)
    muxer().writeSampleData(videoTrack, buffer, sample)
  }

  // MARK: Audio

  private fun appendAudio(bytes: ByteArray, timeUs: Long) {
    // Audio before the first written video frame has nothing to line up with.
    if (firstVideoUs < 0 || audioTrack < 0) return
    val offset = audioOffsetUs ?: run {
      // The SDK doesn't promise that audio and video share a clock. When they are far apart,
      // line the audio up with the latest video frame instead.
      val gap = lastVideoUs - timeUs
      (if (abs(gap) > 1_000_000) gap else 0L).also { audioOffsetUs = it }
    }
    val time = timeUs + offset
    if (time < firstVideoUs) return
    val encoder = audioEncoder ?: return
    var position = 0
    while (position < bytes.size) {
      val index = encoder.dequeueInputBuffer(10_000)
      if (index < 0) break
      val input = encoder.getInputBuffer(index) ?: break
      input.clear()
      val count = minOf(input.remaining(), bytes.size - position)
      input.put(bytes, position, count)
      val chunkTime = time + position.toLong() * 1_000_000 / bytesPerSecond()
      encoder.queueInputBuffer(index, 0, count, chunkTime, 0)
      position += count
    }
    drainAudioEncoder(endOfStream = false)
  }

  private fun bytesPerSecond(): Long {
    val pcm = audio ?: return 1
    return CameraMap.sampleRateHz(pcm.sampleRate).toLong() * pcm.numberOfChannels * 2
  }

  /**
   * The audio track's format is known up front (AAC-LC needs only a 2-byte AudioSpecificConfig),
   * so the muxer can start as soon as the video track exists.
   */
  private fun addAudioTrack() {
    val pcm = audio ?: return
    val rate = CameraMap.sampleRateHz(pcm.sampleRate)
    val channels = pcm.numberOfChannels
    val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, rate, channels).apply {
      setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
      setInteger(MediaFormat.KEY_BIT_RATE, 64_000 * channels)
    }
    val encoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
    encoder.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    encoder.start()
    audioEncoder = encoder
    val trackFormat = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, rate, channels).apply {
      setByteBuffer("csd-0", ByteBuffer.wrap(Aac.audioSpecificConfig(rate, channels)))
    }
    audioTrack = muxer().addTrack(trackFormat)
  }

  private fun drainAudioEncoder(endOfStream: Boolean) {
    val encoder = audioEncoder ?: return
    while (true) {
      val index = encoder.dequeueOutputBuffer(info, if (endOfStream) 10_000 else 0)
      when {
        index == MediaCodec.INFO_TRY_AGAIN_LATER -> if (!endOfStream) return
        index >= 0 -> {
          val buffer = encoder.getOutputBuffer(index)
          val isConfig = info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
          if (buffer != null && !isConfig && info.size > 0 && started) {
            val sample = MediaCodec.BufferInfo().apply {
              set(info.offset, info.size, maxOf(0, info.presentationTimeUs - firstVideoUs), info.flags)
            }
            muxer().writeSampleData(audioTrack, buffer, sample)
          }
          encoder.releaseOutputBuffer(index, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
        }
      }
    }
  }

  // MARK: Muxer

  private fun muxer(): MediaMuxer =
    muxer ?: MediaMuxer(file.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4).also { muxer = it }

  private fun startMuxerIfReady() {
    if (started || videoTrack < 0) return
    if (audio != null && audioTrack < 0) addAudioTrack()
    muxer().start()
    started = true
  }

  // MARK: Finishing

  /** Finishes the file. Fails when no key frame arrived, so there's nothing to play. */
  fun finish(callback: (kotlin.Result<Result>) -> Unit) {
    executor.execute {
      val result = runCatching {
        failure?.let { throw NBException("RECORDING_FAILED", it.message ?: "The recording failed", it) }
        videoEncoder?.let { encoder ->
          val index = encoder.dequeueInputBuffer(10_000)
          if (index >= 0) encoder.queueInputBuffer(index, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
          drainVideoEncoder(endOfStream = true)
        }
        audioEncoder?.let { encoder ->
          val index = encoder.dequeueInputBuffer(10_000)
          if (index >= 0) encoder.queueInputBuffer(index, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
          drainAudioEncoder(endOfStream = true)
        }
        if (!started || firstVideoUs < 0) {
          throw NBException("NO_FRAME", "No video arrived while recording")
        }
        muxer?.stop()
        Result(file, lastVideoUs - firstVideoUs, width, height, audioTrack >= 0)
      }
      finishing = true
      release()
      if (result.isFailure) file.delete()
      callback(result)
    }
    executor.shutdown()
  }

  fun cancel() {
    executor.execute {
      finishing = true
      release()
      file.delete()
    }
    executor.shutdown()
  }

  private fun release() {
    listOfNotNull(videoEncoder, audioEncoder).forEach {
      runCatching { it.stop() }
      runCatching { it.release() }
    }
    videoEncoder = null
    audioEncoder = null
    runCatching { muxer?.release() }
    muxer = null
  }

  companion object {
    private const val TAG = "Nosebridge"
  }
}

/** HEVC Annex-B helpers. */
object Hevc {
  /** Whether the access unit holds an IRAP picture (IDR, CRA or BLA): NAL unit types 16–23. */
  fun isKeyFrame(data: ByteArray): Boolean {
    var i = 0
    while (i + 3 < data.size) {
      val startCode = data[i] == 0.toByte() && data[i + 1] == 0.toByte() &&
        (data[i + 2] == 1.toByte() || (data[i + 2] == 0.toByte() && data[i + 3] == 1.toByte()))
      if (startCode) {
        val header = if (data[i + 2] == 1.toByte()) i + 3 else i + 4
        if (header < data.size) {
          val type = (data[header].toInt() shr 1) and 0x3F
          if (type in 16..23) return true
        }
        i = header
      } else {
        i++
      }
    }
    return false
  }
}

/** AAC helpers. */
object Aac {
  private val sampleRates = intArrayOf(96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000)

  /** The 2-byte AudioSpecificConfig for AAC-LC (object type 2). */
  fun audioSpecificConfig(sampleRate: Int, channels: Int): ByteArray {
    val index = sampleRates.indexOf(sampleRate).takeIf { it >= 0 } ?: 4
    val objectType = 2
    return byteArrayOf(
      ((objectType shl 3) or (index shr 1)).toByte(),
      (((index and 1) shl 7) or (channels shl 3)).toByte(),
    )
  }
}
