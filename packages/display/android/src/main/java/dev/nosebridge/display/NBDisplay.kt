package dev.nosebridge.display

import com.meta.wearable.dat.core.types.DatResult
import com.meta.wearable.dat.display.Display
import com.meta.wearable.dat.display.types.DisplayError
import com.meta.wearable.dat.display.types.DisplayState
import com.meta.wearable.dat.display.types.VideoCodec
import com.meta.wearable.dat.display.types.VideoPlayerError
import com.meta.wearable.dat.display.types.VideoPlayerState
import com.meta.wearable.dat.display.types.VideoSource
import com.meta.wearable.dat.display.views.VideoPlayer
import com.meta.wearable.dat.display.removeDisplay
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.NBException
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.sharedobjects.SharedObject
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.launch

/** JS `Display`. */
class NBDisplay(
  appContext: AppContext,
  val display: Display,
  private val session: NBDeviceSession,
) : SharedObject(appContext) {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private var removed = false
  private var player: VideoPlayer? = null
  private var playerJob: Job? = null

  init {
    // `state` is a StateFlow: JS reads the current value from the `state` property.
    scope.launch {
      display.state.drop(1).collect { emit("onStateChange", mapOf("state" to DisplayMap.state(it))) }
    }
  }

  suspend fun send(root: Map<String, Any?>, generation: Int) {
    val context = appContext?.reactContext ?: throw Exceptions.ReactContextLost()
    val content = DisplayContent.prepare(context, root) { pressId ->
      emit("onPress", mapOf("id" to pressId, "generation" to generation))
    }
    // New content replaces a playing video.
    closeVideo()
    display.sendContent { content.render(this) }.orThrow()
  }

  suspend fun clear() {
    closeVideo()
    display.clearDisplay().orThrow()
  }

  suspend fun playVideo(uri: String) {
    if (!uri.startsWith("https://")) {
      throw NBException("INVALID_VIDEO_URL", "Videos must be https URLs (got $uri)")
    }
    closeVideo()
    val newPlayer = VideoPlayer(source = VideoSource.Url(uri), codec = VideoCodec.MP4)
    display.sendContent { video(player = newPlayer) }.orThrow()
    player = newPlayer
    playerJob = scope.launch {
      launch {
        newPlayer.state.drop(1).collect { state ->
          DisplayMap.videoEvent(state)?.let { emit("onVideoEvent", mapOf("type" to it)) }
        }
      }
      launch {
        newPlayer.error.filterNotNull().collect { error ->
          emit(
            "onVideoEvent",
            mapOf("type" to "error", "code" to DisplayMap.videoErrorCode(error), "message" to error.description),
          )
        }
      }
    }
    newPlayer.play()
  }

  fun stopVideo() {
    if (closeVideo()) emit("onVideoEvent", mapOf("type" to "stopped"))
  }

  /** Returns whether a video was playing. */
  private fun closeVideo(): Boolean {
    val current = player ?: return false
    playerJob?.cancel()
    playerJob = null
    player = null
    current.close()
    return true
  }

  /** Stops the display and detaches it, so `addDisplay` works again on the same session (as on iOS). */
  fun stop() {
    closeVideo()
    display.stop()
    // Once only: a later display on the same session must not be removed by this object.
    if (!removed) {
      removed = true
      session.session.removeDisplay()
    }
  }

  override fun sharedObjectDidRelease() {
    stop()
    scope.cancel()
    super.sharedObjectDidRelease()
  }
}

private fun <T> DatResult<T, DisplayError>.orThrow(): T =
  fold(
    onSuccess = { it },
    onFailure = { error, cause -> throw NBException(DisplayMap.errorCode(error), error.description, cause) },
  )

object DisplayMap {
  fun state(state: DisplayState) = when (state) {
    DisplayState.STARTING -> "starting"
    DisplayState.STARTED -> "started"
    DisplayState.STOPPING -> "stopping"
    DisplayState.STOPPED -> "stopped"
    DisplayState.CLOSED -> "closed"
  }

  fun errorCode(error: DisplayError) = when (error.name) {
    "INVALID_SESSION_STATE" -> "DISPLAY_NOT_STARTED"
    "UNEXPECTED_ERROR" -> "INTERNAL_ERROR"
    else -> error.name
  }

  fun videoEvent(state: VideoPlayerState) = when (state) {
    VideoPlayerState.PLAYING -> "started"
    VideoPlayerState.PAUSE -> "paused"
    VideoPlayerState.ENDED -> "ended"
    VideoPlayerState.IDLE, VideoPlayerState.STARTING -> null
  }

  fun videoErrorCode(error: VideoPlayerError) = when (error.name) {
    "INVALID_URL" -> "INVALID_VIDEO_URL"
    "ALREADY_PLAYING" -> "VIDEO_ALREADY_PLAYING"
    "PLAYBACK_FAILED" -> "VIDEO_PLAYBACK_FAILED"
    "STREAM_REJECTED" -> "VIDEO_STREAM_REJECTED"
    "INVALID_DIMENSIONS" -> "VIDEO_INVALID_DIMENSIONS"
    "NOT_BOUND" -> "VIDEO_NOT_BOUND"
    "UNEXPECTED_ERROR" -> "INTERNAL_ERROR"
    else -> error.name
  }
}
