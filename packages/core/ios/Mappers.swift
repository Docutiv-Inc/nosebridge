import MWDATCore

/// Converts DAT SDK values to the string unions used by the JS API (see `src/types.ts`).
/// Public so other `@nosebridge/*` pods produce identical values.
public enum NBMap {
  public static func registrationState(_ state: RegistrationState) -> String {
    switch state {
    case .unavailable: return "unavailable"
    case .available: return "available"
    case .registering: return "registering"
    case .registered: return "registered"
    @unknown default: return "unavailable"
    }
  }

  public static func permission(_ value: String) throws -> Permission {
    switch value {
    case "camera": return .camera
    case "microphone": return .microphone
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown permission '\(value)'")
    }
  }

  public static func permissionStatus(_ status: PermissionStatus) -> String {
    switch status {
    case .granted: return "granted"
    case .denied: return "denied"
    @unknown default: return "denied"
    }
  }

  public static func deviceType(_ type: DeviceType) -> String {
    switch type {
    case .unknown: return "unknown"
    case .rayBanMeta: return "rayBanMeta"
    case .oakleyMetaHSTN: return "oakleyMetaHSTN"
    case .oakleyMetaVanguard: return "oakleyMetaVanguard"
    case .metaRayBanDisplay: return "metaRayBanDisplay"
    case .rayBanMetaOptics: return "rayBanMetaOptics"
    case .metaGlasses: return "metaGlasses"
    @unknown default: return "unknown"
    }
  }

  public static func linkState(_ state: LinkState) -> String {
    switch state {
    case .disconnected: return "disconnected"
    case .connecting: return "connecting"
    case .connected: return "connected"
    }
  }

  public static func compatibility(_ value: Compatibility) -> String {
    switch value {
    case .undefined: return "undefined"
    case .compatible: return "compatible"
    case .deviceUpdateRequired: return "deviceUpdateRequired"
    case .sdkUpdateRequired: return "sdkUpdateRequired"
    @unknown default: return "undefined"
    }
  }

  public static func chargingState(_ state: ChargingState) -> String {
    switch state {
    case .unknown: return "unknown"
    case .charging: return "charging"
    case .notCharging: return "notCharging"
    }
  }

  public static func donState(_ state: DonState) -> String {
    switch state {
    case .unknown: return "unknown"
    case .doffed: return "doffed"
    case .donned: return "donned"
    }
  }

  public static func hingeState(_ state: HingeState) -> String {
    switch state {
    case .unknown: return "unknown"
    case .closed: return "closed"
    case .open: return "open"
    }
  }

  public static func thermalLevel(_ level: ThermalLevel) -> String {
    switch level {
    case .unknown: return "unknown"
    case .none: return "none"
    case .light: return "light"
    case .moderate: return "moderate"
    case .severe: return "severe"
    case .critical: return "critical"
    case .emergency: return "emergency"
    case .shutdown: return "shutdown"
    }
  }

  public static func sessionState(_ state: DeviceSessionState) -> String {
    switch state {
    case .idle: return "idle"
    case .starting: return "starting"
    case .started: return "started"
    case .paused: return "paused"
    case .stopping: return "stopping"
    case .stopped: return "stopped"
    }
  }

  public static func device(_ device: Device) -> [String: Any?] {
    return [
      "id": device.identifier,
      "name": device.nameOrId(),
      "type": deviceType(device.deviceType()),
      "linkState": linkState(device.linkState),
      "compatibility": compatibility(device.compatibility()),
      "supportsDisplay": device.supportsDisplay(),
      "batteryLevel": device.batteryLevel,
      "chargingState": chargingState(device.chargingState),
      "donState": donState(device.donState),
      "hingeState": hingeState(device.hingeState),
      "thermalLevel": thermalLevel(device.thermalLevel),
      "firmwareVersion": nil,
    ]
  }
}
