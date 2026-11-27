import type { DeviceSession } from '@nosebridge/core';
import type { ReactNode } from 'react';

import NativeModule, { type Display, type RenderOptions } from './NosebridgeDisplayModule';
import { serializeContent } from './serialize';

/*
 * `render()` is implemented in JS on top of the native `sendContent()`: JS owns the tap handlers.
 * Each send gets a generation number; native reports taps with it, so a tap on content that was
 * already replaced never reaches the new content's handlers.
 */

interface RenderState {
  generation: number;
  /** Handlers of the content on screen and of a send in flight, by generation. */
  handlers: Map<number, Map<string, () => void>>;
  /** Wire JSON of the content on screen, to skip identical sends. */
  shown?: string;
  shownGeneration?: number;
  /** The send in flight, so re-renders with the same content share it. */
  inFlight?: { json: string; generation: number; promise: Promise<void> };
  /** The last content the glasses rejected, so it isn't re-sent on every React render. */
  failed?: { json: string; error: unknown };
  /** A video started with `playVideo()` owns the display until it ends or is stopped. */
  videoActive: boolean;
}

const states = new WeakMap<Display, RenderState>();

function stateOf(display: Display): RenderState {
  let state = states.get(display);
  if (!state) {
    const created: RenderState = { generation: 0, handlers: new Map(), videoActive: false };
    display.addListener('onPress', ({ id, generation }) => {
      created.handlers.get(generation)?.get(id)?.();
    });
    display.addListener('onStateChange', ({ state: displayState }) => {
      // Content doesn't survive a restart: send it again next time, and retry failed content.
      if (displayState !== 'started') created.shown = undefined;
      created.failed = undefined;
    });
    display.addListener('onVideoEvent', (event) => {
      if (event.type === 'ended' || event.type === 'stopped' || event.type === 'error') {
        created.videoActive = false;
        created.shown = undefined;
      }
    });
    states.set(display, created);
    state = created;
  }
  return state;
}

const DisplayClass = NativeModule.Display;
const nativeClear = DisplayClass.prototype.clear;
const nativePlayVideo = DisplayClass.prototype.playVideo;
const nativeStopVideo = DisplayClass.prototype.stopVideo;

DisplayClass.prototype.render = function render(
  this: Display,
  content: ReactNode,
  options: RenderOptions = {},
): Promise<void> {
  const state = stateOf(this);
  let serialized: ReturnType<typeof serializeContent>;
  try {
    serialized = serializeContent(content);
  } catch (error) {
    return Promise.reject(error);
  }
  const { root, handlers } = serialized;
  const json = JSON.stringify(root);
  if (!options.force) {
    if (json === state.shown && state.shownGeneration !== undefined) {
      state.handlers.set(state.shownGeneration, handlers);
      return Promise.resolve();
    }
    if (state.inFlight && json === state.inFlight.json) {
      state.handlers.set(state.inFlight.generation, handlers);
      return state.inFlight.promise;
    }
    if (state.failed && json === state.failed.json) return Promise.reject(state.failed.error);
  }

  const generation = ++state.generation;
  state.handlers.set(generation, handlers);
  const promise = this.sendContent(root, generation).then(
    () => {
      if (state.inFlight?.generation === generation) state.inFlight = undefined;
      // A newer render may have finished first; only the latest one is on screen.
      if (generation < (state.shownGeneration ?? 0)) {
        state.handlers.delete(generation);
        return;
      }
      for (const old of state.handlers.keys()) {
        if (old < generation) state.handlers.delete(old);
      }
      state.shown = json;
      state.shownGeneration = generation;
      state.failed = undefined;
    },
    (error: unknown) => {
      if (state.inFlight?.generation === generation) state.inFlight = undefined;
      state.handlers.delete(generation);
      state.failed = { json, error };
      throw error;
    },
  );
  state.inFlight = { json, generation, promise };
  return promise;
};

DisplayClass.prototype.clear = async function clear(this: Display): Promise<void> {
  await nativeClear.call(this);
  const state = stateOf(this);
  state.shown = undefined;
  state.failed = undefined;
};

DisplayClass.prototype.playVideo = async function playVideo(this: Display, uri: string) {
  const state = stateOf(this);
  // The video replaces the content on screen.
  state.shown = undefined;
  state.videoActive = true;
  try {
    await nativePlayVideo.call(this, uri);
  } catch (error) {
    state.videoActive = false;
    throw error;
  }
};

DisplayClass.prototype.stopVideo = async function stopVideo(this: Display) {
  await nativeStopVideo.call(this);
  const state = stateOf(this);
  state.videoActive = false;
  state.shown = undefined;
};

/** @internal Whether a video owns the display, so declarative content waits for it to end. */
export function isPlayingVideo(display: Display): boolean {
  return stateOf(display).videoActive;
}

/**
 * Attaches the display to a session on display glasses. The session must be `started`; pick a
 * display device with `{ type: 'auto', requireDisplay: true }`. Call `render()` once the display
 * reaches `started`.
 *
 * Throws `SESSION_IDLE` before the session started and `CAPABILITY_ALREADY_ACTIVE` when a display
 * is already attached.
 */
export function addDisplay(session: DeviceSession): Display {
  return NativeModule.addDisplay(session);
}
