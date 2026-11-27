package dev.nosebridge.display

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import com.meta.wearable.dat.display.views.ActionRole
import com.meta.wearable.dat.display.views.Alignment
import com.meta.wearable.dat.display.views.ButtonGroupAlignment
import com.meta.wearable.dat.display.views.ButtonGroupScope
import com.meta.wearable.dat.display.views.ButtonStyle
import com.meta.wearable.dat.display.views.ContentScope
import com.meta.wearable.dat.display.views.CornerRadius
import com.meta.wearable.dat.display.views.Direction
import com.meta.wearable.dat.display.views.FlexBoxBackground
import com.meta.wearable.dat.display.views.FlexBoxScope
import com.meta.wearable.dat.display.views.IconName
import com.meta.wearable.dat.display.views.IconStyle
import com.meta.wearable.dat.display.views.ImageSize
import com.meta.wearable.dat.display.views.TextColor
import com.meta.wearable.dat.display.views.TextStyle
import dev.nosebridge.core.NBException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

private typealias Node = Map<String, Any?>

/**
 * Builds the SDK's display DSL from the JS wire format (`DisplayNode` in `src/serialize.ts`).
 * Inline images are loaded up front by [prepare] because the DSL is synchronous.
 */
class DisplayContent private constructor(
  private val root: Node,
  private val images: Map<String, Bitmap>,
  private val onPress: (String) -> Unit,
) {
  companion object {
    suspend fun prepare(context: Context, root: Node, onPress: (String) -> Unit): DisplayContent {
      if (root["type"] != "flexBox") throw invalid("The root must be a FlexBox")
      val uris = mutableSetOf<String>()
      collectInlineImages(root, uris)
      val images = coroutineScope {
        uris.map { uri -> async(Dispatchers.IO) { uri to loadImage(context, uri) } }.awaitAll().toMap()
      }
      return DisplayContent(root, images, onPress)
    }

    private fun collectInlineImages(node: Node, into: MutableSet<String>) {
      if (node["type"] == "image" && node["inline"] == true) (node["uri"] as? String)?.let(into::add)
      children(node, "children").forEach { collectInlineImages(it, into) }
    }

    /** Loads `data:`, `file://`, `content://`, `http(s)://` URIs, absolute paths and drawables. */
    private suspend fun loadImage(context: Context, uri: String): Bitmap = withContext(Dispatchers.IO) {
      val bitmap = try {
        when {
          uri.startsWith("data:") ->
            Base64.decode(uri.substringAfter(','), Base64.DEFAULT).let { BitmapFactory.decodeByteArray(it, 0, it.size) }
          uri.startsWith("http://") || uri.startsWith("https://") -> {
            val connection = URL(uri).openConnection() as HttpURLConnection
            try {
              if (connection.responseCode !in 200..299) null
              else connection.inputStream.use(BitmapFactory::decodeStream)
            } finally {
              connection.disconnect()
            }
          }
          uri.startsWith("file://") -> BitmapFactory.decodeFile(Uri.parse(uri).path)
          uri.startsWith("content://") ->
            context.contentResolver.openInputStream(Uri.parse(uri))?.use(BitmapFactory::decodeStream)
          uri.startsWith("/") && File(uri).exists() -> BitmapFactory.decodeFile(uri)
          else -> {
            // Release builds resolve `require('./image.png')` to a drawable resource name.
            val id = context.resources.getIdentifier(uri, "drawable", context.packageName)
            if (id == 0) null else BitmapFactory.decodeResource(context.resources, id)
          }
        }
      } catch (e: Exception) {
        throw NBException("IMAGE_LOAD_FAILED", "Image ${shown(uri)} could not be loaded: ${e.message}", e)
      }
      bitmap ?: throw NBException("IMAGE_LOAD_FAILED", "Image ${shown(uri)} could not be read as an image")
    }

    private fun shown(uri: String) = if (uri.startsWith("data:")) "data URI" else uri

    @Suppress("UNCHECKED_CAST")
    private fun children(node: Node, key: String): List<Node> = (node[key] as? List<Node>) ?: emptyList()

    private fun invalid(message: String) = NBException("INVALID_CONTENT", message)

    private val icons: Map<String, IconName> by lazy {
      enumValues<IconName>().associateBy { camelCase(it.name) }
    }

    /** `ARROW_U_LEFT` → `arrowULeft`, `CIRCLE_8_RAYS_LARGE` → `circle8RaysLarge`. */
    private fun camelCase(name: String): String =
      name.lowercase().split('_').mapIndexed { i, part ->
        if (i == 0) part else part.replaceFirstChar { it.uppercase() }
      }.joinToString("")
  }

  /** Writes the root FlexBox into the SDK's content builder. */
  fun render(scope: ContentScope) {
    val padding = padding(root)
    scope.flexBox(
      direction = direction(root["direction"]),
      gap = int(root["gap"]),
      alignment = alignment(root["alignment"]) ?: Alignment.START,
      crossAlignment = alignment(root["crossAlignment"]) ?: Alignment.START,
      wrap = root["wrap"] == true,
      paddingTop = padding[0],
      paddingBottom = padding[1],
      paddingStart = padding[2],
      paddingEnd = padding[3],
      background = background(root["background"]),
      onClick = pressHandler(root),
    ) {
      children(root, "children").forEach { child(this, it) }
    }
  }

  private fun child(scope: FlexBoxScope, node: Node) {
    when (node["type"]) {
      "flexBox" -> {
        val padding = padding(node)
        scope.flexBox(
          direction = direction(node["direction"]),
          gap = int(node["gap"]),
          alignment = alignment(node["alignment"]) ?: Alignment.START,
          crossAlignment = alignment(node["crossAlignment"]) ?: Alignment.START,
          wrap = node["wrap"] == true,
          paddingTop = padding[0],
          paddingBottom = padding[1],
          paddingStart = padding[2],
          paddingEnd = padding[3],
          background = background(node["background"]),
          onClick = pressHandler(node),
          flexGrow = float(node["flexGrow"]),
          flexShrink = float(node["flexShrink"]),
          alignSelf = alignment(node["alignSelf"]),
        ) {
          children(node, "children").forEach { child(this, it) }
        }
      }
      "text" -> scope.text(
        content = node["content"] as? String ?: "",
        style = when (val v = node["variant"] ?: "body") {
          "heading" -> TextStyle.HEADING
          "body" -> TextStyle.BODY
          "meta" -> TextStyle.META
          else -> throw invalid("Unknown text variant '$v'")
        },
        color = when (val v = node["color"] ?: "primary") {
          "primary" -> TextColor.PRIMARY
          "secondary" -> TextColor.SECONDARY
          else -> throw invalid("Unknown text color '$v'")
        },
        flexGrow = float(node["flexGrow"]),
        flexShrink = float(node["flexShrink"]),
        alignSelf = alignment(node["alignSelf"]),
      )
      "image" -> {
        val uri = node["uri"] as? String ?: throw invalid("Image needs a uri")
        val inline = node["inline"] == true
        scope.image(
          uri = if (inline) null else uri,
          bitmap = if (inline) images[uri] ?: throw invalid("Image '$uri' was not loaded") else null,
          sizePreset = when (val v = node["size"] ?: "fill") {
            "icon" -> ImageSize.ICON
            "fill" -> ImageSize.FILL
            else -> throw invalid("Unknown image size '$v'")
          },
          cornerRadius = when (val v = node["cornerRadius"] ?: "none") {
            "none" -> CornerRadius.NONE
            "small" -> CornerRadius.SMALL
            "medium" -> CornerRadius.MEDIUM
            else -> throw invalid("Unknown corner radius '$v'")
          },
          flexGrow = float(node["flexGrow"]),
          flexShrink = float(node["flexShrink"]),
          alignSelf = alignment(node["alignSelf"]),
        )
      }
      "icon" -> scope.icon(
        name = icon(node["name"]),
        style = when (val v = node["variant"] ?: "filled") {
          "filled" -> IconStyle.FILLED
          "outline" -> IconStyle.OUTLINE
          else -> throw invalid("Unknown icon variant '$v'")
        },
        flexGrow = float(node["flexGrow"]),
        flexShrink = float(node["flexShrink"]),
        alignSelf = alignment(node["alignSelf"]),
      )
      "button" -> scope.button(
        label = node["label"] as? String ?: "",
        style = buttonStyle(node["variant"]),
        iconName = node["icon"]?.let(::icon),
        onClick = pressHandler(node),
        flexGrow = float(node["flexGrow"]),
        flexShrink = float(node["flexShrink"]),
        alignSelf = alignment(node["alignSelf"]),
        actionRole = if (node["autoFocus"] == true) ActionRole.PRIMARY else null,
      )
      "buttonGroup" -> scope.buttonGroup(
        alignment = when (val v = node["alignment"] ?: "center") {
          "start" -> ButtonGroupAlignment.START
          "center" -> ButtonGroupAlignment.CENTER
          "end" -> ButtonGroupAlignment.END
          else -> throw invalid("Unknown button group alignment '$v'")
        },
        flexGrow = float(node["flexGrow"]),
        flexShrink = float(node["flexShrink"]),
        alignSelf = alignment(node["alignSelf"]),
      ) {
        children(node, "buttons").forEach { groupButton(this, it) }
      }
      else -> throw invalid("Unknown component '${node["type"]}'")
    }
  }

  private fun groupButton(scope: ButtonGroupScope, node: Node) {
    scope.button(
      label = node["label"] as? String ?: "",
      style = buttonStyle(node["variant"]),
      iconName = node["icon"]?.let(::icon),
      onClick = pressHandler(node),
      actionRole = if (node["autoFocus"] == true) ActionRole.PRIMARY else null,
    )
  }

  private fun pressHandler(node: Node): (() -> Unit)? {
    val pressId = node["pressId"] as? String ?: return null
    return { onPress(pressId) }
  }

  /** top, bottom, start, end */
  private fun padding(node: Node): List<Int> {
    @Suppress("UNCHECKED_CAST")
    val padding = node["padding"] as? Map<String, Any?> ?: emptyMap()
    return listOf("top", "bottom", "start", "end").map { int(padding[it]) }
  }

  private fun direction(value: Any?) = when (value ?: "column") {
    "column" -> Direction.COLUMN
    "row" -> Direction.ROW
    "columnReverse" -> Direction.COLUMN_REVERSE
    "rowReverse" -> Direction.ROW_REVERSE
    else -> throw invalid("Unknown direction '$value'")
  }

  private fun alignment(value: Any?) = when (value) {
    null -> null
    "start" -> Alignment.START
    "center" -> Alignment.CENTER
    "end" -> Alignment.END
    "stretch" -> Alignment.STRETCH
    else -> throw invalid("Unknown alignment '$value'")
  }

  private fun background(value: Any?) = when (value ?: "none") {
    "none" -> FlexBoxBackground.NONE
    "card" -> FlexBoxBackground.CARD
    else -> throw invalid("Unknown background '$value'")
  }

  private fun buttonStyle(value: Any?) = when (value ?: "primary") {
    "primary" -> ButtonStyle.PRIMARY
    "secondary" -> ButtonStyle.SECONDARY
    "outline" -> ButtonStyle.OUTLINE
    else -> throw invalid("Unknown button variant '$value'")
  }

  private fun icon(value: Any?): IconName = icons[value as? String] ?: throw invalid("Unknown icon '$value'")

  private fun int(value: Any?): Int = (value as? Number)?.toInt() ?: 0

  private fun float(value: Any?): Float = (value as? Number)?.toFloat() ?: 0f
}
