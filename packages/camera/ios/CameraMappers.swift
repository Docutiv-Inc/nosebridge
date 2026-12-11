import ExpoModulesCore
import MWDATCamera
import MWDATCore
import NosebridgeCore

/// JS shape of `AudioConfiguration` (see `src/types.ts`).
struct AudioConfigurationRecord: Record {
  @Field var sampleRate: Int = 16000
  @Field var channels: Int = 1

  func toSDK() throws -> MWDATCamera.AudioCodec {
    let rate: AudioSampleRate
    switch sampleRate {
    case 16000: rate = .rate16000
    case 44100: rate = .rate44100
    case 48000: rate = .rate48000
    default: throw NBException(code: "INVALID_ARGUMENT", message: "sampleRate must be 16000, 44100 or 48000 (got \(sampleRate))")
    }
    guard channels == 1 || channels == 2 else {
      throw NBException(code: "INVALID_ARGUMENT", message: "channels must be 1 or 2 (got \(channels))")
    }
    return .pcm(sampleRate: rate, numberOfChannels: UInt32(channels))
  }
}

/// JS shape of `StreamConfiguration` (see `src/types.ts`).
struct StreamConfigurationRecord: Record {
  @Field var codec: String = "raw"
  @Field var resolution: String = "medium"
  @Field var frameRate: Int = 24
  @Field var audio: AudioConfigurationRecord?

  func toSDK() throws -> StreamConfiguration {
    let videoCodec: VideoCodec
    switch codec {
    case "raw": videoCodec = .raw
    case "hevc": videoCodec = .hvc1
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown codec '\(codec)'")
    }
    let streamResolution: StreamingResolution
    switch resolution {
    case "low": streamResolution = .low
    case "medium": streamResolution = .medium
    case "high": streamResolution = .high
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown resolution '\(resolution)'")
    }
    guard [2, 7, 15, 24, 30].contains(frameRate) else {
      throw NBException(code: "INVALID_ARGUMENT", message: "frameRate must be 2, 7, 15, 24 or 30 (got \(frameRate))")
    }
    return StreamConfiguration(
      videoCodec: videoCodec,
      audioCodec: try audio?.toSDK(),
      resolution: streamResolution,
      frameRate: UInt(frameRate)
    )
  }
}

enum CameraMap {
  /// Registers camera error codes with `NBError` once per process.
  static let registerErrorCodes: Void = NBError.register(CameraMap.errorCode)

  static func streamState(_ state: StreamState) -> String {
    switch state {
    case .stopping: return "stopping"
    case .stopped: return "stopped"
    case .waitingForDevice: return "waitingForDevice"
    case .starting: return "starting"
    case .streaming: return "streaming"
    case .paused: return "paused"
    }
  }

  static func cameraState(_ state: CameraState) -> String {
    switch state {
    case .starting: return "starting"
    case .started: return "started"
    case .stopping: return "stopping"
    case .stopped: return "stopped"
    }
  }

  static func configuration(_ config: StreamConfiguration) -> [String: Any] {
    let codec: String
    switch config.videoCodec {
    case .raw: codec = "raw"
    case .hvc1: codec = "hevc"
    @unknown default: codec = "raw"
    }
    let resolution: String
    switch config.resolution {
    case .low: resolution = "low"
    case .medium: resolution = "medium"
    case .high: resolution = "high"
    @unknown default: resolution = "medium"
    }
    var result: [String: Any] = ["codec": codec, "resolution": resolution, "frameRate": Int(config.frameRate)]
    if case let .pcm(sampleRate, channels) = config.audioCodec {
      result["audio"] = ["sampleRate": Int(sampleRate.rawValue), "channels": Int(channels)]
    }
    return result
  }

  static func photoState(_ state: PhotoState) -> String {
    switch state {
    case .stopped: return "stopped"
    case .starting: return "starting"
    case .started: return "started"
    case .stopping: return "stopping"
    @unknown default: return "stopped"
    }
  }

