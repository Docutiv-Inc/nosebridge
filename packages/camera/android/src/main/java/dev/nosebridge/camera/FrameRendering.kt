package dev.nosebridge.camera

import android.graphics.Bitmap
import android.media.Image
import android.media.MediaCodec
import android.media.MediaFormat
import android.util.Log
import android.view.Surface
import com.meta.wearable.dat.camera.types.VideoFrame
import java.nio.ByteBuffer

/**
 * A copy of a decoded frame. The SDK documents `VideoFrame.buffer` as YUV pixel data; this assumes
 * the planar I420 layout (Y, then U, then V at quarter size).
 * TODO(android): confirm the layout on hardware and against MockDeviceKit.
 */
class VideoFrameSnapshot(val data: ByteArray, val width: Int, val height: Int) {
  fun toBitmap(): Bitmap {
    val pixels = IntArray(width * height)
    I420.toArgb(data, width, height, pixels)
    return Bitmap.createBitmap(pixels, width, height, Bitmap.Config.ARGB_8888)
  }

  companion object {
    fun from(frame: VideoFrame): VideoFrameSnapshot {
      val buffer = frame.buffer.duplicate()
      val bytes = ByteArray(buffer.remaining()).also { buffer.get(it) }
      return VideoFrameSnapshot(bytes, frame.width, frame.height)
    }
  }
}

object I420 {
  /** Nearest-neighbour grayscale (the Y plane) at `outWidth`×`outHeight`. */
  fun sampleGray(source: ByteBuffer, width: Int, height: Int, outWidth: Int, outHeight: Int): ByteArray {
    val out = ByteArray(outWidth * outHeight)
    if (source.limit() < width * height) return out
    for (y in 0 until outHeight) {
      val sourceRow = (y * height / outHeight) * width
      for (x in 0 until outWidth) {
        out[y * outWidth + x] = source.get(sourceRow + x * width / outWidth)
      }
    }
    return out
  }

  /** Nearest-neighbour RGBA (4 bytes per pixel) at `outWidth`×`outHeight`. */
  fun sampleRgba(source: ByteBuffer, width: Int, height: Int, outWidth: Int, outHeight: Int): ByteArray {
    val out = ByteArray(outWidth * outHeight * 4)
    val frameSize = width * height
    val chromaWidth = width / 2
    val uOffset = frameSize
    val vOffset = frameSize + frameSize / 4
    if (source.limit() < vOffset + frameSize / 4) return out
    for (y in 0 until outHeight) {
      val sy = y * height / outHeight
      for (x in 0 until outWidth) {
        val sx = x * width / outWidth
        val chroma = (sy / 2) * chromaWidth + sx / 2
        val c = 1192 * maxOf((source.get(sy * width + sx).toInt() and 0xFF) - 16, 0)
        val u = (source.get(uOffset + chroma).toInt() and 0xFF) - 128
        val v = (source.get(vOffset + chroma).toInt() and 0xFF) - 128
        val i = (y * outWidth + x) * 4
        out[i] = ((c + 1634 * v) shr 10).coerceIn(0, 255).toByte()
        out[i + 1] = ((c - 833 * v - 400 * u) shr 10).coerceIn(0, 255).toByte()
        out[i + 2] = ((c + 2066 * u) shr 10).coerceIn(0, 255).toByte()
        out[i + 3] = 0xFF.toByte()
      }
    }
    return out
  }

  /** Copies an I420 frame into a YUV_420_888 codec input image, whatever its strides. */
  fun copyInto(data: ByteArray, width: Int, height: Int, image: Image) {
    val chromaWidth = width / 2
    val chromaHeight = height / 2
    val planes = image.planes
    copyPlane(data, 0, width, width, height, planes[0])
    copyPlane(data, width * height, chromaWidth, chromaWidth, chromaHeight, planes[1])
    copyPlane(data, width * height + chromaWidth * chromaHeight, chromaWidth, chromaWidth, chromaHeight, planes[2])
  }

