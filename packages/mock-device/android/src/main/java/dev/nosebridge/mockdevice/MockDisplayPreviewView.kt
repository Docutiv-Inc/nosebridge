package dev.nosebridge.mockdevice

import android.content.Context
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * Shows what simulated Meta Ray-Ban Display glasses are displaying (600×600, transparent).
 * Taps in the preview reach the content's handlers like taps on real glasses.
 */
class MockDisplayPreviewView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var preview: View? = null

  var glasses: NBMockGlasses? = null
    set(value) {
      if (value === field) return
      field = value
      attach()
    }

  private fun attach() {
    preview?.let { removeView(it) }
    preview = null
    val glasses = glasses ?: return
    // The SDK's preview can't be reattached once removed, so make a new one for each pair.
    val view = glasses.glasses.services.display.createPreviewView(context)
    addView(view, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    preview = view
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    // React Native lays out children itself; size the SDK view to this view's bounds.
    val width = right - left
    val height = bottom - top
    preview?.measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY),
    )
    preview?.layout(0, 0, width, height)
  }
}
