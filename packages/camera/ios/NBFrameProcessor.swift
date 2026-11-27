import CoreImage
import CoreMedia
import ExpoModulesCore
import ExpoModulesWorklets
import MWDATCamera

/// JS shape of `FrameProcessorOptions` (see `src/frameProcessor.ts`).
struct FrameProcessorOptionsRecord: Record {
  @Field var fps: Double = 5
  @Field var pixels: String = "none"
  @Field var width: Int = 160
}

/// Runs a JS worklet on stream frames, on its own queue and at most `fps` times a second.
///
/// The worklet runs synchronously on the worklets UI runtime (under its lock) from that queue, so
/// it never blocks frame delivery, and frames that arrive while it's busy are dropped. When asked,
/// frames are scaled down and converted to gray or RGBA pixels with Core Image; only those small
/// buffers are copied into JS.
final class NBFrameProcessor: NBFrameConsumer {
  private let worklet: Worklet
  private let runtime: WorkletRuntime
  private let options: FrameProcessorOptionsRecord
  private let queue = DispatchQueue(label: "dev.nosebridge.camera.frame-processor", qos: .userInitiated)
  private let context = CIContext(options: [.cacheIntermediates: false])
  private let lock = NSLock()
  private var busy = false
  private var lastTime: CMTime = .invalid

  init(worklet: Worklet, runtime: WorkletRuntime, options: FrameProcessorOptionsRecord) {
    self.worklet = worklet
    self.runtime = runtime
    self.options = options
  }

  func stream(_ stream: NBCameraStream, didReceive frame: VideoFrame) {
    let buffer = frame.sampleBuffer
    let time = CMSampleBufferGetPresentationTimeStamp(buffer)

    lock.lock()
    let interval = 1 / max(options.fps, 0.1)
    let due = !lastTime.isValid || CMTimeSubtract(time, lastTime).seconds >= interval * 0.95
    guard !busy, due else {
      lock.unlock()
      return
    }
    busy = true
    lastTime = time
    lock.unlock()

    queue.async {
      defer {
        self.lock.lock()
        self.busy = false
        self.lock.unlock()
      }
      let argument = self.describe(buffer, at: time)
      self.worklet.execute(on: self.runtime, arguments: [argument])
    }
  }

  /// The `Frame` the worklet receives.
  private func describe(_ buffer: CMSampleBuffer, at time: CMTime) -> [String: Any] {
    var result: [String: Any] = [
      "timestamp": time.seconds * 1000,
      "pixelFormat": NSNull(),
      "pixels": NSNull(),
      "width": 0,
      "height": 0,
      "bytesPerRow": 0,
    ]
    if let format = CMSampleBufferGetFormatDescription(buffer) {
      let dimensions = CMVideoFormatDescriptionGetDimensions(format)
      result["sourceWidth"] = Int(dimensions.width)
      result["sourceHeight"] = Int(dimensions.height)
    }
    // Compressed (`hevc`) frames have no pixels to hand out.
    guard options.pixels != "none", let image = CMSampleBufferGetImageBuffer(buffer) else {
      return result
    }

    let source = CIImage(cvPixelBuffer: image)
    let scale = min(1, CGFloat(max(options.width, 1)) / source.extent.width)
    let scaled = source.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    let width = Int(scaled.extent.width.rounded(.down))
    let height = Int(scaled.extent.height.rounded(.down))
    guard width > 0, height > 0 else { return result }

    let gray = options.pixels == "gray"
    let bytesPerPixel = gray ? 1 : 4
    let bytesPerRow = width * bytesPerPixel
    var data = Data(count: bytesPerRow * height)
    data.withUnsafeMutableBytes { pointer in
      guard let base = pointer.baseAddress else { return }
      context.render(
        scaled,
        toBitmap: base,
        rowBytes: bytesPerRow,
        bounds: CGRect(x: scaled.extent.minX, y: scaled.extent.minY, width: CGFloat(width), height: CGFloat(height)),
        format: gray ? .L8 : .RGBA8,
        colorSpace: gray ? CGColorSpaceCreateDeviceGray() : CGColorSpaceCreateDeviceRGB()
      )
    }
    result["pixelFormat"] = gray ? "gray" : "rgba"
    result["pixels"] = data // a Uint8Array in JS
    result["width"] = width
    result["height"] = height
    result["bytesPerRow"] = bytesPerRow
    return result
  }
}
