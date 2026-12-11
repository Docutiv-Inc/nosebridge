import {
  type Camera,
  type FrameRate,
  type PhotoFormat,
  type PhotoResolution,
  type PhotoState,
  type StreamResolution,
  type StreamState,
  useCamera,
  usePhotoState,
  WearablesCameraView,
} from '@nosebridge/camera';
import type { NosebridgeErrorEvent } from '@nosebridge/core';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { useBrightness } from '@/camera/useBrightness';
import { describeError, toErrorEvent } from '@/glasses/errors';
import { useGlasses } from '@/glasses/GlassesProvider';
import { usePermission } from '@/glasses/usePermission';
import { MediaLibrary, type SavedMedia, useMedia } from '@/media/library';
import { MediaViewer } from '@/media/MediaViewer';
import { useSimulator } from '@/simulator/SimulatorProvider';
import {
  Badge,
  Button,
  EmptyState,
  Icon,
  type IconName,
  Notice,
  Row,
  radius,
  Screen,
  Section,
  Segmented,
  spacing,
  type Tone,
  useColors,
} from '@/ui';

const RESOLUTIONS = [
  { value: 'low', label: '360p' },
  { value: 'medium', label: '504p' },
  { value: 'high', label: '720p' },
] as const;

const FRAME_RATES = [
  { value: 15, label: '15 fps' },
  { value: 24, label: '24 fps' },
  { value: 30, label: '30 fps' },
] as const;

const FORMATS = [
  { value: 'jpeg', label: 'JPEG' },
  { value: 'heic', label: 'HEIC' },
] as const;

/**
 * The glasses can't take a full-resolution photo while they stream video, so the screen does one
 * or the other.
 */
type Mode = 'video' | 'photo';

const MODES = [
  { value: 'video', label: 'Video' },
  { value: 'photo', label: 'Full-res photo' },
] as const;

const PHOTO_RESOLUTIONS = [
  { value: 'medium', label: '720p' },
  { value: 'large', label: '1080p' },
  { value: 'full', label: '12 MP' },
] as const;

/**
 * The glasses camera with `@nosebridge/camera`: a live preview, photos, snapshots and recordings.
 *
 * `useCamera` attaches the camera to the shared session. Nothing reaches the glasses until you
 * turn on "Use the camera". Then, in one of two modes:
 * - Video: the stream starts, with a live preview, photos from the stream, snapshots and
 *   recordings.
 * - Full-res photo: the stream stays off (`autoStart: false`) and `camera.photo` takes stills at
 *   up to 12 MP. The glasses can't do both at once.
 *
 * The camera uses the glasses' battery, so it's only on while this screen is on screen and the
 * app is open (or while it's recording).
 */
