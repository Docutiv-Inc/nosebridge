import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

export interface SavedMedia {
  /** `file://` URI in the app's documents. */
  uri: string;
  /**
   * - `photo`: from `stream.capturePhoto()` or, at full quality, `camera.photo.capture()`
   * - `snapshot`: a stream frame from `stream.takeSnapshot()`
   * - `video`: an MP4 from `stream.startRecording()` / `stopRecording()`
   */
  kind: 'photo' | 'snapshot' | 'video';
  takenAt: number;
}

/*
 * Photos, snapshots and recordings from the glasses land in the app's cache directory, which the
 * system may clear. Move the ones you want to keep: this library moves them into the documents
 * directory.
 */

const directory = new Directory(Paths.document, 'glasses-media');
const listeners = new Set<() => void>();
let items: SavedMedia[] | null = null;
let photos: SavedMedia[] = [];

function load(): SavedMedia[] {
  if (!directory.exists) return [];
  return directory
    .list()
    .filter((entry) => entry instanceof File)
    .map((file) => parse(file.uri))
    .filter((item) => item != null)
    .sort((a, b) => b.takenAt - a.takenAt);
}

/** File names are `<takenAt>-<kind>.<ext>`. */
function parse(uri: string): SavedMedia | null {
  const match = /\/(\d+)-(photo|snapshot|video)\.\w+$/.exec(uri);
  if (!match) return null;
  return { uri, takenAt: Number(match[1]), kind: match[2] as SavedMedia['kind'] };
}

function update(next: SavedMedia[]) {
  items = next;
  photos = next.filter((item) => item.kind !== 'video');
  for (const listener of listeners) listener();
}

export const MediaLibrary = {
  all(): SavedMedia[] {
    if (!items) update(load());
    return items ?? [];
  },

  photos(): SavedMedia[] {
    MediaLibrary.all();
    return photos;
  },

  /** Moves a capture (`{ uri }` from the camera) into the library. */
  add(capture: { uri: string }, kind: SavedMedia['kind']): SavedMedia {
    if (!directory.exists) directory.create({ intermediates: true });
    const source = new File(capture.uri);
    const takenAt = Date.now();
    const extension = source.extension || (kind === 'video' ? '.mp4' : '.jpg');
    const destination = new File(directory, `${takenAt}-${kind}${extension}`);
    source.moveSync(destination);
    const saved: SavedMedia = { uri: destination.uri, kind, takenAt };
    update([saved, ...MediaLibrary.all()]);
    return saved;
  },

  remove(item: SavedMedia) {
    const file = new File(item.uri);
    if (file.exists) file.delete();
    update(MediaLibrary.all().filter((other) => other.uri !== item.uri));
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Everything saved, newest first. */
export function useMedia(): SavedMedia[] {
  return useSyncExternalStore(subscribe, MediaLibrary.all);
}

/** Saved photos and snapshots, newest first. */
export function usePhotos(): SavedMedia[] {
  return useSyncExternalStore(subscribe, MediaLibrary.photos);
}
