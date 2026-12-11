import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { useDeviceSessionState } from '@nosebridge/core';
import { useEffect, useRef, useState } from 'react';

import { addCamera } from './addCamera';
import type { Camera, CameraPhoto, CameraStream } from './NosebridgeCameraModule';
import type { PhotoState, StreamConfiguration, StreamState } from './types';

/** The live state of a camera stream, or `null` without one. */
export function useStreamState(stream: CameraStream | null | undefined): StreamState | null {
  const [state, setState] = useState<StreamState | null>(() => stream?.state ?? null);
  useEffect(() => {
    if (!stream) {
      setState(null);
      return;
    }
    setState(stream.state);
    const sub = stream.addListener('onStateChange', (event) => setState(event.state));
    return () => sub.remove();
  }, [stream]);
  return state;
}

/** The live state of `camera.photo`, or `null` without one. */
export function usePhotoState(photo: CameraPhoto | null | undefined): PhotoState | null {
  const [state, setState] = useState<PhotoState | null>(() => photo?.state ?? null);
  useEffect(() => {
    if (!photo) {
      setState(null);
      return;
    }
    setState(photo.state);
    const sub = photo.addListener('onStateChange', (event) => setState(event.state));
    return () => sub.remove();
  }, [photo]);
  return state;
}

export interface UseCameraOptions extends StreamConfiguration {
  /** Attach the camera only while `true`. Defaults to `true`. */
  enabled?: boolean;
  /** Start the stream as soon as the camera is attached. Defaults to `true`. */
  autoStart?: boolean;
}

export interface UseCameraResult {
  camera: Camera | null;
  stream: CameraStream | null;
  streamState: StreamState | null;
  error: NosebridgeErrorEvent | null;
}

/**
 * Attaches a camera once `session` is `started` and detaches it on unmount. The stream keeps the
 * camera attached across session pauses.
 */
export function useCamera(
  session: DeviceSession | null,
  options: UseCameraOptions = {},
): UseCameraResult {
  const { enabled = true, autoStart = true, codec, resolution, frameRate, audio } = options;
  // Compared by value, so an inline `audio={{ sampleRate: 48000 }}` doesn't reattach the camera.
  const audioKey = JSON.stringify(audio ?? null);
  const sessionState = useDeviceSessionState(session);
  const [attached, setAttached] = useState<{
    camera: Camera;
    session: DeviceSession;
    key: string;
  } | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const config = useRef<StreamConfiguration>({});
  config.current = { codec, resolution, frameRate, audio };
  const ready =
    enabled && session != null && (sessionState === 'started' || sessionState === 'paused');
  // What the camera was attached with. When it changes, the attached camera is about to be
  // released, so it's no longer returned: effects that use it would get a released object.
  const key = JSON.stringify([ready, autoStart, codec, resolution, frameRate, audioKey]);
  const camera =
    attached && attached.key === key && attached.session === session ? attached.camera : null;
  const streamState = useStreamState(camera?.stream);

  // biome-ignore lint/correctness/useExhaustiveDependencies: configuration is read once per attach
  useEffect(() => {
    if (!ready || !session) return;
    let next: Camera;
    try {
      next = addCamera(session, config.current);
    } catch (e) {
      setError(toErrorEvent(e));
      return;
    }
    const errorSub = next.stream.addListener('onError', setError);
    setError(null);
    setAttached({ camera: next, session, key });
    if (autoStart) next.stream.start();
    return () => {
      errorSub.remove();
      next.stop();
      next.release();
      setAttached(null);
    };
  }, [ready, session, autoStart, codec, resolution, frameRate, audioKey]);

  return { camera, stream: camera?.stream ?? null, streamState, error };
}

function toErrorEvent(e: unknown): NosebridgeErrorEvent {
  if (e instanceof Error) {
    return { code: (e as { code?: string }).code ?? 'UNKNOWN', message: e.message };
  }
  return { code: 'UNKNOWN', message: String(e) };
}
