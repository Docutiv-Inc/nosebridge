package dev.nosebridge.display

import com.meta.wearable.dat.display.addDisplay
import com.meta.wearable.dat.display.types.DisplayConfiguration
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NosebridgeDisplayModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NosebridgeDisplay")

    // Android starts the display as soon as it is attached.
    Function("addDisplay") { session: NBDeviceSession ->
      val display = session.session.addDisplay(DisplayConfiguration()).unwrap()
      NBDisplay(appContext, display, session)
    }

    Class("Display", NBDisplay::class) {
      Property("state") { ref: NBDisplay -> DisplayMap.state(ref.display.state.value) }
      AsyncFunction("sendContent") Coroutine { ref: NBDisplay, root: Map<String, Any?>, generation: Int ->
        ref.send(root, generation)
      }
      AsyncFunction("clear") Coroutine { ref: NBDisplay -> ref.clear() }
      AsyncFunction("playVideo") Coroutine { ref: NBDisplay, uri: String -> ref.playVideo(uri) }
      AsyncFunction("stopVideo") { ref: NBDisplay -> ref.stopVideo() }
      Function("stop") { ref: NBDisplay -> ref.stop() }
    }
  }
}
