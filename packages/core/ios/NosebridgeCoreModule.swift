import ExpoModulesCore
import MWDATCore

public final class NosebridgeCoreModule: Module, @unchecked Sendable {
  private let lock = NSLock()
  private var registrationToken: (any AnyListenerToken)?
  private var devicesToken: (any AnyListenerToken)?
  private var deviceTokens: [String: any AnyListenerToken] = [:]

  public func definition() -> ModuleDefinition {
    Name("NosebridgeCore")

    Events(
      "onRegistrationStateChange",
      "onRegistrationError",
      "onRegistrationRequest",
      "onDevicesChange"
    )

    OnCreate {
      NosebridgeRuntime.shared.ensureConfigured()
      NosebridgeRuntime.shared.attach(module: self)
      self.startObserving()
    }

    OnDestroy {
      NosebridgeRuntime.shared.detach(module: self)
      self.stopObserving()
    }

    // MARK: Setup

    AsyncFunction("initialize") { () -> [String: Any?] in
      let result = NosebridgeRuntime.shared.initializationResult()
      self.startObserving()
      return result
    }

    Function("isInitialized") { () -> Bool in
      NosebridgeRuntime.shared.isConfigured
    }

    // Android only: the iOS SDK doesn't report developer-mode registration.
    Function("isDevMode") { () -> Bool? in
      nil
    }

    Function("reset") {
      self.stopObserving()
      NosebridgeRuntime.shared.reset()
    }

    // MARK: Registration

    Function("getRegistrationState") { () throws -> String in
      NBMap.registrationState(try NosebridgeRuntime.shared.wearables().registrationState)
    }

    AsyncFunction("startRegistration") { () async throws in
      let wearables = try NosebridgeRuntime.shared.wearables()
      do {
        try await wearables.startRegistration()
      } catch {
        throw NBException(error)
      }
    }

    AsyncFunction("startUnregistration") { () async throws in
      let wearables = try NosebridgeRuntime.shared.wearables()
      do {
        try await wearables.startUnregistration()
      } catch {
        throw NBException(error)
      }
    }

    AsyncFunction("continueRegistrationRequest") { (flowId: String) async throws in
      let request = try NosebridgeRuntime.shared.takeRequest(flowId: flowId)
      do {
        try await request.continueRegistration()
      } catch {
        throw NBException(error)
      }
    }

    AsyncFunction("cancelRegistrationRequest") { (flowId: String, returnToMetaAI: Bool) async throws in
      let request = try NosebridgeRuntime.shared.takeRequest(flowId: flowId)
      do {
        try await request.cancelRegistration(returnToMetaAI: returnToMetaAI)
      } catch {
        throw NBException(error)
      }
    }

    AsyncFunction("handleUrl") { (url: URL) async throws -> Bool in
      try await NosebridgeRuntime.shared.handle(url: url)
    }

    // MARK: Permissions

    AsyncFunction("checkPermissionStatus") { (permission: String) async throws -> String in
      let wearables = try NosebridgeRuntime.shared.wearables()
      let value = try NBMap.permission(permission)
      do {
        return NBMap.permissionStatus(try await wearables.checkPermissionStatus(value))
      } catch {
        throw NBException(error)
      }
    }

    AsyncFunction("requestPermission") { (permission: String) async throws -> String in
      let wearables = try NosebridgeRuntime.shared.wearables()
      let value = try NBMap.permission(permission)
      do {
        return NBMap.permissionStatus(try await wearables.requestPermission(value))
      } catch {
        throw NBException(error)
      }
    }

    // MARK: Devices

    Function("getDevices") { () throws -> [[String: Any?]] in
      try self.deviceSnapshots()
    }

    Function("getDevice") { (deviceId: String) throws -> [String: Any?]? in
      let wearables = try NosebridgeRuntime.shared.wearables()
      return wearables.deviceForIdentifier(deviceId).map(NBMap.device)
    }

    Function("getActiveDeviceId") { (selector: DeviceSelectorRecord) throws -> String? in
      let wearables = try NosebridgeRuntime.shared.wearables()
      return try selector.makeSelector(wearables: wearables).activeDevice
    }

    // MARK: Sessions

    Function("createSession") { (selector: DeviceSelectorRecord) throws -> NBDeviceSession in
      let wearables = try NosebridgeRuntime.shared.wearables()
      let deviceSelector = try selector.makeSelector(wearables: wearables)
      do {
        return NBDeviceSession(session: try wearables.createSession(deviceSelector: deviceSelector))
      } catch {
        throw NBException(error)
      }
    }

    Class("DeviceSession", NBDeviceSession.self) {
      Property("deviceId") { (ref: NBDeviceSession) -> String? in
        ref.deviceId
      }
      Property("state") { (ref: NBDeviceSession) -> String in
        NBMap.sessionState(ref.session.state)
      }
      Property("device") { (ref: NBDeviceSession) -> [String: Any?]? in
        ref.session.device.map(NBMap.device)
      }
      Function("start") { (ref: NBDeviceSession) throws in
        try ref.start()
      }
      Function("pause") { (ref: NBDeviceSession) in
        ref.session.pause()
      }
      Function("resume") { (ref: NBDeviceSession) in
        ref.session.resume()
      }
      Function("stop") { (ref: NBDeviceSession) in
        ref.session.stop()
      }
    }

    // MARK: Voice invocations (experimental)

    Function("startVoiceInvocations") { (selector: DeviceSelectorRecord) throws -> NBVoiceInvocations in
      let wearables = try NosebridgeRuntime.shared.wearables()
      return NBVoiceInvocations(selector: try selector.makeSelector(wearables: wearables), wearables: wearables)
    }

    // Android only: iOS apps can't tell a voice launch from any other launch.
    Function("isVoiceInvocationLaunch") { () -> Bool? in
      nil
    }

    Class("VoiceInvocationsStream", NBVoiceInvocations.self) {
      Property("state") { (ref: NBVoiceInvocations) -> String in
        ref.state
      }
      AsyncFunction("respond") { (ref: NBVoiceInvocations, id: String, success: Bool, output: String?) async throws -> Bool in
        try await ref.respond(id: id, success: success, output: output)
      }
      Function("stop") { (ref: NBVoiceInvocations) in
        ref.stop()
      }
    }

    // MARK: Meta AI navigation

    AsyncFunction("openFirmwareUpdate") { () async throws in
      let wearables = try NosebridgeRuntime.shared.wearables()
      do {
        try await wearables.openFirmwareUpdate()
      } catch {
        throw NBException(error)
      }
    }

    AsyncFunction("openDATGlassesAppUpdate") { () async throws in
      let wearables = try NosebridgeRuntime.shared.wearables()
      do {
        try await wearables.openDATGlassesAppUpdate()
      } catch {
        throw NBException(error)
      }
    }
  }

