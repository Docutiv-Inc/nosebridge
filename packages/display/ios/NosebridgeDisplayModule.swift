import ExpoModulesCore
import MWDATCore
import MWDATDisplay
import NosebridgeCore

public final class NosebridgeDisplayModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NosebridgeDisplay")

    OnCreate {
      _ = DisplayMap.registerErrorCodes
    }

    Function("addDisplay") { (session: NBDeviceSession) throws -> NBDisplay in
      let display: Display
      do {
        display = try session.session.addDisplay()
      } catch {
        throw NBException(error)
      }
      // Listen before starting so JS sees every transition. Android starts displays on attach;
      // match that here.
      let ref = NBDisplay(display: display)
      display.start()
      return ref
    }

    Class("Display", NBDisplay.self) {
      Property("state") { (ref: NBDisplay) -> String in
        DisplayMap.state(ref.display.state)
      }
      AsyncFunction("sendContent") { (ref: NBDisplay, root: [String: Any], generation: Int) async throws in
        try await ref.send(root, generation: generation)
      }
      AsyncFunction("clear") { (ref: NBDisplay) async throws in
        try await ref.clear()
      }
      AsyncFunction("playVideo") { (ref: NBDisplay, uri: String) async throws in
        try await ref.playVideo(uri)
      }
      AsyncFunction("stopVideo") { (ref: NBDisplay) async in
        await ref.stopVideo()
      }
      Function("stop") { (ref: NBDisplay) in
        ref.stop()
      }
    }
  }
}
