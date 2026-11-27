import CoreGraphics
import Foundation
import MWDATDisplay
import NosebridgeCore
import UIKit

/// Builds the SDK's view tree from the JS wire format (`DisplayNode` in `src/serialize.ts`).
struct DisplayContent {
  typealias Node = [String: Any]

  /// Called with a node's `pressId` when it is tapped on the glasses.
  let onPress: @Sendable (String) -> Void
  /// Inline images, loaded up front because building the tree is synchronous.
  private var images: [String: UIImage] = [:]

  private init(onPress: @escaping @Sendable (String) -> Void) {
    self.onPress = onPress
  }

  static func build(_ root: Node, onPress: @escaping @Sendable (String) -> Void) async throws -> FlexBox {
    var content = DisplayContent(onPress: onPress)
    content.images = try await loadInlineImages(in: root)
    return try content.flexBox(root)
  }

  // MARK: - Components

  private func component(_ node: Node) throws -> any ViewComponent {
    switch node["type"] as? String {
    case "flexBox": return try flexBox(node)
    case "text": return try text(node)
    case "image": return try image(node)
    case "icon": return try icon(node)
    case "button": return try button(node)
    case "buttonGroup": return try buttonGroup(node)
    case let type: throw invalid("Unknown component '\(type ?? "nil")'")
    }
  }

  private func flexBox(_ node: Node) throws -> FlexBox {
    let children = try (node["children"] as? [Node] ?? []).map(component)
    let padding = node["padding"] as? Node ?? [:]
    let insets = EdgeInsets(
      top: cgFloat(padding["top"]),
      bottom: cgFloat(padding["bottom"]),
      leading: cgFloat(padding["start"]),
      trailing: cgFloat(padding["end"])
    )
    let hasPadding = insets.top != 0 || insets.bottom != 0 || insets.leading != 0 || insets.trailing != 0
    var box = FlexBox(
      direction: try direction(node["direction"]),
      spacing: cgFloat(node["gap"]),
      alignment: try alignment(node["alignment"]) ?? .start,
      crossAlignment: try alignment(node["crossAlignment"]) ?? .start,
      wrap: node["wrap"] as? Bool ?? false,
      padding: hasPadding ? insets : nil
    ) {
      for child in children {
        child
      }
    }
    box = box.background(try background(node["background"]))
    if let pressId = node["pressId"] as? String {
      let onPress = self.onPress
      box = box.onTap { onPress(pressId) }
    }
    return try flex(box, node, grow: { $0.flexGrow($1) }, shrink: { $0.flexShrink($1) }, align: { $0.alignSelf($1) })
  }

  private func text(_ node: Node) throws -> MWDATDisplay.Text {
    let style: TextStyle
    switch node["variant"] as? String ?? "body" {
    case "heading": style = .heading
    case "body": style = .body
    case "meta": style = .meta
    case let other: throw invalid("Unknown text variant '\(other)'")
    }
    let color: TextColor
    switch node["color"] as? String ?? "primary" {
    case "primary": color = .primary
    case "secondary": color = .secondary
    case let other: throw invalid("Unknown text color '\(other)'")
    }
    let text = MWDATDisplay.Text(node["content"] as? String ?? "", style: style, color: color)
    return try flex(text, node, grow: { $0.flexGrow($1) }, shrink: { $0.flexShrink($1) }, align: { $0.alignSelf($1) })
  }