  static func photoResolution(_ value: String) throws -> PhotoResolution {
    guard let resolution = PhotoResolution(rawValue: value) else {
      throw NBException(code: "INVALID_ARGUMENT", message: "Unknown photo resolution '\(value)'")
    }
    return resolution
  }

  static func photoQuality(_ value: String) throws -> PhotoQuality {
    guard let quality = PhotoQuality(rawValue: value) else {
      throw NBException(code: "INVALID_ARGUMENT", message: "Unknown photo quality '\(value)'")
    }
    return quality
  }

  static func photoFormat(_ value: String) throws -> PhotoCaptureFormat {
    switch value {
    case "jpeg": return .jpeg
    case "heic": return .heic
    default: throw NBException(code: "INVALID_ARGUMENT", message: "Unknown photo format '\(value)'")
    }
  }

  static func photoFormatName(_ format: PhotoCaptureFormat) -> String {
    switch format {
    case .jpeg: return "jpeg"
    case .heic: return "heic"
    @unknown default: return "jpeg"
    }
  }

  /// Registered with `NBError` so camera errors get stable codes everywhere.
  static func errorCode(_ error: any Error) -> String? {
    if let error = error as? PhotoError {
      return photoErrorCode(error)
    }
    guard let error = error as? StreamError else {
      return nil
    }
    switch error {
    case .internalError: return "INTERNAL_ERROR"
    case .deviceNotFound: return "DEVICE_NOT_FOUND"
    case .deviceNotConnected: return "DEVICE_NOT_CONNECTED"
    case .timeout: return "TIMEOUT"
    case .videoStreamingError: return "VIDEO_STREAMING_ERROR"
    case .audioStreamingError: return "AUDIO_STREAMING_ERROR"
    case .permissionDenied: return "PERMISSION_DENIED"
    case .hingesClosed: return "HINGES_CLOSED"
    case .thermalHot: return "THERMAL_HOT"
    case .batteryLow: return "BATTERY_LOW"
    case .peakPowerLimit: return "PEAK_POWER_LIMIT"
    case .photoCaptureFailed: return "PHOTO_CAPTURE_FAILED"
    @unknown default: return "UNKNOWN"
    }
  }

  /// The SDK's description, plus the underlying error it wraps (otherwise lost on the way to JS):
  /// for `captureFailure` it's the glasses' reason.
  static func photoErrorMessage(_ error: PhotoError) -> String {
    let message = error.description
    switch error {
    case let .captureFailure(underlying?), let .sessionSetupFailed(underlying?):
      let detail = String(describing: underlying)
      return message.contains(detail) ? message : "\(message): \(detail)"
    default:
      return message
    }
  }

  static func photoErrorCode(_ error: PhotoError) -> String {
    switch error {
    case .notReady: return "NOT_READY"
    case .captureFailure: return "PHOTO_CAPTURE_FAILED"
    case .sessionSetupFailed: return "PHOTO_SETUP_FAILED"
    case .busy: return "BUSY"
    case .serviceUnavailable: return "SERVICE_UNAVAILABLE"
    case .permissionDenied: return "PERMISSION_DENIED"
    case .deviceHealthCritical: return "DEVICE_HEALTH_CRITICAL"
    case .deviceDisconnected: return "DEVICE_DISCONNECTED"
    @unknown default: return "UNKNOWN"
    }
  }
}

/// Writes captured media to `Caches/nosebridge/` and returns a `file://` URI.
enum MediaFiles {
  /// A new file URL in the cache directory; nothing is written yet.
  static func url(extension ext: String) throws -> URL {
    let directory = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("nosebridge", isDirectory: true)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    return directory.appendingPathComponent("\(UUID().uuidString).\(ext)")
  }

  static func write(_ data: Data, extension ext: String) throws -> URL {
    let url = try url(extension: ext)
    try data.write(to: url, options: .atomic)
    return url
  }
}
