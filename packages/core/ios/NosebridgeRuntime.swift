import ExpoModulesCore
import MWDATCore

/// Process-wide state shared by the app delegate subscriber (which runs before React Native starts)
/// and the JS module.
public final class NosebridgeRuntime: @unchecked Sendable {
  public static let shared = NosebridgeRuntime()

  private let lock = NSLock()
  private var configured = false
  private var configurationError: (any Error)?
  private var pendingRequests: [String: RegistrationRequest] = [:]
  /// Requests that arrived before JS subscribed (for example on a cold start from Meta AI).
  private var undeliveredRequests: [RegistrationRequest] = []
  private weak var module: NosebridgeCoreModule?

  private init() {}

  // MARK: - Configuration

  /// Configures the DAT SDK once. Called at app launch and again (as a no-op) from JS.
  public func ensureConfigured() {
    lock.lock()
    defer { lock.unlock() }
    guard !configured else { return }
    do {
      try Wearables.configure()
      configured = true
      configurationError = nil
    } catch WearablesError.alreadyConfigured {
      configured = true
    } catch {
      configurationError = error
    }
    if configured {
      for requireDisplay in [false, true] where autoSelectors[requireDisplay] == nil {
        autoSelectors[requireDisplay] = Self.makeAutoSelector(requireDisplay: requireDisplay, wearables: Wearables.shared)
      }
    }
  }

  private var autoSelectors: [Bool: AutoDeviceSelector] = [:]

  private static func makeAutoSelector(requireDisplay: Bool, wearables: any WearablesInterface) -> AutoDeviceSelector {
    if requireDisplay {
      return AutoDeviceSelector(wearables: wearables, filter: { $0.supportsDisplay() })
    }
    return AutoDeviceSelector(wearables: wearables)
  }

  func autoSelector(requireDisplay: Bool, wearables: any WearablesInterface) -> AutoDeviceSelector {
    lock.lock()
    defer { lock.unlock() }
    if let selector = autoSelectors[requireDisplay] {
      return selector
    }
    let selector = Self.makeAutoSelector(requireDisplay: requireDisplay, wearables: wearables)
    autoSelectors[requireDisplay] = selector
    return selector
  }

  /// Tears the SDK down (sessions stop, listeners are dropped). `initialize()` configures it again.
  func reset() {
    lock.lock()
    defer { lock.unlock() }
    ObjC_Wearables.reset()
    configured = false
    configurationError = nil
    autoSelectors.removeAll()
    pendingRequests.removeAll()
    undeliveredRequests.removeAll()
  }

  public var isConfigured: Bool {
    lock.lock()
    defer { lock.unlock() }
    return configured
  }

  /// `Wearables.shared`, or a `NOT_INITIALIZED` error when configuration failed.
  public func wearables() throws -> any WearablesInterface {
    lock.lock()
    let ready = configured
    let error = configurationError
    lock.unlock()
    guard ready else {
      if let error {
        throw NBException(code: "NOT_INITIALIZED", message: "Wearables SDK is not configured: \(NBError.message(for: error))")
      }
      throw NBException(code: "NOT_INITIALIZED", message: "Wearables SDK is not configured")
    }
    return Wearables.shared
  }

  func initializationResult() -> [String: Any?] {
    ensureConfigured()
    lock.lock()
    defer { lock.unlock() }
    return [
      "initialized": configured,
      "errorCode": configurationError.map { NBError.code(for: $0) },
      "errorMessage": configurationError.map { NBError.message(for: $0) },
    ]
  }

  // MARK: - URL handling

  /// Meta AI callbacks carry a `metaWearablesAction` query item; other deep links are left alone.
  public static func isWearablesURL(_ url: URL) -> Bool {
    guard let components = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
      return false
    }
    return components.queryItems?.contains(where: { $0.name == "metaWearablesAction" }) == true
  }

  @discardableResult
  public func handle(url: URL) async throws -> Bool {
    let wearables = try wearables()
    do {
      return try await wearables.handleUrl(url) { [weak self] request in
        self?.receive(request: request)
      }
    } catch {
      throw NBException(error)
    }
  }

  // MARK: - Meta AI-initiated registration

  private func receive(request: RegistrationRequest) {
    lock.lock()
    pendingRequests[request.flowID] = request
    let module = self.module
    if module == nil {
      undeliveredRequests.append(request)
    }
    lock.unlock()
    module?.emitRegistrationRequest(request)
  }

  func attach(module: NosebridgeCoreModule) {
    lock.lock()
    self.module = module
    let queued = undeliveredRequests
    undeliveredRequests.removeAll()
    lock.unlock()
    queued.forEach { module.emitRegistrationRequest($0) }
  }

  func detach(module: NosebridgeCoreModule) {
    lock.lock()
    if self.module === module {
      self.module = nil
    }
    lock.unlock()
  }

  func takeRequest(flowId: String) throws -> RegistrationRequest {
    lock.lock()
    defer { lock.unlock() }
    guard let request = pendingRequests.removeValue(forKey: flowId) else {
      throw NBException(code: "INVALID_REQUEST", message: "No pending registration request with flow id '\(flowId)'")
    }
    return request
  }
}
