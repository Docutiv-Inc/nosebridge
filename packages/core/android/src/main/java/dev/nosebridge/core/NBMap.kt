package dev.nosebridge.core

import com.meta.wearable.dat.core.session.DeviceSessionState
import com.meta.wearable.dat.core.types.ChargingState
import com.meta.wearable.dat.core.types.Device
import com.meta.wearable.dat.core.types.DeviceCompatibility
import com.meta.wearable.dat.core.types.DeviceType
import com.meta.wearable.dat.core.types.DonState
import com.meta.wearable.dat.core.types.HingeState
import com.meta.wearable.dat.core.types.LinkState
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionStatus
import com.meta.wearable.dat.core.types.RegistrationState
import com.meta.wearable.dat.core.types.ThermalLevel

/** Converts DAT SDK values to the string unions used by the JS API (see `src/types.ts`). */
object NBMap {
  fun registrationState(state: RegistrationState): String = when (state) {
    RegistrationState.UNAVAILABLE -> "unavailable"
    RegistrationState.AVAILABLE -> "available"
    RegistrationState.REGISTERING -> "registering"
    RegistrationState.REGISTERED -> "registered"
    RegistrationState.UNREGISTERING -> "unregistering"
  }

  fun permission(value: String): Permission = when (value) {
    "camera" -> Permission.CAMERA
    "microphone" -> Permission.MICROPHONE
    else -> throw NBException("INVALID_ARGUMENT", "Unknown permission '$value'")
  }

  fun permissionStatus(status: PermissionStatus): String = when (status) {
    PermissionStatus.Granted -> "granted"
    PermissionStatus.Denied -> "denied"
  }

  fun deviceType(type: DeviceType): String = when (type) {
    DeviceType.UNKNOWN -> "unknown"
    DeviceType.RAYBAN_META -> "rayBanMeta"
    DeviceType.OAKLEY_META_HSTN -> "oakleyMetaHSTN"
    DeviceType.OAKLEY_META_VANGUARD -> "oakleyMetaVanguard"
    DeviceType.META_RAYBAN_DISPLAY -> "metaRayBanDisplay"
    DeviceType.RAYBAN_META_OPTICS -> "rayBanMetaOptics"
    DeviceType.META_GLASSES -> "metaGlasses"
  }

  fun linkState(state: LinkState): String = when (state) {
    LinkState.DISCONNECTED -> "disconnected"
    LinkState.CONNECTING -> "connecting"
    LinkState.CONNECTED -> "connected"
  }

  fun compatibility(value: DeviceCompatibility): String = when (value) {
    DeviceCompatibility.UNDEFINED -> "undefined"
    DeviceCompatibility.COMPATIBLE -> "compatible"
    DeviceCompatibility.DEVICE_UPDATE_REQUIRED -> "deviceUpdateRequired"
    DeviceCompatibility.SDK_UPDATE_REQUIRED -> "sdkUpdateRequired"
  }

  fun chargingState(state: ChargingState): String = when (state) {
    ChargingState.UNKNOWN -> "unknown"
    ChargingState.CHARGING -> "charging"
    ChargingState.NOT_CHARGING -> "notCharging"
  }

  fun donState(state: DonState): String = when (state) {
    DonState.UNKNOWN -> "unknown"
    DonState.DOFFED -> "doffed"
    DonState.DONNED -> "donned"
  }

  fun hingeState(state: HingeState): String = when (state) {
    HingeState.UNKNOWN -> "unknown"
    HingeState.CLOSED -> "closed"
    HingeState.OPEN -> "open"
  }

  fun thermalLevel(level: ThermalLevel): String = when (level) {
    ThermalLevel.UNKNOWN -> "unknown"
    ThermalLevel.NONE -> "none"
    ThermalLevel.LIGHT -> "light"
    ThermalLevel.MODERATE -> "moderate"
    ThermalLevel.SEVERE -> "severe"
    ThermalLevel.CRITICAL -> "critical"
    ThermalLevel.EMERGENCY -> "emergency"
    ThermalLevel.SHUTDOWN -> "shutdown"
  }

  fun sessionState(state: DeviceSessionState): String = when (state) {
    DeviceSessionState.IDLE -> "idle"
    DeviceSessionState.STARTING -> "starting"
    DeviceSessionState.STARTED -> "started"
    DeviceSessionState.PAUSED -> "paused"
    DeviceSessionState.STOPPING -> "stopping"
    DeviceSessionState.STOPPED -> "stopped"
  }

  fun device(id: String, device: Device): Map<String, Any?> = mapOf(
    "id" to id,
    "name" to device.name.ifEmpty { id },
    "type" to deviceType(device.deviceType),
    "linkState" to linkState(device.linkState),
    "compatibility" to compatibility(device.compatibility),
    "supportsDisplay" to device.isDisplayCapable(),
    "batteryLevel" to device.batteryLevel,
    "chargingState" to chargingState(device.chargingState),
    "donState" to donState(device.donState),
    "hingeState" to hingeState(device.hingeState),
    "thermalLevel" to thermalLevel(device.thermalLevel),
    "firmwareVersion" to device.firmwareInfo,
  )
}
