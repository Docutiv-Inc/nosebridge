package dev.nosebridge.inputs

import com.meta.wearable.dat.inputs.addInputs
import dev.nosebridge.core.NBDeviceSession
import dev.nosebridge.core.unwrap
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NosebridgeInputsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NosebridgeInputs")

    Function("addInputs") { session: NBDeviceSession, configuration: InputsConfigurationRecord ->
      val inputs = session.session.addInputs(configuration.toSDK()).unwrap()
      NBInputs(appContext, inputs, session)
    }

    Class("Inputs", NBInputs::class) {
      Property("state") { ref: NBInputs -> InputsMap.state(ref.inputs.state.value) }
      Property("configuration") { ref: NBInputs -> ref.configuration }
      Function("remove") { ref: NBInputs -> ref.remove() }
    }
  }
}
