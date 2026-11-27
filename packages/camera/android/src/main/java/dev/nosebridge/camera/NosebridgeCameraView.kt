package dev.nosebridge.camera

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.SurfaceTexture
import android.view.Surface
import android.view.TextureView
import com.meta.wearable.dat.camera.types.VideoFrame
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/** Live preview: raw frames are converted and drawn, `hevc` frames go through MediaCodec. */
class NosebridgeCameraView(context: Context, appContext: AppContext) :
  ExpoView(context, appContext), NBFrameConsumer, TextureView.SurfaceTextureListener {
  private val textureView = TextureView(context).also {
    it.surfaceTextureListener = this
    addView(it, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }
  private val lock = Any()
  private var surface: Surface? = null
  private var decoder: HevcSurfaceDecoder? = null
  private var pixels = IntArray(0)
  private var bitmap: Bitmap? = null
  private var frameWidth = 0
  private var frameHeight = 0

  var resizeMode: String = "contain"
    set(value) {
      field = value
      post { updateTransform() }
    }

  var stream: NBCameraStream? = null
    set(value) {
      if (field === value) return
      field?.removeFrameConsumer(this)
      field = value
      synchronized(lock) {
        decoder?.release()
        decoder = null
      }
      value?.addFrameConsumer(this)
    }

  init {
    setBackgroundColor(Color.BLACK)
  }

  override fun onFrame(frame: VideoFrame) {
    synchronized(lock) {
      val target = surface ?: return
      if (frame.width != frameWidth || frame.height != frameHeight) {
        frameWidth = frame.width
        frameHeight = frame.height
        post { updateTransform() }
      }
      if (frame.isCompressed) {
        (decoder ?: HevcSurfaceDecoder(target).also { decoder = it }).decode(frame)
      } else {
        drawRaw(frame, target)
      }
    }
  }

  private fun drawRaw(frame: VideoFrame, target: Surface) {
    val size = frame.width * frame.height
    if (pixels.size != size) {
      pixels = IntArray(size)
      bitmap = Bitmap.createBitmap(frame.width, frame.height, Bitmap.Config.ARGB_8888)
    }
    val bytes = ByteArray(frame.buffer.remaining()).also { frame.buffer.duplicate().get(it) }
    I420.toArgb(bytes, frame.width, frame.height, pixels)
    val bmp = bitmap ?: return
    bmp.setPixels(pixels, 0, frame.width, 0, 0, frame.width, frame.height)
    val canvas = runCatching { target.lockCanvas(null) }.getOrNull() ?: return
    try {
      canvas.drawColor(Color.BLACK)
      canvas.drawBitmap(bmp, 0f, 0f, null)
    } finally {
      target.unlockCanvasAndPost(canvas)
    }
  }

  /** Scales the frame inside the view according to `resizeMode`. */
  private fun updateTransform() {
    if (frameWidth == 0 || width == 0 || height == 0) return
    textureView.surfaceTexture?.setDefaultBufferSize(frameWidth, frameHeight)
    val viewW = width.toFloat()
    val viewH = height.toFloat()
    val scaleX: Float
    val scaleY: Float
    when (resizeMode) {
      "stretch" -> {
        scaleX = 1f
        scaleY = 1f
      }
      else -> {
        val fit = if (resizeMode == "cover") {
          maxOf(viewW / frameWidth, viewH / frameHeight)
        } else {
          minOf(viewW / frameWidth, viewH / frameHeight)
        }
        scaleX = frameWidth * fit / viewW
        scaleY = frameHeight * fit / viewH
      }
    }
    textureView.setTransform(Matrix().apply { setScale(scaleX, scaleY, viewW / 2, viewH / 2) })
  }

  override fun onSurfaceTextureAvailable(texture: SurfaceTexture, width: Int, height: Int) {
    synchronized(lock) { surface = Surface(texture) }
    updateTransform()
  }

  override fun onSurfaceTextureSizeChanged(texture: SurfaceTexture, width: Int, height: Int) {
    updateTransform()
  }

  override fun onSurfaceTextureDestroyed(texture: SurfaceTexture): Boolean {
    synchronized(lock) {
      decoder?.release()
      decoder = null
      surface?.release()
      surface = null
    }
    return true
  }

  override fun onSurfaceTextureUpdated(texture: SurfaceTexture) = Unit

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    stream = null
  }
}
