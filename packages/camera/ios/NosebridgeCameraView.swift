import AVFoundation
import CoreMedia
import ExpoModulesCore
import MWDATCamera

/// Renders a stream's frames with `AVSampleBufferDisplayLayer`, which handles both decoded (`raw`)
/// and compressed (`hevc`) sample buffers without copying them into `UIImage`s.
final class NosebridgeCameraView: ExpoView, NBFrameConsumer {
  private let displayLayer = AVSampleBufferDisplayLayer()

  var stream: NBCameraStream? {
    didSet {
      guard oldValue !== stream else { return }
      oldValue?.removeFrameConsumer(self)
      displayLayer.sampleBufferRenderer.flush(removingDisplayedImage: true)
      stream?.addFrameConsumer(self)
    }
  }

  var resizeMode: String = "contain" {
    didSet {
      switch resizeMode {
      case "cover": displayLayer.videoGravity = .resizeAspectFill
      case "stretch": displayLayer.videoGravity = .resize
      default: displayLayer.videoGravity = .resizeAspect
      }
    }
  }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black
    displayLayer.videoGravity = .resizeAspect
    layer.addSublayer(displayLayer)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    displayLayer.frame = bounds
    CATransaction.commit()
  }

  func stream(_ stream: NBCameraStream, didReceive frame: VideoFrame) {
    let buffer = frame.sampleBuffer
    if let attachments = CMSampleBufferGetSampleAttachmentsArray(buffer, createIfNecessary: true),
       CFArrayGetCount(attachments) > 0 {
      let dict = unsafeBitCast(CFArrayGetValueAtIndex(attachments, 0), to: CFMutableDictionary.self)
      CFDictionarySetValue(
        dict,
        Unmanaged.passUnretained(kCMSampleAttachmentKey_DisplayImmediately).toOpaque(),
        Unmanaged.passUnretained(kCFBooleanTrue).toOpaque()
      )
    }
    let renderer = displayLayer.sampleBufferRenderer
    if renderer.status == .failed {
      renderer.flush()
    }
    renderer.enqueue(buffer)
  }

  deinit {
    stream?.removeFrameConsumer(self)
  }
}
