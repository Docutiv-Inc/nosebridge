import ExpoModulesCore

/// Configures the DAT SDK at launch and forwards Meta AI callback URLs to it, so apps don't need
/// any native code.
public final class NosebridgeAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    NosebridgeRuntime.shared.ensureConfigured()
    return true
  }

  public func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    guard NosebridgeRuntime.isWearablesURL(url) else {
      return false
    }
    Task {
      do {
        try await NosebridgeRuntime.shared.handle(url: url)
      } catch {
        NSLog("[Nosebridge] Failed to handle Meta AI callback URL: %@", String(describing: error))
      }
    }
    return true
  }
}
