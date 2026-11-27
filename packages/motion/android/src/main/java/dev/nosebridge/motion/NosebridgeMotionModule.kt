package dev.nosebridge.motion

import com.meta.wearable.dat.motion.addMotion
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NosebridgeMotionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NosebridgeMotion")

    // Added stopped: call `start()` to receive samples.
    Function("addMotion") { session: NBDeviceSession, configuration: MotionConfigurationRecord ->
      val motion = session.session.addMotion(configuration.toSDK()).unwrap()
      NBMotion(appContext, motion, session)
    }

    Class("Motion", NBMotion::class) {
      Property("state") { ref: NBMotion -> MotionMap.state(ref.motion.state.value) }
      Property("configuration") { ref: NBMotion ->
        mapOf("samplingRate" to MotionMap.samplingRate(ref.motion.configuration.samplingRate))
      }
      Function("start") { ref: NBMotion -> ref.motion.start() }
      Function("stop") { ref: NBMotion -> ref.motion.stop() }
      Function("remove") { ref: NBMotion -> ref.remove() }
    }
  }
}