  private func image(_ node: Node) throws -> MWDATDisplay.Image {
    guard let uri = node["uri"] as? String else { throw invalid("Image needs a uri") }
    let size: ImageSize
    switch node["size"] as? String ?? "fill" {
    case "icon": size = .icon
    case "fill": size = .fill
    case let other: throw invalid("Unknown image size '\(other)'")
    }
    let radius: CornerRadius
    switch node["cornerRadius"] as? String ?? "none" {
    case "none": radius = .none
    case "small": radius = .small
    case "medium": radius = .medium
    case let other: throw invalid("Unknown corner radius '\(other)'")
    }
    let image: MWDATDisplay.Image
    if node["inline"] as? Bool == true {
      guard let loaded = images[uri] else { throw invalid("Image '\(uri)' was not loaded") }
      image = MWDATDisplay.Image(image: loaded, sizePreset: size, cornerRadius: radius)
    } else {
      image = MWDATDisplay.Image(uri: uri, sizePreset: size, cornerRadius: radius)
    }
    return try flex(image, node, grow: { $0.flexGrow($1) }, shrink: { $0.flexShrink($1) }, align: { $0.alignSelf($1) })
  }

  private func icon(_ node: Node) throws -> Icon {
    let style: IconStyle
    switch node["variant"] as? String ?? "filled" {
    case "filled": style = .filled
    case "outline": style = .outline
    case let other: throw invalid("Unknown icon variant '\(other)'")
    }
    let icon = Icon(name: try iconName(node["name"]), style: style)
    return try flex(icon, node, grow: { $0.flexGrow($1) }, shrink: { $0.flexShrink($1) }, align: { $0.alignSelf($1) })
  }

  private func button(_ node: Node) throws -> MWDATDisplay.Button {
    let style: ButtonStyle
    switch node["variant"] as? String ?? "primary" {
    case "primary": style = .primary
    case "secondary": style = .secondary
    case "outline": style = .outline
    case let other: throw invalid("Unknown button variant '\(other)'")
    }
    let icon = try node["icon"].map(iconName)
    var onClick: (@Sendable () -> Void)?
    if let pressId = node["pressId"] as? String {
      let onPress = self.onPress
      onClick = { onPress(pressId) }
    }
    var button = MWDATDisplay.Button(
      label: node["label"] as? String ?? "",
      style: style,
      iconName: icon,
      onClick: onClick
    )
    if node["autoFocus"] as? Bool == true {
      button = button.actionRole(.primary)
    }
    return try flex(button, node, grow: { $0.flexGrow($1) }, shrink: { $0.flexShrink($1) }, align: { $0.alignSelf($1) })
  }

  private func buttonGroup(_ node: Node) throws -> ButtonGroup {
    let buttons = try (node["buttons"] as? [Node] ?? []).map(button)
    let alignment: ButtonGroupAlignment
    switch node["alignment"] as? String ?? "center" {
    case "start": alignment = .start
    case "center": alignment = .center
    case "end": alignment = .end
    case let other: throw invalid("Unknown button group alignment '\(other)'")
    }
    let group = ButtonGroup(alignment: alignment) {
      for button in buttons {
        button
      }
    }
    return try flex(group, node, grow: { $0.flexGrow($1) }, shrink: { $0.flexShrink($1) }, align: { $0.alignSelf($1) })
  }

  // MARK: - Values

  /// Applies `flexGrow`, `flexShrink` and `alignSelf`, which every component has as a modifier.
  private func flex<T>(
    _ value: T,
    _ node: Node,
    grow: (T, Float) -> T,
    shrink: (T, Float) -> T,
    align: (T, MWDATDisplay.Alignment) -> T
  ) throws -> T {
    var result = value
    if let value = node["flexGrow"] as? NSNumber {
      result = grow(result, value.floatValue)
    }
    if let value = node["flexShrink"] as? NSNumber {
      result = shrink(result, value.floatValue)
    }
    if let value = try alignment(node["alignSelf"]) {
      result = align(result, value)
    }
    return result
  }

  private func direction(_ value: Any?) throws -> Direction {
    switch value as? String ?? "column" {
    case "column": return .column
    case "row": return .row
    case "columnReverse": return .columnReverse
    case "rowReverse": return .rowReverse
    case let other: throw invalid("Unknown direction '\(other)'")
    }
  }

