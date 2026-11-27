package dev.nosebridge.core

import android.content.Context
import android.content.Intent
import android.util.Log
import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.registration.RegistrationRequest
import com.meta.wearable.dat.core.selectors.AutoDeviceSelector
import com.meta.wearable.dat.core.selectors.DeviceSelector
import com.meta.wearable.dat.core.selectors.SpecificDeviceSelector
import com.meta.wearable.dat.core.types.DeviceIdentifier
import com.meta.wearable.dat.core.types.WearablesError

/** Process-wide SDK state shared by every Nosebridge module. */
object NosebridgeRuntime {
  private const val TAG = "Nosebridge"

  @Volatile private var initialized = false
  @Volatile private var initializationError: NBException? = null
  private val pendingRequests = mutableMapOf<String, RegistrationRequest>()
  private val undeliveredRequests = mutableListOf<RegistrationRequest>()
  private var requestListener: ((RegistrationRequest) -> Unit)? = null
  private var autoSelectors = mutableMapOf<Boolean, AutoDeviceSelector>()
  private var lastHandledIntent: Intent? = null

  val isInitialized: Boolean
    get() = initialized

  val lastError: NBException?
    get() = initializationError

  /** Initializes the DAT SDK once. */
  @Synchronized
  fun initialize(context: Context): Boolean {
    if (initialized) return true
    Wearables.initialize(context.applicationContext).fold(
      onSuccess = {
        initialized = true
        initializationError = null
      },
      onFailure = { error, cause ->
        if (error == WearablesError.ALREADY_INITIALIZED) {
          initialized = true
        } else {
          initializationError = NBException.from(error, cause)
          Log.w(TAG, "Wearables.initialize failed: ${error.description}")
        }
      },
    )
    return initialized
  }

  /** Tears the SDK down (sessions stop, listeners are dropped). [initialize] sets it up again. */
  @Synchronized
  fun reset() {
    Wearables.reset()
    initialized = false
    initializationError = null
    autoSelectors.clear()
    pendingRequests.clear()
    undeliveredRequests.clear()
    lastHandledIntent = null
  }

  /** Throws `NOT_INITIALIZED` until [initialize] succeeded. */
  fun requireInitialized() {
    if (!initialized) {
      val reason = initializationError?.message ?: "Call Wearables.initialize() first"
      throw NBException("NOT_INITIALIZED", "Wearables SDK is not initialized: $reason")
    }
  }

  // Auto selectors learn about devices over time, so a fresh one can report no device yet.
  // Long-lived instances keep their view of available devices.
  @Synchronized
  fun selector(type: String, requireDisplay: Boolean, deviceId: String?): DeviceSelector = when (type) {
    "auto" -> autoSelectors.getOrPut(requireDisplay) {
      if (requireDisplay) AutoDeviceSelector(filter = { it.isDisplayCapable() }) else AutoDeviceSelector()
    }
    "specific" -> {
      if (deviceId.isNullOrEmpty()) {
        throw NBException("INVALID_ARGUMENT", "A 'specific' selector needs a deviceId")
      }
      SpecificDeviceSelector(DeviceIdentifier(deviceId))
    }
    else -> throw NBException("INVALID_ARGUMENT", "Unknown selector type '$type'")
  }

  // MARK: - Meta AI-initiated registration

  /** Forwards registration intents from Meta AI. Call from `onCreate` and `onNewIntent`. */
  @Synchronized
  fun handleIntent(intent: Intent?) {
    if (intent == null || !initialized || intent === lastHandledIntent) return
    lastHandledIntent = intent
    Wearables.handleIntent(intent) { request -> receive(request) }
      .onFailure { error, _ -> Log.w(TAG, "Wearables.handleIntent failed: ${error.description}") }
  }

  @Synchronized
  private fun receive(request: RegistrationRequest) {
    pendingRequests[request.flowId] = request
    val listener = requestListener
    if (listener == null) {
      undeliveredRequests.add(request)
    } else {
      listener(request)
    }
  }

  @Synchronized
  fun setRequestListener(listener: ((RegistrationRequest) -> Unit)?) {
    requestListener = listener
    if (listener != null) {
      val queued = undeliveredRequests.toList()
      undeliveredRequests.clear()
      queued.forEach(listener)
    }
  }

  @Synchronized
  fun takeRequest(flowId: String): RegistrationRequest =
    pendingRequests.remove(flowId)
      ?: throw NBException("INVALID_REQUEST", "No pending registration request with flow id '$flowId'")
}
