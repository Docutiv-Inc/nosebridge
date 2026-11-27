package dev.nosebridge.camera

import com.meta.wearable.dat.camera.types.VideoFrame
import expo.modules.kotlin.jni.worklets.Worklet
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.runtime.WorkletRuntime
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/** JS shape of `FrameProcessorOptions` (see `src/frameProcessor.ts`). */
class FrameProcessorOptionsRecord : Record {
  @Field val fps: Double = 5.0
  @Field val pixels: String = "none"
  @Field val width: Int = 160
}

/**
 * Runs a JS worklet on stream frames, on its own thread and at most `fps` times a second.
 *
 * The worklet runs synchronously on the worklets UI runtime from that thread, so it never blocks
 * frame delivery, and frames that arrive while it's busy are dropped. Pixels, when asked for, are
 * sampled from the I420 frame at the requested width; only that small copy reaches JS.
 */
class NBFrameProcessor(
  private val worklet: Worklet,
  private val runtime: WorkletRuntime,
  private val options: FrameProcessorOptionsRecord,
) : NBFrameConsumer {
  private val executor = Executors.newSingleThreadExecutor { Thread(it, "nosebridge-frame-processor") }
  private val busy = AtomicBoolean(false)
  @Volatile private var lastTimeUs = Long.MIN_VALUE

  override fun onFrame(frame: VideoFrame) {
    if (frame.isCodecConfig) return
    val intervalUs = (1_000_000 / options.fps.coerceAtLeast(0.1)).toLong()
    val time = frame.presentationTimeUs
    if (lastTimeUs != Long.MIN_VALUE && time - lastTimeUs < intervalUs * 95 / 100) return
    if (!busy.compareAndSet(false, true)) return
    lastTimeUs = time
    // The frame's buffer is only valid during this call: sample it now.
    val argument = describe(frame)
    executor.execute {
      try {
        worklet.execute(runtime, argument)
      } finally {
        busy.set(false)
      }
    }
  }

  private fun describe(frame: VideoFrame): Map<String, Any?> {
    val result = mutableMapOf<String, Any?>(
      "timestamp" to frame.presentationTimeUs / 1000.0,
      "sourceWidth" to frame.width,
      "sourceHeight" to frame.height,
      "width" to 0,
      "height" to 0,
      "bytesPerRow" to 0,
      "pixelFormat" to null,
      "pixels" to null,
    )
    // Compressed (`hevc`) frames have no pixels to hand out.
    if (options.pixels == "none" || frame.isCompressed || frame.width <= 0 || frame.height <= 0) return result

    val width = minOf(options.width.coerceAtLeast(1), frame.width)
    val height = maxOf(1, frame.height * width / frame.width)
    val gray = options.pixels == "gray"
    val source = frame.buffer.duplicate()
    val pixels = if (gray) {
      I420.sampleGray(source, frame.width, frame.height, width, height)
    } else {
      I420.sampleRgba(source, frame.width, frame.height, width, height)
    }
    result["width"] = width
    result["height"] = height
    result["bytesPerRow"] = width * (if (gray) 1 else 4)
    result["pixelFormat"] = if (gray) "gray" else "rgba"
    result["pixels"] = pixels // a Uint8Array in JS
    return result
  }

  fun release() {
    executor.shutdown()
  }
}