  // MARK: - Events

  func emitRegistrationRequest(_ request: RegistrationRequest) {
    sendEvent("onRegistrationRequest", [
      "flowId": request.flowID,
      "protocolVersion": request.protocolVersion,
    ])
  }

  private func startObserving() {
    guard let wearables = try? NosebridgeRuntime.shared.wearables() else {
      return
    }
    // The SDK calls new listeners synchronously with the current value, so never register one
    // while holding `lock` (the callbacks take it too).
    lock.lock()
    let needsRegistration = registrationToken == nil
    let needsDevices = devicesToken == nil
    lock.unlock()

    if needsRegistration {
      let token = wearables.addRegistrationStateListener { [weak self] state in
        self?.sendEvent("onRegistrationStateChange", ["state": NBMap.registrationState(state)])
      }
      store(token, in: \.registrationToken)
    }
    if needsDevices {
      let token = wearables.addDevicesListener { [weak self] ids in
        self?.devicesChanged(ids: ids)
      }
      store(token, in: \.devicesToken)
    }
  }

  /// Keeps the first token for a slot; a token that lost a race is cancelled.
  private func store(_ token: any AnyListenerToken, in slot: ReferenceWritableKeyPath<NosebridgeCoreModule, (any AnyListenerToken)?>) {
    lock.lock()
    let existing = self[keyPath: slot]
    if existing == nil {
      self[keyPath: slot] = token
    }
    lock.unlock()
    if existing != nil {
      Task { await token.cancel() }
    }
  }

  private func stopObserving() {
    lock.lock()
    let tokens = [registrationToken, devicesToken].compactMap { $0 } + Array(deviceTokens.values)
    registrationToken = nil
    devicesToken = nil
    deviceTokens.removeAll()
    lock.unlock()
    Task {
      for token in tokens {
        await token.cancel()
      }
    }
  }

  /// Keeps one state listener per linked device so battery, wear and link changes reach JS too.
  private func devicesChanged(ids: [DeviceIdentifier]) {
    guard let wearables = try? NosebridgeRuntime.shared.wearables() else {
      return
    }
    lock.lock()
    var removed = Array(deviceTokens.filter { !ids.contains($0.key) }.values)
    deviceTokens = deviceTokens.filter { ids.contains($0.key) }
    let added = ids.filter { deviceTokens[$0] == nil }
    lock.unlock()

    // Registered outside `lock`: the SDK delivers the current device state synchronously.
    for id in added {
      guard let device = wearables.deviceForIdentifier(id) else { continue }
      let token = device.addDeviceStateListener { [weak self] _ in
        self?.emitDevices()
      }
      lock.lock()
      if deviceTokens[id] == nil {
        deviceTokens[id] = token
      } else {
        removed.append(token)
      }
      lock.unlock()
    }
    Task {
      for token in removed {
        await token.cancel()
      }
    }
    emitDevices()
  }

  private func emitDevices() {
    guard let devices = try? deviceSnapshots() else {
      return
    }
    sendEvent("onDevicesChange", ["devices": devices])
  }

  private func deviceSnapshots() throws -> [[String: Any?]] {
    let wearables = try NosebridgeRuntime.shared.wearables()
    return wearables.devices.compactMap { wearables.deviceForIdentifier($0) }.map(NBMap.device)
  }
}
