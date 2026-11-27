import ExpoModulesCore
import MWDATCore

/// JS shape: `{ type: 'auto', requireDisplay?: boolean } | { type: 'specific', deviceId: string }`.
public struct DeviceSelectorRecord: Record {
  public init() {}

  @Field public var type: String = "auto"
  @Field public var requireDisplay: Bool = false
  @Field public var deviceId: String?

  public func makeSelector(wearables: any WearablesInterface) throws -> any DeviceSelector {
    switch type {
    case "auto":
      // Auto selectors learn about devices from `devicesStream()` over time, so a fresh one can
      // report no device yet. Reuse long-lived instances created at configuration time.
      return NosebridgeRuntime.shared.autoSelector(requireDisplay: requireDisplay, wearables: wearables)
    case "specific":
      guard let deviceId, !deviceId.isEmpty else {
        throw NBException(code: "INVALID_ARGUMENT", message: "A 'specific' selector needs a deviceId")
      }
      return SpecificDeviceSelector(device: deviceId)
    default:
      throw NBException(code: "INVALID_ARGUMENT", message: "Unknown selector type '\(type)'")
    }
  }
}
