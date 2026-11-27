/**
 * Lifecycle of the display capability.
 *
 * `closed` is Android only: the display was removed from its session and can't be used again.
 */
export type DisplayState = 'starting' | 'started' | 'stopping' | 'stopped' | 'closed';

/** Main axis of a `FlexBox`. */
export type Direction = 'column' | 'row' | 'columnReverse' | 'rowReverse';

/** Placement along an axis. */
export type Alignment = 'start' | 'center' | 'end' | 'stretch';

export type TextVariant = 'heading' | 'body' | 'meta';
export type TextColor = 'primary' | 'secondary';
export type ButtonVariant = 'primary' | 'secondary' | 'outline';
export type IconVariant = 'filled' | 'outline';
export type ImageSize = 'icon' | 'fill';
export type CornerRadius = 'none' | 'small' | 'medium';
export type FlexBoxBackground = 'none' | 'card';
export type ButtonGroupAlignment = 'start' | 'center' | 'end';

/**
 * Where an image comes from: a URL, a local file (`file://`), a `data:` URI, or a bundled asset
 * (`require('./logo.png')`).
 *
 * `https` URLs are fetched by the SDK. Anything else is loaded on the phone and sent inline,
 * downscaled to the display, so keep inline images small. The display is 600×600.
 */
export type ImageSource = { uri: string } | number;

/** Events of a video started with `display.playVideo()`. */
export type VideoEvent =
  | { type: 'started' }
  | { type: 'paused' } // Android
  | { type: 'ended' }
  | { type: 'stopped' }
  | { type: 'error'; code: DisplayErrorCode | (string & {}); message: string };

export type DisplayErrorCode =
  | 'DEVICE_DISCONNECTED'
  | 'DISPLAY_NOT_STARTED' // Android
  | 'DISPLAY_ERROR' // iOS: the glasses rejected the content
  | 'RENDERING_FAILED' // Android
  | 'INVALID_CONTENT'
  | 'IMAGE_LOAD_FAILED'
  | 'INVALID_VIDEO_URL'
  | 'VIDEO_ALREADY_PLAYING'
  | 'VIDEO_PLAYBACK_FAILED'
  | 'VIDEO_STREAM_REJECTED' // Android
  | 'VIDEO_INVALID_DIMENSIONS' // Android: over 400 px per side or 70,000 px in total
  | 'VIDEO_NOT_BOUND'; // Android
