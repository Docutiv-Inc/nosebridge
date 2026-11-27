package dev.nosebridge.core

import com.meta.wearable.dat.core.types.DatError
import com.meta.wearable.dat.core.types.DatResult
import expo.modules.kotlin.exception.CodedException

/**
 * The error thrown to JS by every Nosebridge module. `code` is one of `NosebridgeErrorCode`
 * (see `src/errors.ts`); the message is the SDK's description.
 */
class NBException(code: String, message: String, cause: Throwable? = null) :
  CodedException(code, message, cause) {
  companion object {
    fun from(error: DatError, cause: Throwable? = null): NBException =
      NBException(NBErrors.code(error), error.description, cause)
  }
}

object NBErrors {
  /** SDK names that differ from the shared JS codes. */
  private val aliases = mapOf(
    "CAPABILITY_ALREADY_ADDED" to "CAPABILITY_ALREADY_ACTIVE",
    "DAT_APP_ON_THE_GLASSES_UPDATE_REQUIRED" to "DAT_APP_UPDATE_REQUIRED",
    "UNEXPECTED_ERROR" to "INTERNAL_ERROR",
    "FAILED_TO_REGISTER" to "REGISTRATION_FAILED",
    "FAILED_TO_UNREGISTER" to "UNREGISTRATION_FAILED",
    "STREAM_ERROR" to "VIDEO_STREAMING_ERROR",
    "HINGE_CLOSED" to "HINGES_CLOSED",
    "PERMISSIONS_DENIED" to "PERMISSION_DENIED",
    "CAPTURE_FAILED" to "PHOTO_CAPTURE_FAILED",
    // camera.photo
    "CAPTURE_FAILURE" to "PHOTO_CAPTURE_FAILED",
    "SETUP_FAILED" to "PHOTO_SETUP_FAILED",
    "NOT_ENABLED" to "MOCK_NOT_ENABLED",
    "TEST_SERVER_UNAVAILABLE" to "MOCK_TEST_SERVER_UNAVAILABLE",
  )

  /** Enum errors use their constant name; sealed errors (`data object NotStreaming`) their class name. */
  fun code(error: DatError): String {
    val raw = if (error is Enum<*>) error.name else toScreamingSnake(error::class.simpleName ?: "UNKNOWN")
    return aliases[raw] ?: raw
  }

  fun event(error: DatError): Map<String, Any> = mapOf("code" to code(error), "message" to error.description)

  internal fun toScreamingSnake(name: String): String =
    name
      .replace(Regex("([a-z0-9])([A-Z])"), "$1_$2")
      .replace(Regex("([A-Z]+)([A-Z][a-z])"), "$1_$2")
      .uppercase()
}

/** Returns the value or throws the typed DAT error as an [NBException]. */
fun <T, E : DatError> DatResult<T, E>.unwrap(): T =
  fold(onSuccess = { it }, onFailure = { error, cause -> throw NBException.from(error, cause) })
