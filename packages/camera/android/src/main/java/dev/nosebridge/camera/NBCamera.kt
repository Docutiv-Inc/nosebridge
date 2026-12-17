package dev.nosebridge.camera

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.meta.wearable.dat.camera.Camera
import com.meta.wearable.dat.camera.removeCamera
import com.meta.wearable.dat.camera.types.AudioCodec
import com.meta.wearable.dat.camera.types.AudioFrame
import com.meta.wearable.dat.camera.types.PhotoData
import com.meta.wearable.dat.camera.types.StreamConfiguration
import com.meta.wearable.dat.camera.types.VideoFrame
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.NBErrors
import dev.nosebridge.core.NBException
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.sharedobjects.SharedObject
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import java.io.FileOutputStream
import java.util.concurrent.CopyOnWriteArrayList

/**
 * Receives every video frame of a stream on a background thread. The frame's buffer is only
 * valid during the call. Lets other native modules consume frames without going through JS.
 */
fun interface NBFrameConsumer {
  fun onFrame(frame: VideoFrame)

  /** Audio from the glasses, when the stream was configured with `audio` (experimental in DAT). */
  fun onAudio(frame: AudioFrame) {}
}

/** JS `CameraStream`. */
class NBCameraStream(
  appContext: AppContext,
  private val camera: Camera,
  val configuration: StreamConfiguration,
) : SharedObject(appContext) {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val consumers = CopyOnWriteArrayList<NBFrameConsumer>()
  @Volatile private var pendingSnapshot: CompletableDeferred<VideoFrameSnapshot>? = null
  @Volatile private var recorder: NBRecorder? = null
  @Volatile private var frameProcessor: NBFrameProcessor? = null

  val stream get() = camera.stream

  init {
    scope.launch {
      stream.state.drop(1).collect { emit("onStateChange", mapOf("state" to CameraMap.streamState(it))) }
    }
    scope.launch {
      stream.errorStream.collect { emit("onError", NBErrors.event(it)) }
    }
    scope.launch(Dispatchers.Default) {
      stream.videoStream.collect { frame ->
        pendingSnapshot?.let { deferred ->
          if (!frame.isCompressed) {
            pendingSnapshot = null
            deferred.complete(VideoFrameSnapshot.from(frame))
          }
        }
        for (consumer in consumers) consumer.onFrame(frame)
      }
    }
    if (configuration.audioCodec != null) {
      scope.launch(Dispatchers.Default) {
        stream.audioStream.collect { frame ->
          for (consumer in consumers) consumer.onAudio(frame)
        }
      }
    }
  }

  fun addFrameConsumer(consumer: NBFrameConsumer) {
    consumers.addIfAbsent(consumer)
  }

  fun removeFrameConsumer(consumer: NBFrameConsumer) {
    consumers.remove(consumer)
  }

  /** Errors from `start()` go to `onError`, like on iOS. */
  fun start() {
    stream.start().onFailure { error, _ -> emit("onError", NBErrors.event(error)) }
  }

  suspend fun capturePhoto(): Map<String, Any> {
    val photo = stream.capturePhoto().unwrap()
    val context = appContext?.reactContext ?: throw NBException("NO_CONTEXT", "React context is not available")
    return withContext(Dispatchers.IO) {
      when (photo) {
        is PhotoData.Bitmap -> {
          val file = MediaFiles.create(context, "jpg")
          FileOutputStream(file).use { photo.bitmap.compress(Bitmap.CompressFormat.JPEG, 92, it) }
          mapOf("uri" to file.toURI().toString(), "format" to "jpeg", "width" to photo.bitmap.width, "height" to photo.bitmap.height)
        }
        is PhotoData.HEIC -> {
          val bytes = ByteArray(photo.data.remaining()).also { photo.data.duplicate().get(it) }
          val file = MediaFiles.create(context, "heic").apply { writeBytes(bytes) }
          val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
          BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
          mapOf("uri" to file.toURI().toString(), "format" to "heic", "width" to bounds.outWidth, "height" to bounds.outHeight)
        }
      }
    }
  }

  // Recording

  val isRecording: Boolean get() = recorder != null

  fun startRecording(audio: Boolean) {
    if (recorder != null) throw NBException("RECORDING_IN_PROGRESS", "The stream is already recording")
    if (stream.state.value != com.meta.wearable.dat.camera.types.StreamState.STREAMING) {
      throw NBException("NOT_STREAMING", "Recording needs a streaming stream")
    }
    val context = appContext?.reactContext ?: throw NBException("NO_CONTEXT", "React context is not available")
    val pcm = if (audio) configuration.audioCodec as? AudioCodec.PCM else null
    val next = NBRecorder(MediaFiles.create(context, "mp4"), configuration.compressVideo, pcm)
    recorder = next
    consumers.addIfAbsent(next)
  }

  suspend fun stopRecording(): Map<String, Any> {
    val current = recorder ?: throw NBException("NOT_RECORDING", "The stream isn't recording")
    recorder = null
    consumers.remove(current)
    val result = CompletableDeferred<kotlin.Result<NBRecorder.Result>>()
    current.finish { result.complete(it) }
    val recording = result.await().getOrElse {
      throw it as? NBException ?: NBException("RECORDING_FAILED", it.message ?: "The recording failed", it)
    }
    return mapOf(
      "uri" to recording.file.toURI().toString(),
      "duration" to recording.durationUs / 1_000_000.0,
      "width" to recording.width,
      "height" to recording.height,
      "hasAudio" to recording.hasAudio,
    )
  }

  // Frame processor

  fun setFrameProcessor(processor: NBFrameProcessor?) {
    frameProcessor?.let {
      consumers.remove(it)
      it.release()
    }
    frameProcessor = processor
    processor?.let { consumers.addIfAbsent(it) }
  }

  /** Waits for the next decoded frame and saves it as a JPEG. */
  suspend fun takeSnapshot(): Map<String, Any> {
    if (configuration.compressVideo) {
      throw NBException("NO_FRAME", "Snapshots need the 'raw' codec on Android")
    }
    val deferred = CompletableDeferred<VideoFrameSnapshot>().also { pendingSnapshot = it }
    val frame = try {
      withTimeout(3_000) { deferred.await() }
    } catch (e: Exception) {
      pendingSnapshot = null
      throw NBException("NO_FRAME", "No video frame arrived from the glasses", e)
    }
    val context = appContext?.reactContext ?: throw NBException("NO_CONTEXT", "React context is not available")
    return withContext(Dispatchers.Default) {
      val bitmap = frame.toBitmap()
      val file = MediaFiles.create(context, "jpg")
      FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.JPEG, 90, it) }
      mapOf("uri" to file.toURI().toString(), "width" to bitmap.width, "height" to bitmap.height)
    }
  }

  fun release() {
    // Nobody can ask for an unfinished recording any more: the stream object is gone.
    recorder?.cancel()
    recorder = null
    frameProcessor?.release()
    frameProcessor = null
    consumers.clear()
    scope.cancel()
  }

  override fun sharedObjectDidRelease() {
    release()
    super.sharedObjectDidRelease()
  }
}

/** JS `Camera`. */
class NBCamera(
  appContext: AppContext,
  val camera: Camera,
  private val session: NBDeviceSession,
  configuration: StreamConfiguration,
) : SharedObject(appContext) {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  val stream = NBCameraStream(appContext, camera, configuration)

  /** Created on first use: most apps only stream, and the photo capability is experimental. */
  private val lazyPhoto = lazy { NBCameraPhoto(appContext, camera.photo) }
  val photo: NBCameraPhoto by lazyPhoto
  private var removed = false

  init {
    scope.launch {
      camera.state.drop(1).collect { emit("onStateChange", mapOf("state" to CameraMap.cameraState(it))) }
    }
  }

  /** Stops the camera and detaches it, so `addCamera` works again on the same session (as on iOS). */
  fun stop() {
    camera.stop()
    // Once only: a later camera on the same session must not be removed by this object.
    if (!removed) {
      removed = true
      session.session.removeCamera()
    }
  }

  override fun sharedObjectDidRelease() {
    stop()
    stream.release()
    if (lazyPhoto.isInitialized()) photo.release()
    scope.cancel()
    super.sharedObjectDidRelease()
  }
}