export default function CameraScreen() {
  const colors = useColors();
  const { session, sessionState } = useGlasses();
  const permission = usePermission('camera');
  const microphone = usePermission('microphone');
  const focused = useIsFocused();
  const appActive = useAppActive();

  const [resolution, setResolution] = useState<StreamResolution>('medium');
  const [frameRate, setFrameRate] = useState<FrameRate>(24);
  const [format, setFormat] = useState<PhotoFormat>('jpeg');
  const [mode, setMode] = useState<Mode>('video');
  const [photoResolution, setPhotoResolution] = useState<PhotoResolution>('full');
  const [sound, setSound] = useState(false);
  const [on, setOn] = useState(false);
  const [recordingSince, setRecordingSince] = useState<number | null>(null);
  // MockDeviceKit doesn't stream audio: with audio on, simulated streams never start.
  const simulator = useSimulator();
  const soundOn = sound && microphone.status === 'granted' && !simulator.enabled;

  // Changing the mode or the configuration re-attaches the camera. Audio is experimental and
  // needs the microphone permission; recordings include it.
  // In photo mode the stream doesn't start: `camera.photo.start()` runs it only for the moment
  // it takes to power the sensor, so it's configured as small as possible.
  const { camera, stream, streamState, error } = useCamera(session, {
    enabled:
      (recordingSince != null || (on && focused && appActive)) && permission.status === 'granted',
    autoStart: mode === 'video',
    resolution: mode === 'video' ? resolution : 'low',
    frameRate: mode === 'video' ? frameRate : 7,
    audio: mode === 'video' && soundOn,
  });
  const fullQuality = useFullQualityPhotos(mode === 'photo' ? camera : null);
  // The last full-resolution photo, shown where the preview would be.
  const [lastPhoto, setLastPhoto] = useState<string | null>(null);

  const [busy, setBusy] = useState<'photo' | 'snapshot' | 'recording' | null>(null);
  const [actionError, setActionError] = useState<NosebridgeErrorEvent | null>(null);
  const media = useMedia();
  const [viewing, setViewing] = useState<SavedMedia | null>(null);
  const streaming = streamState === 'streaming';
  // A frame processor (a worklet) measures the light without frames passing through JavaScript.
  const brightness = useBrightness(mode === 'video' && streaming ? stream : null);
  const canShoot = mode === 'photo' ? fullQuality.ready : streaming;

  const run = async (kind: NonNullable<typeof busy>, action: () => Promise<void>) => {
    setBusy(kind);
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError(toErrorEvent(e));
    } finally {
      setBusy(null);
    }
  };

  const takePhoto = () =>
    run('photo', async () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (mode === 'photo' && camera) {
        // Taken by the glasses at up to 12 MP and sent over as a file. Experimental.
        const photo = await camera.photo.capture({ resolution: photoResolution, quality: 'high' });
        MediaLibrary.add(photo, 'photo');
        setLastPhoto(photo.uri);
      } else if (stream) {
        // A photo taken while streaming, at the glasses' streaming photo resolution.
        MediaLibrary.add(await stream.capturePhoto({ format }), 'photo');
      }
    });

  // The latest streamed frame as a JPEG: instant, at the stream's resolution.
  const takeSnapshot = () =>
    run('snapshot', async () => {
      Haptics.selectionAsync();
      if (stream) MediaLibrary.add(await stream.takeSnapshot(), 'snapshot');
    });

  // An MP4 of the stream. The file is written natively; JavaScript only starts and stops it.
  const toggleRecording = () => {
    if (!stream) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (recordingSince == null) {
      try {
        stream.startRecording();
        setRecordingSince(Date.now());
        setActionError(null);
      } catch (e) {
        setActionError(toErrorEvent(e));
      }
      return;
    }
    setRecordingSince(null);
    run('recording', async () => {
      MediaLibrary.add(await stream.stopRecording(), 'video');
    });
  };

  const status = mode === 'photo' ? photoBadge(fullQuality.state) : streamBadge(streamState);
  const shownError = actionError ?? fullQuality.error ?? error;

  return (
    <Screen title="Camera" subtitle="See what your glasses see, take photos and record.">
      {!session || (sessionState !== 'started' && sessionState !== 'paused') ? (
        <EmptyState
          icon="camera"
          title="No glasses connected"
          message="Connect your glasses to use their camera."
        >
          <Button title="Go to Glasses" variant="secondary" onPress={() => router.navigate('/')} />
        </EmptyState>
      ) : permission.status === 'denied' ? (
        <EmptyState
          icon="shield"
          title="Allow camera access"
          message="This app needs permission to use your glasses’ camera. You’ll confirm in Meta AI."
        >
          <Button
            title="Allow in Meta AI"
            onPress={permission.request}
            loading={permission.requesting}
          />
        </EmptyState>
      ) : (
        <>
          <Section>
            <Row
              icon="camera"
              title="Use the camera"
              detail={on ? undefined : 'Off: the glasses’ camera stays idle.'}
              right={
                <Switch
                  testID="camera-switch"
                  accessibilityLabel="Use the camera"
                  value={on}
                  // A recording keeps the stream on; stop it first.
                  disabled={recordingSince != null}
                  onValueChange={setOn}
                  trackColor={{ true: colors.accent }}
                />
              }
            />
          </Section>
          {on ? (
            <View style={styles.cameraCard}>
              <View style={[styles.preview, { backgroundColor: colors.media }]}>
                {mode === 'video' ? (
                  // Frames are drawn natively and never pass through JavaScript.
                  <WearablesCameraView
                    stream={stream}
                    resizeMode="cover"
                    style={StyleSheet.absoluteFill}
                  />
                ) : lastPhoto ? (
                  <Image source={{ uri: lastPhoto }} style={StyleSheet.absoluteFill} />
                ) : fullQuality.ready ? (
                  <View style={styles.previewEmpty}>
                    <Icon name="camera" size={32} color="#FFFFFF" />
                    <Text style={styles.previewEmptyText}>
                      No live view in this mode. Press the shutter to take a photo.
                    </Text>
                  </View>
                ) : null}
                {(mode === 'video' && !streaming && streamState !== 'paused') ||
                (mode === 'photo' && !fullQuality.ready) ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : null}
                <View style={styles.previewBadges}>
                  <Badge label={status.label} tone={status.tone} />
                  {recordingSince != null ? <RecordingBadge since={recordingSince} /> : null}
                </View>
                {brightness != null ? (
                  <View style={styles.previewMeter}>
                    <Badge label={`Light ${Math.round(brightness * 100)}%`} tone="neutral" />
                  </View>
                ) : null}
                {streamState === 'paused' ? (
                  <Text style={styles.previewHint}>Tap the side of your glasses to resume</Text>
                ) : null}
                {busy === 'photo' && fullQuality.progress != null ? (
                  <Text style={styles.previewHint}>
                    Receiving photo · {Math.round(fullQuality.progress * 100)}%
                  </Text>
                ) : null}
                {shownError ? (
                  // Inside the preview, so it's on screen next to the shutter that caused it.
                  <View style={[styles.previewError, { backgroundColor: colors.card }]}>
                    <Notice tone="danger" {...describeError(shownError)} />
                  </View>
                ) : null}
              </View>

              {/* Above the shutter, like the Camera app's modes. */}
              <Segmented
                options={MODES}
                value={mode}
                onChange={(next) => {
                  setMode(next);
                  setActionError(null);
                }}
                // A recording needs the stream; stop it first.
                disabled={recordingSince != null}
              />

              <View style={styles.controls}>
                {mode === 'video' ? (
                  <ControlButton
                    icon="snapshot"
                    label="Snapshot"
                    onPress={takeSnapshot}
                    disabled={!streaming || busy != null}
                    loading={busy === 'snapshot'}
                  />
                ) : (
                  <View style={styles.control} />
                )}
                <Pressable
                  onPress={takePhoto}
                  disabled={!canShoot || busy != null}
                  accessibilityRole="button"
                  accessibilityLabel="Take photo"
                  style={({ pressed }) => [
                    styles.shutter,
                    { borderColor: colors.text },
                    (!canShoot || busy != null) && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={[styles.shutterInner, { backgroundColor: colors.text }]}>
                    {busy === 'photo' ? <ActivityIndicator color={colors.background} /> : null}
                  </View>
                </Pressable>
                {mode === 'video' ? (
                  <ControlButton
                    icon={recordingSince != null ? 'stopRecording' : 'record'}
                    iconColor={colors.danger}
                    label={recordingSince != null ? 'Stop' : 'Record'}
                    onPress={toggleRecording}
                    disabled={recordingSince == null && (!streaming || busy != null)}
                    loading={busy === 'recording'}
                  />
                ) : (
                  <View style={styles.control} />
                )}
              </View>
            </View>
          ) : null}
        </>
      )}

      {shownError && !on ? <Notice tone="danger" {...describeError(shownError)} /> : null}

      {mode === 'video' ? (
        <>
          <Section
            title="Stream"
            footer="Changing these restarts the stream. The glasses may lower the frame rate when the connection is weak, but not below 15 fps."
          >
            <View style={styles.setting}>
              <Text style={[styles.settingLabel, { color: colors.text }]}>Resolution</Text>
              <Segmented options={RESOLUTIONS} value={resolution} onChange={setResolution} />
            </View>
            <View style={styles.setting}>
              <Text style={[styles.settingLabel, { color: colors.text }]}>Frame rate</Text>
              <Segmented options={FRAME_RATES} value={frameRate} onChange={setFrameRate} />
            </View>
            <Row
              icon="microphone"
              title="Sound"
              detail={
                simulator.enabled
                  ? 'Simulated glasses can’t stream sound'
                  : microphone.status === 'granted'
                    ? 'Experimental. Recordings include it.'
                    : 'Needs the microphone permission'
              }
              right={
                <Switch
                  testID="sound-switch"
                  accessibilityLabel="Sound"
                  value={soundOn}
                  disabled={simulator.enabled}
                  onValueChange={async (on) => {
                    if (on && microphone.status !== 'granted') await microphone.request();
                    setSound(on);
                  }}
                  trackColor={{ true: colors.accent }}
                />
              }
            />
          </Section>
          {Platform.OS === 'ios' ? (
            // Android glasses pick the format of photos from the stream themselves.
            <Section
              title="Photos"
              footer="Taken while streaming, at the stream’s photo resolution."
            >
              <View style={styles.setting}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Format</Text>
                <Segmented options={FORMATS} value={format} onChange={setFormat} />
              </View>
            </Section>
          ) : null}
        </>
      ) : (
        <Section
          title="Full-res photo"
          footer="Experimental: the glasses take the photo themselves, at up to 12 MP, and send it over Wi-Fi as a file. The video stream stays off meanwhile."
        >
          <View style={styles.setting}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Resolution</Text>
            <Segmented
              options={PHOTO_RESOLUTIONS}
              value={photoResolution}
              onChange={setPhotoResolution}
            />
          </View>
        </Section>
      )}

      <Section title={`Library · ${media.length}`}>
        {media.length === 0 ? (
          <Text style={[styles.libraryEmpty, { color: colors.textSecondary }]}>
            Photos, snapshots and recordings you take appear here.
          </Text>
        ) : (
          <View style={styles.grid}>
            {media.map((item) => (
              <Thumbnail key={item.uri} item={item} onPress={() => setViewing(item)} />
            ))}
          </View>
        )}
      </Section>

      <MediaViewer item={viewing} onClose={() => setViewing(null)} />
    </Screen>
  );
}

/**
 * Full-quality photos come from `camera.photo`, a separate capability that has to be started and
 * reach `started` before it can capture. Its transfer progress shows how much of the file arrived.
 */
function useFullQualityPhotos(camera: Camera | null) {
  const state = usePhotoState(camera?.photo);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);

  useEffect(() => {
    if (!camera) return;
    const photo = camera.photo;
    const subscriptions = [
      photo.addListener('onTransferProgress', (event) => setProgress(event.fraction)),
      photo.addListener('onError', setError),
    ];
    setError(null);
    photo.start();
    return () => {
      for (const subscription of subscriptions) subscription.remove();
      photo.stop();
      setProgress(null);
    };
  }, [camera]);

  return { state, ready: state === 'started', progress, error };
}

