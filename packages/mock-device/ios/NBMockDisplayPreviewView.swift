import ExpoModulesCore
import MWDATMockDevice
import UIKit

/// Shows what simulated Meta Ray-Ban Display glasses are displaying (600×600, transparent).
/// Taps in the preview reach the content's handlers like taps on real glasses.
public final class NBMockDisplayPreviewView: ExpoView {
  private var preview: UIView?

  var glasses: NBMockGlasses? {
    didSet {
      guard glasses !== oldValue else { return }
      attach()
    }
  }

  private func attach() {
    preview?.removeFromSuperview()
    preview = nil
    guard let glasses else { return }
    // The SDK's preview can't be reattached once removed, so make a new one for each pair.
    let view = glasses.glasses.services.display.createPreviewView()
    view.frame = bounds
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    addSubview(view)
    preview = view
  }
}
