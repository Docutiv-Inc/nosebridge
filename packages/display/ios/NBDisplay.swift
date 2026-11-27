import ExpoModulesCore
import MWDATCore
import MWDATDisplay
import NosebridgeCore

/// JS `Display`.
public final class NBDisplay: SharedObject, @unchecked Sendable {
  public let display: Display
  private var stateToken: (any AnyListenerToken)?

  init(display: Display) {
    self.display = display
    super.init()
    stateToken = display.statePublisher.listen { [weak self] state in
      self?.emit(event: "onStateChange", payload: ["state": DisplayMap.state(state)])
    }
    display.onPlaybackEvent = { [weak self] event in
      guard let payload = DisplayMap.videoEvent(event) else { return }
      self?.emit(event: "onVideoEvent", payload: payload)
    }
  }

  func send(_ root: [String: Any], generation: Int) async throws {
    let content = try await DisplayContent.build(root) { [weak self] pressId in
      self?.emit(event: "onPress", payload: ["id": pressId, "generation": generation])
    }
    do {
      try await display.send(content)
    } catch {
      throw NBException(error)
    }
  }

  func clear() async throws {
    do {
      try await display.clearDisplay()
    } catch {
      throw NBException(error)
    }
  }

  func playVideo(_ uri: String) async throws {
    guard URL(string: uri)?.scheme?.lowercased() == "https" else {
      throw NBException(code: "INVALID_VIDEO_URL", message: "Videos must be https URLs (got \(uri))")
    }
    let player = VideoPlayer(provider: .uri(uri), codec: .mp4) { [weak self] error in
      self?.emit(event: "onVideoEvent", payload: DisplayMap.videoError(error))
    }
    do {
      try await display.send(player)
    } catch {
      throw NBException(error)
    }
  }

  func stopVideo() async {
    await display.sendVideoStop()
  }

  func stop() {
    display.stop()
  }

  override public func sharedObjectWillRelease() {
    let token = stateToken
    stateToken = nil
    display.onPlaybackEvent = nil
    display.stop()
    Task {
      await token?.cancel()
    }
    super.sharedObjectWillRelease()
  }
}

enum DisplayMap {
  /// Registers display error codes with `NBError` once per process.
  static let registerErrorCodes: Void = NBError.register(DisplayMap.errorCode)

  static func state(_ state: DisplayState) -> String {
    switch state {
    case .starting: return "starting"
    case .started: return "started"
    case .stopping: return "stopping"
    case .stopped: return "stopped"
    }
  }

  static func videoEvent(_ event: VideoPlaybackEvent) -> [String: Any]? {
    switch event.type {
    case .started: return ["type": "started"]
    case .ended: return ["type": "ended"]
    case .stopped: return ["type": "stopped"]
    case .error:
      let code = videoErrorCode(event.errorType)
      return ["type": "error", "code": code, "message": "Video playback failed (\(code))"]
    case .unknown: return nil
    @unknown default: return nil
    }
  }

  static func videoError(_ error: VideoError) -> [String: Any] {
    return ["type": "error", "code": errorCode(error) ?? "VIDEO_PLAYBACK_FAILED", "message": error.description]
  }

  static func errorCode(_ error: any Error) -> String? {
    switch error {
    case let e as DisplayError:
      switch e {
      case .deviceDisconnected: return "DEVICE_DISCONNECTED"
      case .invalidVideoURL: return "INVALID_VIDEO_URL"
      case .displayError: return "DISPLAY_ERROR"
      @unknown default: return "DISPLAY_ERROR"
      }
    case let e as VideoError:
      switch e {
      case .playbackFailed(let type): return videoErrorCode(type)
      @unknown default: return "VIDEO_PLAYBACK_FAILED"
      }
    default:
      return nil
    }
  }

  private static func videoErrorCode(_ type: VideoErrorType) -> String {
    switch type {
    case .urlInvalid: return "INVALID_VIDEO_URL"
    case .alreadyPlaying: return "VIDEO_ALREADY_PLAYING"
    case .playbackFailed, .unknown: return "VIDEO_PLAYBACK_FAILED"
    @unknown default: return "VIDEO_PLAYBACK_FAILED"
    }
  }
}