function Thumbnail({ item, onPress }: { item: SavedMedia; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.kind}`}
      style={({ pressed }) => [styles.thumb, pressed && styles.pressed]}
    >
      {item.kind === 'video' ? (
        <View style={[styles.thumbImage, styles.thumbVideo, { backgroundColor: colors.media }]}>
          <Icon name="play" size={22} color="#FFFFFF" />
        </View>
      ) : (
        <Image source={{ uri: item.uri }} style={styles.thumbImage} />
      )}
      {item.kind !== 'photo' ? (
        <View style={styles.thumbTag}>
          <Icon name={item.kind === 'video' ? 'video' : 'snapshot'} size={11} color="#FFFFFF" />
        </View>
      ) : null}
    </Pressable>
  );
}

function RecordingBadge({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.floor((now - since) / 1000);
  const label = `REC ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return <Badge label={label} tone="danger" />;
}

function ControlButton({
  icon,
  iconColor,
  label,
  onPress,
  disabled,
  loading,
}: {
  icon: IconName;
  iconColor?: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.control,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.controlIcon, { backgroundColor: colors.fill }]}>
        {loading ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <Icon name={icon} color={iconColor ?? colors.text} />
        )}
      </View>
      <Text style={[styles.controlLabel, { color: colors.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

function photoBadge(state: PhotoState | null): { label: string; tone: Tone } {
  switch (state) {
    case 'started':
      return { label: 'Ready', tone: 'success' };
    case 'starting':
      return { label: 'Starting', tone: 'warning' };
    default:
      return { label: 'Off', tone: 'neutral' };
  }
}

function streamBadge(state: StreamState | null): { label: string; tone: Tone } {
  switch (state) {
    case 'streaming':
      return { label: 'Live', tone: 'danger' };
    case 'paused':
      return { label: 'Paused', tone: 'accent' };
    case 'starting':
    case 'started':
    case 'waitingForDevice':
      return { label: 'Starting', tone: 'warning' };
    default:
      return { label: 'Off', tone: 'neutral' };
  }
}

/**
 * Whether the app is open. Only `background` counts as closed: iOS reports `inactive` while a
 * system prompt covers the app, and the stream raises one (joining the glasses' Wi-Fi, Local
 * Network access). Stopping the stream there cancels the Wi-Fi join and iOS fails it with "Unable
 * to join the network".
 */
function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state !== 'background'),
    );
    return () => subscription.remove();
  }, []);
  return active;
}