  private func alignment(_ value: Any?) throws -> MWDATDisplay.Alignment? {
    guard let value = value as? String else { return nil }
    switch value {
    case "start": return .start
    case "center": return .center
    case "end": return .end
    case "stretch": return .stretch
    default: throw invalid("Unknown alignment '\(value)'")
    }
  }

  private func background(_ value: Any?) throws -> Background {
    switch value as? String ?? "none" {
    case "none": return .none
    case "card": return .card
    case let other: throw invalid("Unknown background '\(other)'")
    }
  }

  /// JS uses the Swift case names (`arrowULeft`); the raw values are snake case (`arrow_u_left`).
  private func iconName(_ value: Any?) throws -> IconName {
    guard let name = value as? String, let icon = IconName(rawValue: Self.snakeCase(name)) ?? IconName(rawValue: name) else {
      throw invalid("Unknown icon '\(value as? String ?? String(describing: value))'")
    }
    return icon
  }

  private static func snakeCase(_ name: String) -> String {
    return name
      .replacingOccurrences(of: "([a-z])([A-Z0-9])", with: "$1_$2", options: .regularExpression)
      .replacingOccurrences(of: "([0-9])([A-Za-z])", with: "$1_$2", options: .regularExpression)
      .replacingOccurrences(of: "([A-Z])([A-Z][a-z])", with: "$1_$2", options: .regularExpression)
      .lowercased()
  }

  private func cgFloat(_ value: Any?) -> CGFloat {
    return CGFloat((value as? NSNumber)?.doubleValue ?? 0)
  }

  private func invalid(_ message: String) -> NBException {
    return NBException(code: "INVALID_CONTENT", message: message)
  }

  // MARK: - Inline images

  private static func loadInlineImages(in root: Node) async throws -> [String: UIImage] {
    var uris = Set<String>()
    collectInlineImages(root, into: &uris)
    return try await withThrowingTaskGroup(of: (String, UIImage).self) { group in
      for uri in uris {
        group.addTask { (uri, try await loadImage(uri)) }
      }
      var images: [String: UIImage] = [:]
      for try await (uri, image) in group {
        images[uri] = image
      }
      return images
    }
  }

  private static func collectInlineImages(_ node: Node, into uris: inout Set<String>) {
    if node["type"] as? String == "image", node["inline"] as? Bool == true, let uri = node["uri"] as? String {
      uris.insert(uri)
    }
    for child in node["children"] as? [Node] ?? [] {
      collectInlineImages(child, into: &uris)
    }
  }

  /// Loads `data:`, `file://`, `http(s)://` URIs, absolute paths and images in the app bundle.
  private static func loadImage(_ uri: String) async throws -> UIImage {
    let data: Data?
    if uri.hasPrefix("data:") {
      data = uri.split(separator: ",", maxSplits: 1).last.flatMap { Data(base64Encoded: String($0)) }
    } else if let url = URL(string: uri), let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" {
      do {
        let (body, response) = try await URLSession.shared.data(from: url)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 200
        data = (200..<300).contains(status) ? body : nil
      } catch {
        throw imageError(uri, error.localizedDescription)
      }
    } else if let url = URL(string: uri), url.isFileURL {
      data = try? Data(contentsOf: url)
    } else if uri.hasPrefix("/") {
      data = FileManager.default.contents(atPath: uri)
    } else {
      return try UIImage(named: uri).orThrow(imageError(uri, "not found in the app bundle"))
    }
    guard let data, let image = UIImage(data: data) else {
      throw imageError(uri, "could not be read as an image")
    }
    return image
  }

  private static func imageError(_ uri: String, _ reason: String) -> NBException {
    let shown = uri.hasPrefix("data:") ? "data URI" : uri
    return NBException(code: "IMAGE_LOAD_FAILED", message: "Image \(shown) \(reason)")
  }
}

private extension Optional {
  func orThrow(_ error: @autoclosure () -> any Error) throws -> Wrapped {
    guard let value = self else { throw error() }
    return value
  }
}
