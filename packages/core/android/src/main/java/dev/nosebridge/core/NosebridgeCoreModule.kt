package dev.nosebridge.core

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.types.DatResult
import com.meta.wearable.dat.core.types.DeviceIdentifier
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionError
import com.meta.wearable.dat.core.types.PermissionStatus
import com.meta.wearable.dat.core.voiceinvocations.isVoiceInvocationsIntent
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume

/** JS shape: `{ type: 'auto', requireDisplay?: boolean } | { type: 'specific', deviceId: string }`. */
class DeviceSelectorRecord : Record {
  @Field val type: String = "auto"
  @Field val requireDisplay: Boolean = false
  @Field val deviceId: String? = null

  fun toSelector() = NosebridgeRuntime.selector(type, requireDisplay, deviceId)
}

/** Adapts the SDK's androidx contract to Expo's activity result API. */
private class RequestPermissionContract :
  AppContextActivityResultContract<Permission, DatResult<PermissionStatus, PermissionError>> {
  private val contract = Wearables.RequestPermissionContract()

  override fun createIntent(context: Context, input: Permission): Intent = contract.createIntent(context, input)

  override fun parseResult(input: Permission, resultCode: Int, intent: Intent?) =
    contract.parseResult(resultCode, intent)

  fun synchronousResult(context: Context, input: Permission) = contract.getSynchronousResult(context, input)?.value
}

class NosebridgeCoreModule : Module() {
  private var scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private var observing = false
  private val deviceJobs = mutableMapOf<String, Job>()
  private val permissionContract = RequestPermissionContract()
  private var permissionLauncher:
    AppContextActivityResultLauncher<Permission, DatResult<PermissionStatus, PermissionError>>? = null

  private val context: Context
    get() = appContext.reactContext ?: throw NBException("NO_CONTEXT", "React context is not available")

  private val activity: Activity
    get() = appContext.currentActivity
      ?: throw NBException("NO_ACTIVITY", "This call needs the app to be in the foreground")