const styles = StyleSheet.create({
  cameraCard: { gap: spacing.l },
  preview: {
    height: 340,
    borderRadius: radius.large,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBadges: {
    position: 'absolute',
    top: spacing.m,
    left: spacing.m,
    flexDirection: 'row',
    gap: spacing.s,
  },
  previewError: {
    position: 'absolute',
    left: spacing.m,
    right: spacing.m,
    bottom: spacing.m,
    borderRadius: radius.medium,
    overflow: 'hidden',
  },
  previewEmpty: { alignItems: 'center', gap: spacing.s, paddingHorizontal: spacing.xl },
  previewEmptyText: { color: '#FFFFFF', fontSize: 15, textAlign: 'center', opacity: 0.8 },
  previewMeter: { position: 'absolute', top: spacing.m, right: spacing.m },
  previewHint: {
    position: 'absolute',
    bottom: spacing.l,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    overflow: 'hidden',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  control: { alignItems: 'center', gap: spacing.xs, width: 72 },
  controlIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  controlLabel: { fontSize: 12, fontWeight: '500' },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    padding: 4,
  },
  shutterInner: { flex: 1, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
  setting: { padding: spacing.l, gap: spacing.s },
  settingLabel: { fontSize: 15, fontWeight: '500' },
  libraryEmpty: { padding: spacing.l, fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', padding: 2 },
  thumb: { width: '33.333%', aspectRatio: 3 / 4, padding: 2 },
  thumbImage: { flex: 1, borderRadius: 6 },
  thumbVideo: { alignItems: 'center', justifyContent: 'center' },
  thumbTag: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    padding: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
});
