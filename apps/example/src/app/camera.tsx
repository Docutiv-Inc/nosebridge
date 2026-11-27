import {
  type Camera,
  type FrameRate,
  type PhotoFormat,
  type PhotoResolution,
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

type PhotoMode = 'stream' | 'full';

const PHOTO_MODES = [
  { value: 'stream', label: 'From the stream' },
  { value: 'full', label: 'Full quality' },
] as const;

const PHOTO_RESOLUTIONS = [
  { value: 'medium', label: '720p' },
  { value: 'large', label: '1080p' },
  { value: 'full', label: '12 MP' },
] as const;

/**
 * The glasses camera with `@nosebridge/camera`: a live preview, photos, snapshots and recordings.
 *
 * `useCamera` attaches the camera to the shared session and starts the stream. Streaming uses
 * the glasses' battery, so this screen only streams while it's on screen and the app is open (or
 * while it's recording).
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
  const [photoMode, setPhotoMode] = useState<PhotoMode>('stream');
  const [photoResolution, setPhotoResolution] = useState<PhotoResolution>('full');
  const [sound, setSound] = useState(false);
  const [recordingSince, setRecordingSince] = useState<number | null>(null);
  // MockDeviceKit doesn't stream audio: with audio on, simulated streams never start.
  const simulator = useSimulator();
  const soundOn = sound && microphone.status === 'granted' && !simulator.enabled;

  // Changing the configuration re-attaches the camera with it. Audio is experimental and needs
  // the microphone permission; recordings include it.
  const { camera, stream, streamState, error } = useCamera(session, {
    enabled: (recordingSince != null || (focused && appActive)) && permission.status === 'granted',
    resolution,
    frameRate,
    audio: soundOn,
  });
  const fullQuality = useFullQualityPhotos(photoMode === 'full' ? camera : null);

  const [busy, setBusy] = useState<'photo' | 'snapshot' | 'recording' | null>(null);
  const [actionError, setActionError] = useState<NosebridgeErrorEvent | null>(null);
  const media = useMedia();
  const [viewing, setViewing] = useState<SavedMedia | null>(null);
  const streaming = streamState === 'streaming';
  // A frame processor (a worklet) measures the light without frames passing through JavaScript.
  const brightness = useBrightness(streaming ? stream : null);
  const canShoot = photoMode === 'full' ? fullQuality.ready : streaming;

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
      if (photoMode === 'full' && camera) {
        // Taken by the glasses at up to 12 MP and sent over as a file. Experimental.
        const photo = await camera.photo.capture({ resolution: photoResolution, quality: 'high' });
        MediaLibrary.add(photo, 'photo');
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

  const status = streamBadge(streamState);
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
        <View style={styles.cameraCard}>
          <View style={[styles.preview, { backgroundColor: colors.media }]}>
            {/* Frames are drawn natively and never pass through JavaScript. */}
            <WearablesCameraView
              stream={stream}
              resizeMode="cover"
              style={StyleSheet.absoluteFill}
            />
            {!streaming && streamState !== 'paused' ? <ActivityIndicator color="#FFFFFF" /> : null}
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
          </View>

          <View style={styles.controls}>
            <ControlButton
              icon="snapshot"
              label="Snapshot"
              onPress={takeSnapshot}
              disabled={!streaming || busy != null}
              loading={busy === 'snapshot'}
            />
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
            <ControlButton
              icon={recordingSince != null ? 'stopRecording' : 'record'}
              iconColor={colors.danger}
              label={recordingSince != null ? 'Stop' : 'Record'}
              onPress={toggleRecording}
              disabled={recordingSince == null && (!streaming || busy != null)}
              loading={busy === 'recording'}
            />
          </View>
        </View>
      )}

      {shownError ? <Notice tone="danger" {...describeError(shownError)} /> : null}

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

      <Section
        title="Photos"
        footer={
          photoMode === 'full'
            ? 'Experimental: the glasses take the photo themselves, at up to 12 MP, and send it over as a file. Works without streaming.'
            : 'Taken while streaming, in a moment.'
        }
      >
        <View style={styles.setting}>
          <Segmented options={PHOTO_MODES} value={photoMode} onChange={setPhotoMode} />
        </View>
        {photoMode === 'full' ? (
          <View style={styles.setting}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Resolution</Text>
            <Segmented
              options={PHOTO_RESOLUTIONS}
              value={photoResolution}
              onChange={setPhotoResolution}
            />
          </View>
        ) : Platform.OS === 'ios' ? (
          // Android glasses pick the format of photos from the stream themselves.
          <View style={styles.setting}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Format</Text>
            <Segmented options={FORMATS} value={format} onChange={setFormat} />
          </View>
        ) : null}
      </Section>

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

  return { ready: state === 'started', progress, error };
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

function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);
  return active;
}

const styles = StyleSheet.create({
  cameraCard: { gap: spacing.l },
  preview: {
    height: 480,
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
