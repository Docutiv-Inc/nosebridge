import AVFoundation
import CoreMedia

// Stand-ins for the DAT SDK and NosebridgeCore types that NBRecorder uses, so it builds on macOS.

protocol NBFrameConsumer: AnyObject {
  func stream(_ stream: NBCameraStream, didReceive frame: VideoFrame)
  func stream(_ stream: NBCameraStream, didReceive audio: AudioFrame)
}

final class NBCameraStream {}

struct VideoFrame {
  let sampleBuffer: CMSampleBuffer
}

struct AudioFrame {
  let pcmBuffer: AVAudioPCMBuffer
  let presentationTimeStamp: CMTime
}

final class NBException: Error, CustomStringConvertible {
  let code: String
  let message: String
  init(code: String, message: String) {
    self.code = code
    self.message = message
  }
  var description: String { "\(code): \(message)" }
}
