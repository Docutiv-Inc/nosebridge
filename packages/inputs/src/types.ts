/** Where an input came from on the glasses (or the Neural Band). */
export type InputSource =
  | 'captouch'
  | 'neuralBand'
  | 'captureButton'
  | 'actionButton'
  | 'neuralBandDrag'
  | 'unknown';

/**
 * Lifecycle of the inputs capability. Events arrive while it's `active`; it goes back to
 * `inactive` when it stops, including after an error or a disconnect.
 */
export type InputsState = 'inactive' | 'activating' | 'active' | 'deactivating';

export interface InputsConfiguration {
  /** Which sources to receive. Defaults to every source. */
  sources?: Exclude<InputSource, 'unknown'>[];
  /**
   * Receive Back as an event instead of letting the glasses handle it. Defaults to `true`; with
   * `false` the glasses go back themselves and the app gets no `back` events.
   */
  consumeBack?: boolean;
}

interface InputBase {
  source: InputSource;
  /** Event time in milliseconds, on the device's clock. */
  timestamp: number;
}

/** One input from the glasses. Switch on `type`. */
export type InputEvent =
  /** A swipe on the touchpad, or a Neural Band nav gesture. */
  | (InputBase & { type: 'nav'; direction: 'up' | 'down' | 'left' | 'right' })
  /** Select / confirm. */
  | (InputBase & { type: 'select' })
  | (InputBase & { type: 'back' })
  /** The action button. */
  | (InputBase & { type: 'button'; button: 'action' })
  /**
   * The capture button: `shortPress` (usually a photo), `hold` (start recording) or
   * `doublePress` (stop recording).
   */
  | (InputBase & { type: 'capture'; pressType: 'shortPress' | 'hold' | 'doublePress' })
  /**
   * One sample of a Neural Band pinch-and-drag: `down`, `move`s, then `up`. `x` and `y` are the
   * position and `dx`/`dy` the change since the last sample, in the device's input units.
   */
  | (InputBase & {
      type: 'drag';
      action: 'down' | 'move' | 'up';
      x: number;
      y: number;
      dx: number;
      dy: number;
    });

export type InputsErrorCode =
  | 'PERMISSION_DENIED'
  | 'CONNECTION_CLOSED'
  | 'ACTIVATION_TIMEOUT'
  | 'ACTIVATION_FAILED'
  | 'CAPABILITY_UNAVAILABLE' // iOS
  | 'DEVICE_DISCONNECTED'
  | 'COMMUNICATION_ERROR';
