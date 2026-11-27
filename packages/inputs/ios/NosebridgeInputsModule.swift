import ExpoModulesCore
import MWDATCore
import MWDATInputs
import NosebridgeCore

public final class NosebridgeInputsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NosebridgeInputs")

    OnCreate {
      _ = InputsMap.registerErrorCodes
    }

    Function("addInputs") { (session: NBDeviceSession, configuration: InputsConfigurationRecord) throws -> NBInputs in
      let config = try configuration.toSDK()
      let inputs: Inputs?
      do {
        inputs = try session.session.addInputs(configuration: config)
      } catch {
        throw NBException(error)
      }
      guard let inputs else {
        throw NBException(code: "SESSION_IDLE", message: "The session must be started before adding inputs")
      }
      return NBInputs(inputs: inputs, session: session)
    }

    Class("Inputs", NBInputs.self) {
      Property("state") { (ref: NBInputs) -> String in
        InputsMap.state(ref.inputs.state)
      }
      Property("configuration") { (ref: NBInputs) -> [String: Any] in
        ref.configuration
      }
      Function("remove") { (ref: NBInputs) throws in
        try ref.remove()
      }
    }
  }
}
