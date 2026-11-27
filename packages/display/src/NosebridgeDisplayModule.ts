import type { DeviceSession } from '@nosebridge/core';
import { NativeModule, requireNativeModule, SharedObject } from 'expo';
import type { ReactNode } from 'react';

import type { FlexBoxNode } from './serialize';
import type { DisplayState, VideoEvent } from './types';

export type DisplayEvents = {
  onStateChange(event: { state: DisplayState }): void;
  /** @internal Taps are delivered to the `onPress` props of the rendered content. */
  onPress(event: { id: string; generation: number }): void;
  onVideoEvent(event: VideoEvent): void;
};

export interface RenderOptions {
  /** Send even when the content didn't change since the last render. */
  force?: boolean;
}

/** The display capability of a started {@link DeviceSession} on Meta Ray-Ban Display glasses. */
export declare class Display extends SharedObject<DisplayEvents> {
  readonly state: DisplayState;
  /**
   * Replaces everything on the display with `content`, built from the display components. Wait for
   * the `started` state first. Resolves once the glasses accepted the content; identical content is
   * not sent again (the tap handlers are still updated).
   */
  render(content: ReactNode, options?: RenderOptions): Promise<void>;
  /** Clears the display. */
  clear(): Promise<void>;
  /**
   * Plays an MP4 full screen. `https` only, at most 400 px per side and 70,000 px in total.
   * Progress arrives through `onVideoEvent`.
   */
  playVideo(uri: string): Promise<void>;
  stopVideo(): Promise<void>;
  /** Stops the display and detaches it from the session, so `addDisplay` can be called again. */
  stop(): void;

  /** @internal Use `render()`. */
  sendContent(root: FlexBoxNode, generation: number): Promise<void>;
}

declare class NosebridgeDisplayNativeModule extends NativeModule {
  Display: typeof Display;
  addDisplay(session: DeviceSession): Display;
}

export default requireNativeModule<NosebridgeDisplayNativeModule>('NosebridgeDisplay');