  private fun copyPlane(data: ByteArray, offset: Int, stride: Int, width: Int, height: Int, plane: Image.Plane) {
    val buffer = plane.buffer
    val rowStride = plane.rowStride
    val pixelStride = plane.pixelStride
    for (row in 0 until height) {
      val source = offset + row * stride
      if (pixelStride == 1) {
        buffer.position(row * rowStride)
        buffer.put(data, source, width)
      } else {
        // Semi-planar (NV12/NV21) inputs interleave U and V: write every `pixelStride` bytes.
        for (column in 0 until width) {
          buffer.put(row * rowStride + column * pixelStride, data[source + column])
        }
      }
    }
  }

  fun toArgb(data: ByteArray, width: Int, height: Int, out: IntArray) {
    val frameSize = width * height
    val chromaWidth = width / 2
    val uOffset = frameSize
    val vOffset = frameSize + frameSize / 4
    if (data.size < vOffset + frameSize / 4) return
    for (y in 0 until height) {
      val chromaRow = (y / 2) * chromaWidth
      for (x in 0 until width) {
        val yValue = (data[y * width + x].toInt() and 0xFF) - 16
        val u = (data[uOffset + chromaRow + x / 2].toInt() and 0xFF) - 128
        val v = (data[vOffset + chromaRow + x / 2].toInt() and 0xFF) - 128
        val c = 1192 * maxOf(yValue, 0)
        val r = ((c + 1634 * v) shr 10).coerceIn(0, 255)
        val g = ((c - 833 * v - 400 * u) shr 10).coerceIn(0, 255)
        val b = ((c + 2066 * u) shr 10).coerceIn(0, 255)
        out[y * width + x] = (0xFF shl 24) or (r shl 16) or (g shl 8) or b
      }
    }
  }
}

/** Decodes compressed (`hevc`) frames straight onto a Surface with MediaCodec. */
class HevcSurfaceDecoder(private val surface: Surface) {
  private var codec: MediaCodec? = null
  private var configData: ByteArray? = null
  private val info = MediaCodec.BufferInfo()

  fun decode(frame: VideoFrame) {
    val bytes = ByteArray(frame.buffer.remaining()).also { frame.buffer.duplicate().get(it) }
    if (frame.isCodecConfig) {
      configData = bytes
    }
    val decoder = codec ?: start(frame.width, frame.height) ?: return
    try {
      val index = decoder.dequeueInputBuffer(10_000)
      if (index >= 0) {
        decoder.getInputBuffer(index)?.apply {
          clear()
          put(bytes)
        }
        val flags = if (frame.isCodecConfig) MediaCodec.BUFFER_FLAG_CODEC_CONFIG else 0
        decoder.queueInputBuffer(index, 0, bytes.size, frame.presentationTimeUs, flags)
      }
      var out = decoder.dequeueOutputBuffer(info, 0)
      while (out >= 0) {
        decoder.releaseOutputBuffer(out, true)
        out = decoder.dequeueOutputBuffer(info, 0)
      }
    } catch (e: IllegalStateException) {
      Log.w("Nosebridge", "HEVC decode failed, restarting decoder", e)
      release()
    }
  }

  private fun start(width: Int, height: Int): MediaCodec? {
    val csd = configData ?: return null
    return try {
      val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_HEVC, width, height)
      format.setByteBuffer("csd-0", ByteBuffer.wrap(csd))
      MediaCodec.createDecoderByType(MediaFormat.MIMETYPE_VIDEO_HEVC).also {
        it.configure(format, surface, null, 0)
        it.start()
        codec = it
      }
    } catch (e: Exception) {
      Log.w("Nosebridge", "Could not start the HEVC decoder", e)
      null
    }
  }

  fun release() {
    codec?.let {
      runCatching { it.stop() }
      runCatching { it.release() }
    }
    codec = null
  }
}