  override fun definition() = ModuleDefinition {
    Name("NosebridgeCore")

    Events("onRegistrationStateChange", "onRegistrationError", "onRegistrationRequest", "onDevicesChange")

    OnCreate {
      if (hasBluetoothPermission()) {
        NosebridgeRuntime.initialize(context)
      }
      NosebridgeRuntime.setRequestListener { request ->
        sendEvent("onRegistrationRequest", mapOf("flowId" to request.flowId, "protocolVersion" to request.protocolVersion))
      }
      startObserving()
    }

    OnDestroy {
      NosebridgeRuntime.setRequestListener(null)
      scope.cancel()
    }

    RegisterActivityContracts {
      permissionLauncher = registerForActivityResult(permissionContract) { _, _ -> }
    }

    OnActivityEntersForeground {
      NosebridgeRuntime.handleIntent(appContext.currentActivity?.intent)
    }

    OnNewIntent { intent ->
      NosebridgeRuntime.handleIntent(intent)
    }

    // MARK: Setup

    AsyncFunction("initialize") Coroutine { ->
      if (!hasBluetoothPermission() && !requestBluetoothPermission()) {
        return@Coroutine mapOf(
          "initialized" to false,
          "errorCode" to "BLUETOOTH_PERMISSION_DENIED",
          "errorMessage" to "The Bluetooth permission is needed to connect to Meta AI glasses",
        )
      }
      NosebridgeRuntime.initialize(context)
      startObserving()
      NosebridgeRuntime.handleIntent(appContext.currentActivity?.intent)
      val error = NosebridgeRuntime.lastError
      mapOf(
        "initialized" to NosebridgeRuntime.isInitialized,
        "errorCode" to if (NosebridgeRuntime.isInitialized) null else error?.code,
        "errorMessage" to if (NosebridgeRuntime.isInitialized) null else error?.message,
      )
    }

    Function("isInitialized") { NosebridgeRuntime.isInitialized }

    Function("isDevMode") {
      NosebridgeRuntime.requireInitialized()
      Wearables.isDevMode
    }

    Function("reset") {
      stopObserving()
      NosebridgeRuntime.reset()
    }

    // MARK: Registration

    Function("getRegistrationState") {
      NosebridgeRuntime.requireInitialized()
      NBMap.registrationState(Wearables.registrationState.value)
    }

    AsyncFunction("startRegistration") Coroutine { ->
      NosebridgeRuntime.requireInitialized()
      Wearables.startRegistration(activity)
    }

    AsyncFunction("startUnregistration") Coroutine { ->
      NosebridgeRuntime.requireInitialized()
      Wearables.startUnregistration(activity)
    }

    AsyncFunction("continueRegistrationRequest") Coroutine { flowId: String ->
      NosebridgeRuntime.takeRequest(flowId).continueRegistration(activity).unwrap()
    }

    AsyncFunction("cancelRegistrationRequest") Coroutine { flowId: String, _: Boolean ->
      // Android always stays in the app; `returnToMetaAI` is iOS only.
      NosebridgeRuntime.takeRequest(flowId).cancelRegistration().unwrap()
    }

    AsyncFunction("handleUrl") Coroutine { url: String ->
      NosebridgeRuntime.requireInitialized()
      val intent = Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url))
      var handled = false
      Wearables.handleIntent(intent) { request ->
        handled = true
        sendEvent("onRegistrationRequest", mapOf("flowId" to request.flowId, "protocolVersion" to request.protocolVersion))
      }.onSuccess { handled = handled || it }
      handled
    }

    // MARK: Permissions

    AsyncFunction("checkPermissionStatus") Coroutine { permission: String ->
      NosebridgeRuntime.requireInitialized()
      NBMap.permissionStatus(Wearables.checkPermissionStatus(NBMap.permission(permission)).unwrap())
    }

    AsyncFunction("requestPermission") Coroutine { permission: String ->
      NosebridgeRuntime.requireInitialized()
      val value = NBMap.permission(permission)
      // MockDeviceKit and already-granted permissions answer without opening Meta AI.
      val result = permissionContract.synchronousResult(context, value)
        ?: (permissionLauncher ?: throw NBException("NO_ACTIVITY", "The permission launcher is not ready"))
          .launch(value)
      NBMap.permissionStatus(result.unwrap())
    }

    // MARK: Devices

    Function("getDevices") {
      NosebridgeRuntime.requireInitialized()
      deviceSnapshots()
    }

    Function("getDevice") { deviceId: String ->
      NosebridgeRuntime.requireInitialized()
      Wearables.devicesMetadata[DeviceIdentifier(deviceId)]?.value?.let { NBMap.device(deviceId, it) }
    }

    Function("getActiveDeviceId") { selector: DeviceSelectorRecord ->
      NosebridgeRuntime.requireInitialized()
      selector.toSelector().activeDevice()?.identifier
    }

    // MARK: Sessions

    Function("createSession") { selector: DeviceSelectorRecord ->
      NosebridgeRuntime.requireInitialized()
      val deviceSelector = selector.toSelector()
      val session = Wearables.createSession(deviceSelector).unwrap()
      NBDeviceSession(appContext, session, deviceSelector.activeDevice()?.identifier ?: selector.deviceId)
    }

    Class("DeviceSession", NBDeviceSession::class) {
      Property("deviceId") { ref: NBDeviceSession -> ref.deviceId }
      Property("state") { ref: NBDeviceSession -> NBMap.sessionState(ref.session.state.value) }
      Property("device") { ref: NBDeviceSession ->
        ref.deviceId?.let { id -> NBMap.device(id, ref.session.deviceInfo.value) }
      }
      Function("start") { ref: NBDeviceSession -> ref.session.start() }
      Function("pause") { ref: NBDeviceSession -> ref.session.pause() }
      Function("resume") { ref: NBDeviceSession -> ref.session.resume() }
      Function("stop") { ref: NBDeviceSession -> ref.session.stop() }
    }

    // MARK: Voice invocations (experimental)

    Function("startVoiceInvocations") { selector: DeviceSelectorRecord ->
      NosebridgeRuntime.requireInitialized()
      NBVoiceInvocations(appContext, selector.toSelector())
    }

    Function("isVoiceInvocationLaunch") {
      val intent = appContext.currentActivity?.intent ?: return@Function false
      isVoiceInvocationsIntent(intent)
    }

    Class("VoiceInvocationsStream", NBVoiceInvocations::class) {
      Property("state") { ref: NBVoiceInvocations -> ref.state }
      AsyncFunction("respond") Coroutine { ref: NBVoiceInvocations, id: String, success: Boolean, output: String? ->
        ref.respond(id, success, output)
      }
      Function("stop") { ref: NBVoiceInvocations -> ref.stop() }
    }

    // MARK: Meta AI navigation

    AsyncFunction("openFirmwareUpdate") Coroutine { ->
      NosebridgeRuntime.requireInitialized()
      Wearables.openFirmwareUpdate(activity).unwrap()
    }

    AsyncFunction("openDATGlassesAppUpdate") Coroutine { ->
      NosebridgeRuntime.requireInitialized()
      Wearables.openDATGlassesAppUpdate(activity).unwrap()
    }
  }

  // MARK: - Observation

  private fun stopObserving() {
    scope.cancel()
    scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    deviceJobs.clear()
    observing = false
  }

  private fun startObserving() {
    if (observing || !NosebridgeRuntime.isInitialized) return
    observing = true
    scope.launch {
      Wearables.registrationState.drop(1).collect { state ->
        sendEvent("onRegistrationStateChange", mapOf("state" to NBMap.registrationState(state)))
      }
    }
    scope.launch {
      Wearables.registrationErrorStream.collect { error -> sendEvent("onRegistrationError", NBErrors.event(error)) }
    }
    scope.launch {
      Wearables.devices.collect { ids -> devicesChanged(ids.map { it.identifier }.toSet()) }
    }
  }

  /** Keeps one metadata collector per device so battery, wear and link changes reach JS too. */
  private fun devicesChanged(ids: Set<String>) {
    deviceJobs.keys.filter { it !in ids }.forEach { deviceJobs.remove(it)?.cancel() }
    for (id in ids) {
      if (id in deviceJobs) continue
      val flow = Wearables.devicesMetadata[DeviceIdentifier(id)] ?: continue
      deviceJobs[id] = scope.launch { flow.drop(1).collect { emitDevices() } }
    }
    emitDevices()
  }

  private fun emitDevices() {
    sendEvent("onDevicesChange", mapOf("devices" to deviceSnapshots()))
  }

  private fun deviceSnapshots(): List<Map<String, Any?>> =
    Wearables.devices.value.mapNotNull { id ->
      Wearables.devicesMetadata[id]?.value?.let { NBMap.device(id.identifier, it) }
    }

  // MARK: - Bluetooth runtime permission

  private fun hasBluetoothPermission(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val ctx = appContext.reactContext ?: return false
    return ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_CONNECT) ==
      PackageManager.PERMISSION_GRANTED
  }

  private suspend fun requestBluetoothPermission(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val permissions = appContext.permissions ?: return false
    return suspendCancellableCoroutine { continuation ->
      permissions.askForPermissions(
        { result ->
          val granted = result[Manifest.permission.BLUETOOTH_CONNECT]?.status == PermissionsStatus.GRANTED
          if (continuation.isActive) continuation.resume(granted)
        },
        Manifest.permission.BLUETOOTH_CONNECT,
      )
    }
  }
}
