import ExpoModulesCore
import MWDATCore
import MWDATMotion
import NosebridgeCore

public final class NosebridgeMotionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NosebridgeMotion")

    OnCreate {
      _ = MotionMap.registerErrorCodes
    }

    Function("addMotion") { (session: NBDeviceSession, configuration: MotionConfigurationRecord) throws -> NBMotion in
      let config = try configuration.toSDK()
      let motion: Motion?
      do {
        motion = try session.session.addMotion(configuration: config)
      } catch {
        throw NBException(error)
      }
      guard let motion else {
        throw NBException(code: "SESSION_IDLE", message: "The session must be started before adding motion")
      }
      return NBMotion(motion: motion, session: session)
    }

    Class("Motion", NBMotion.self) {
      Property("state") { (ref: NBMotion) -> String in
        MotionMap.state(ref.motion.state)
      }
      Property("configuration") { (ref: NBMotion) -> [String: Any] in
        ["samplingRate": MotionMap.samplingRate(ref.motion.configuration.samplingRate)]
      }
      Function("start") { (ref: NBMotion) in
        ref.motion.start()
      }
      Function("stop") { (ref: NBMotion) in
        ref.motion.stop()
      }
      Function("remove") { (ref: NBMotion) throws in
        try ref.remove()
      }
    }
  }
}
