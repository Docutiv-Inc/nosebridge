package dev.nosebridge.camera

import android.graphics.BitmapFactory
import androidx.exifinterface.media.ExifInterface
import com.meta.wearable.dat.camera.photo.Photo
import com.meta.wearable.dat.camera.photo.types.PhotoCaptureData
import com.meta.wearable.dat.camera.photo.types.PhotoQuality
import com.meta.wearable.dat.camera.photo.types.PhotoResolution
import com.meta.wearable.dat.camera.photo.types.PhotoState
import dev.nosebridge.core.NBErrors
import dev.nosebridge.core.NBException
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
import java.io.ByteArrayInputStream

/**
 * JS `CameraPhoto`: high-quality stills sent by the glasses as files (`camera.photo`).
 * Experimental (dev and beta only) in DAT 1.1. On Android the capability starts with the camera,
 * so `start()` has nothing to do.
 */
class NBCameraPhoto(appContext: AppContext, private val photo: Photo) : SharedObject(appContext) {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  @Volatile private var pending: CompletableDeferred<PhotoCaptureData>? = null

  val state: String get() = CameraMap.photoState(photo.state.value)

  init {
    scope.launch {
      photo.state.drop(1).collect { emit("onStateChange", mapOf("state" to CameraMap.photoState(it))) }
    }
    scope.launch {
      photo.transferProgressStream.collect {
        emit(
          "onTransferProgress",
          mapOf(
            "bytesReceived" to it.bytesReceived.toDouble(),
            "totalBytes" to it.totalBytes.toDouble(),
            "fraction" to it.fraction,
          ),
        )
      }
    }
    scope.launch {
      photo.errors.collect { error ->
        pending?.let {
          pending = null
          it.completeExceptionally(NBException.from(error))
        }
        emit("onError", NBErrors.event(error))
      }
    }
    scope.launch {
      photo.photoStream.collect { data ->
        pending?.let {
          pending = null
          it.complete(data)
        }
      }
    }
  }

  fun stop() {
    photo.stop()
  }

  suspend fun capture(resolution: PhotoResolution, quality: PhotoQuality): Map<String, Any> {
    if (pending != null) throw NBException("CAPTURE_IN_PROGRESS", "A photo capture is already in progress")
    if (photo.state.value != PhotoState.STARTED) {
      throw NBException("NOT_READY", "The photo capability isn't ready yet: wait for the 'started' state")
    }
    val deferred = CompletableDeferred<PhotoCaptureData>().also { pending = it }
    photo.capturePhoto(resolution, quality)
    val data = try {
      // Full-resolution photos travel over Wi-Fi and can take a while; errors arrive on `errors`.
      withTimeout(60_000) { deferred.await() }
    } catch (e: NBException) {
      throw e
    } catch (e: Exception) {
      pending = null
      throw NBException("TIMEOUT", "No photo arrived from the glasses", e)
    }
    val context = appContext?.reactContext ?: throw NBException("NO_CONTEXT", "React context is not available")
    return withContext(Dispatchers.IO) {
      val bytes = data.imageData
      // The glasses send JPEG or HEIC without saying which: HEIC files carry an `ftyp` box.
      val heic = bytes.size > 12 && String(bytes, 4, 4, Charsets.US_ASCII) == "ftyp"
      val file = MediaFiles.create(context, if (heic) "heic" else "jpg").apply { writeBytes(bytes) }
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
      var width = bounds.outWidth
      var height = bounds.outHeight
      // Report the size people see: EXIF orientations 5–8 rotate the image by 90°.
      val orientation = runCatching {
        ExifInterface(ByteArrayInputStream(bytes)).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1)
      }.getOrDefault(1)
      if (orientation in 5..8) width = height.also { height = width }
      mapOf(
        "uri" to file.toURI().toString(),
        "format" to if (heic) "heic" else "jpeg",
        "width" to width,
        "height" to height,
        "timestamp" to data.timestamp.toDouble(),
      )
    }
  }

  fun release() {
    pending?.completeExceptionally(NBException("NOT_READY", "The photo capability was stopped"))
    pending = null
    scope.cancel()
  }

  override fun sharedObjectDidRelease() {
    release()
    super.sharedObjectDidRelease()
  }
}
