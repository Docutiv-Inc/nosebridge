/**
 * - `raw`: decoded frames, rendered by `WearablesCameraView` and used for snapshots.
 * - `hevc`: compressed H.265 frames, cheaper over the air and suitable for recording.
 */
export type VideoCodec = 'raw' | 'hevc';

/** `high` 720x1280, `medium` 504x896, `low` 360x640. */
export type StreamResolution = 'low' | 'medium' | 'high';

/** Frame rates the glasses accept. */
export type FrameRate = 2 | 7 | 15 | 24 | 30;

/**
 * Audio from the glasses' microphones, delivered as PCM alongside the video. Needs the
 * `microphone` permission.
 *
 * @experimental Meta marks streamed audio "dev and beta only": it works in development and beta
 * builds but not in apps released to the public.
 */
export interface AudioConfiguration {
  /** Defaults to 16000, which suits speech. */
  sampleRate?: 16000 | 44100 | 48000;
  /** Defaults to 1 (mono). */
  channels?: 1 | 2;
}

export interface StreamConfiguration {
  /** Defaults to `raw`. */
  codec?: VideoCodec;
  /** Defaults to `medium`. */
  resolution?: StreamResolution;
  /** Defaults to 24. The SDK may lower it when bandwidth is limited, never below 15. */
  frameRate?: FrameRate;
  /**
   * Stream audio too: `true` for 16 kHz mono, or an {@link AudioConfiguration}. Recordings include
   * it, and native frame consumers receive it. Defaults to no audio.
   *
   * @experimental See {@link AudioConfiguration}.
   */
  audio?: boolean | AudioConfiguration;
}

/**
 * State of the camera stream. Platform differences:
 * - iOS reports `waitingForDevice` while the glasses connect.
 * - Android reports `started` before frames flow, and `closed` once the stream is terminal.
 */
export type StreamState =
  | 'stopped'
  | 'waitingForDevice'
  | 'starting'
  | 'started'
  | 'streaming'
  | 'paused'
  | 'stopping'
  | 'closed';

export type CameraState = 'starting' | 'started' | 'stopping' | 'stopped';

export type PhotoFormat = 'jpeg' | 'heic';

export interface CapturePhotoOptions {
  /** iOS only: the glasses pick the format on Android. Defaults to `jpeg`. */
  format?: PhotoFormat;
}

/** A photo written to the app's cache directory. Move it if you want to keep it. */
export interface Photo {
  /** `file://` URI. */
  uri: string;
  format: PhotoFormat;
  width: number;
  height: number;
}

/**
 * Resolution of a {@link CameraPhoto} capture: `small` 480p, `medium` 720p, `large` 1080p,
 * `full` the sensor's native 4032×3024.
 */
export type PhotoResolution = 'small' | 'medium' | 'large' | 'full';

/** Compression of a {@link CameraPhoto} capture: `high` is the best quality and the largest file. */
export type PhotoQuality = 'low' | 'medium' | 'high';

/** Lifecycle of `camera.photo`. Capture only works while it's `started`. */
export type PhotoState = 'stopped' | 'starting' | 'started' | 'stopping';

export interface CameraPhotoCaptureOptions {
  /** Defaults to `medium`. */
  resolution?: PhotoResolution;
  /** Defaults to `medium`. */
  quality?: PhotoQuality;
}

/** A photo from `camera.photo`, written to the app's cache directory. */
export interface CapturedPhoto extends Photo {
  /** When the glasses finished sending it, in milliseconds since the epoch. */
  timestamp: number;
}

/** How much of a {@link CameraPhoto} capture has arrived from the glasses. */
export interface PhotoTransferProgress {
  bytesReceived: number;
  totalBytes: number;
  /** From 0 to 1. */
  fraction: number;
}

export interface RecordingOptions {
  /** Include the stream's audio, if it has any (see `StreamConfiguration.audio`). Defaults to `true`. */
  audio?: boolean;
}

/**
 * An MP4 file written to the app's cache directory. `hevc` streams are saved as they arrive, with
 * no re-encoding; `raw` streams are encoded to H.264. Audio is AAC.
 */
export interface Recording {
  /** `file://` URI. */
  uri: string;
  /** In seconds. */
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

/** A still of the latest streamed frame. */
export interface Snapshot {
  uri: string;
  width: number;
  height: number;
}

/** Error codes added by the camera on top of `NosebridgeErrorCode`. */
export type CameraErrorCode =
  | 'DEVICE_NOT_FOUND'
  | 'DEVICE_NOT_CONNECTED'
  | 'TIMEOUT'
  | 'VIDEO_STREAMING_ERROR'
  | 'AUDIO_STREAMING_ERROR'
  | 'CRITICAL_STREAM_ERROR'
  | 'PERMISSION_DENIED'
  | 'HINGES_CLOSED'
  | 'THERMAL_HOT'
  | 'BATTERY_LOW'
  | 'PEAK_POWER_LIMIT'
  | 'PHOTO_CAPTURE_FAILED'
  | 'CAPTURE_IN_PROGRESS'
  | 'NOT_STREAMING'
  | 'NO_FRAME'
  // Recording
  | 'RECORDING_IN_PROGRESS'
  | 'NOT_RECORDING'
  | 'RECORDING_FAILED'
  // camera.photo
  | 'NOT_READY'
  | 'PHOTO_SETUP_FAILED'
  | 'BUSY'
  | 'SERVICE_UNAVAILABLE'
  | 'DEVICE_HEALTH_CRITICAL'
  | 'DEVICE_DISCONNECTED';
