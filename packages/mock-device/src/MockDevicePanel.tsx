import {
  type ChargingState,
  type Device,
  type Permission,
  type PermissionStatus,
  type ThermalLevel,
  useDevice,
  Wearables,
} from '@nosebridge/core';
import { Children, Fragment, isValidElement, type ReactNode, useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useColorScheme,
  View,
  type ViewProps,
} from 'react-native';

import { MockDisplayPreview } from './MockDisplayPreview';
import { mockMotion } from './motionFeeds';
import type { NativeMockGlasses } from './NosebridgeMockDeviceModule';
import NativeModule from './NosebridgeMockDeviceModule';

/** A camera feed the panel offers, for example a bundled clip or one of the phone's cameras. */
export interface MockCameraFeedOption {
  label: string;
  feed: { uri: string } | { phoneCamera: 'front' | 'back' };
}

export interface MockDevicePanelProps extends ViewProps {
  /** The simulated glasses to control, from `MockDeviceKit.pairGlasses()`. */
  glasses: NativeMockGlasses | null;
  /**
   * Camera feeds to choose from. Defaults to the phone's back and front cameras, which need a
   * real phone: pass a video file (`{ uri: 'file://…' }`) to stream on a simulator.
   */
  cameraFeeds?: readonly MockCameraFeedOption[];
  /** Show what Meta Ray-Ban Display glasses are displaying, and tap it. Defaults to `true`. */
  showDisplayPreview?: boolean;
}

const DEFAULT_FEEDS: readonly MockCameraFeedOption[] = [
  { label: 'Back camera', feed: { phoneCamera: 'back' } },
  { label: 'Front camera', feed: { phoneCamera: 'front' } },
];

const BATTERY_LEVELS = [5, 20, 50, 100] as const;

const THERMAL_LEVELS: readonly { value: ThermalLevel; label: string }[] = [
  { value: 'none', label: 'Normal' },
  { value: 'moderate', label: 'Warm' },
  { value: 'severe', label: 'Hot' },
  { value: 'critical', label: 'Critical' },
];

// A minute each: iOS plays a feed once (Android loops it).
const MOTION_FEEDS = [
  { value: 'still', label: 'Still', samples: () => mockMotion.still(60) },
  { value: 'nod', label: 'Nodding', samples: () => mockMotion.nod(60) },
  { value: 'lookAround', label: 'Looking around', samples: () => mockMotion.lookAround(60) },
] as const;

type MotionFeed = (typeof MOTION_FEEDS)[number]['value'];

const PERMISSIONS: readonly { value: Permission; label: string }[] = [
  { value: 'camera', label: 'Camera' },
  { value: 'microphone', label: 'Microphone' },
];

/** What the panel last set on a pair of glasses: the simulator can't report everything back. */
interface GlassesSettings {
  poweredOn?: boolean;
  unfolded?: boolean;
  worn?: boolean;
  battery?: number;
  charging?: boolean;
  thermal?: ThermalLevel;
  feed?: number;
  firmwareUpdate?: boolean;
  appUpdate?: boolean;
  motion?: MotionFeed;
}

// Kept outside the component so the panel shows the same values after it remounts.
const glassesSettings = new Map<string, GlassesSettings>();
const permissionSettings = new Map<string, PermissionStatus>();

/**
 * Controls for simulated glasses: power, hinges, wearing, battery, temperature, the touchpad, the
 * camera feed, full-quality photo failures, buttons and gestures, motion, speech, "Hey Meta",
 * permissions and update requirements, plus a preview of Meta Ray-Ban Display glasses. Drop it
 * into a development screen; it isn't scrollable, so wrap it in a `ScrollView`.
 *
 * Development only: keep it out of production builds.
 */
export function MockDevicePanel({
  glasses,
  cameraFeeds = DEFAULT_FEEDS,
  showDisplayPreview = true,
  style,
  ...props
}: MockDevicePanelProps) {
  const colors = useColors();
  return (
    <View {...props} style={[styles.panel, style]}>
      {glasses ? (
        <GlassesControls
          key={glasses.deviceId}
          glasses={glasses}
          cameraFeeds={cameraFeeds}
          showDisplayPreview={showDisplayPreview}
        />
      ) : (
        <Text style={[styles.empty, { color: colors.secondary }]}>
          No simulated glasses. Call MockDeviceKit.pairGlasses() to add a pair.
        </Text>
      )}
    </View>
  );
}

function GlassesControls({
  glasses,
  cameraFeeds,
  showDisplayPreview,
}: {
  glasses: NativeMockGlasses;
  cameraFeeds: readonly MockCameraFeedOption[];
  showDisplayPreview: boolean;
}) {
  const colors = useColors();
  const device = useDevice(glasses.deviceId);
  const [settings, setSettings] = useState<GlassesSettings>(
    () => glassesSettings.get(glasses.deviceId) ?? {},
  );
  const update = (patch: GlassesSettings) => {
    const next = { ...settings, ...patch };
    glassesSettings.set(glasses.deviceId, next);
    setSettings(next);
  };

  // Prefer what the SDK reports for the device; fall back to what the panel set last.
  const poweredOn = device != null || (settings.poweredOn ?? false);
  const unfolded = device ? device.hingeState !== 'closed' : (settings.unfolded ?? false);
  const worn = device ? device.donState === 'donned' : (settings.worn ?? false);
  const battery = device?.batteryLevel ?? settings.battery;
  const charging = device ? device.chargingState === 'charging' : (settings.charging ?? false);
  const thermal =
    device && device.thermalLevel !== 'unknown' ? device.thermalLevel : settings.thermal;

  return (
    <>
      <Section>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            {device?.name ?? 'Simulated glasses'}
          </Text>
          <Text style={[styles.detail, { color: colors.secondary }]} testID="mock-panel-status">
            {describe(device)}
          </Text>
        </View>
      </Section>

      <Section title="Hardware" footer="Glasses only show up when they're on and unfolded.">
        <ToggleRow
          title="Powered on"
          testID="mock-panel-power"
          value={poweredOn}
          onChange={(on) => {
            on ? glasses.powerOn() : glasses.powerOff();
            update({ poweredOn: on });
          }}
        />
        <ToggleRow
          title="Unfolded"
          testID="mock-panel-unfolded"
          value={unfolded}
          onChange={(on) => {
            on ? glasses.unfold() : glasses.fold();
            update({ unfolded: on });
          }}
        />
        <ToggleRow
          title="Wearing"
          testID="mock-panel-worn"
          value={worn}
          onChange={(on) => {
            on ? glasses.don() : glasses.doff();
            update({ worn: on });
          }}
        />
      </Section>

      <Section title="Battery">
        <Segmented
          testID="mock-panel-battery"
          options={BATTERY_LEVELS.map((level) => ({ value: level, label: `${level}%` }))}
          value={battery}
          onChange={(level) => {
            glasses.setBatteryLevel(level);
            update({ battery: level });
          }}
        />
        <ToggleRow
          title="Charging"
          testID="mock-panel-charging"
          value={charging}
          onChange={(on) => {
            const state: ChargingState = on ? 'charging' : 'notCharging';
            glasses.setChargingState(state);
            update({ charging: on });
          }}
        />
      </Section>

      <Section title="Temperature" footer="Hot glasses limit or stop the camera.">
        <Segmented
          testID="mock-panel-thermal"
          options={THERMAL_LEVELS}
          value={thermal}
          onChange={(level) => {
            glasses.setThermalLevel(level);
            update({ thermal: level });
          }}
        />
      </Section>

      <Section title="Touchpad" footer="A tap pauses the camera stream; another tap resumes it.">
        <View style={styles.buttons}>
          <PanelButton title="Tap" testID="mock-panel-tap" onPress={() => glasses.tap()} />
          <PanelButton
            title="Tap and hold"
            testID="mock-panel-tap-hold"
            onPress={() => glasses.tapAndHold()}
          />
        </View>
      </Section>

      {cameraFeeds.length > 0 ? (
        <Section title="Camera feed">
          <Segmented
            testID="mock-panel-feed"
            options={cameraFeeds.map((option, index) => ({ value: index, label: option.label }))}
            value={settings.feed}
            onChange={(index) => {
              const feed = cameraFeeds[index]?.feed;
              if (!feed) return;
              if ('uri' in feed) glasses.setCameraFeedFile(feed.uri);
              else glasses.setCameraFeedPhoneCamera(feed.phoneCamera);
              update({ feed: index });
            }}
          />
        </Section>
      ) : null}

      <Section
        title="Full-quality photos"
        footer="Experimental (camera.photo). The next capture fails with PHOTO_CAPTURE_FAILED."
      >
        <View style={styles.buttons}>
          <PanelButton
            title="Fail the next photo"
            testID="mock-panel-photo-failure"
            onPress={() => glasses.simulatePhotoCaptureFailure()}
          />
        </View>
      </Section>

      <Section
        title="Buttons and gestures"
        footer="Experimental (@nosebridge/inputs): delivered to the app's Inputs, from the touchpad unless noted."
      >
        <View style={styles.buttons}>
          {(['up', 'down', 'left', 'right'] as const).map((direction) => (
            <PanelButton
              key={direction}
              title={ARROWS[direction]}
              accessibilityLabel={`Swipe ${direction}`}
              testID={`mock-panel-nav-${direction}`}
              onPress={() => glasses.simulateNav(direction)}
            />
          ))}
        </View>
        <View style={styles.buttons}>
          <PanelButton
            title="Select"
            testID="mock-panel-select"
            onPress={() => glasses.simulateSelect()}
          />
          <PanelButton
            title="Back"
            testID="mock-panel-back"
            onPress={() => glasses.simulateBack()}
          />
          <PanelButton
            title="Action"
            accessibilityLabel="Action button"
            testID="mock-panel-action-button"
            onPress={() => glasses.simulateButton()}
          />
        </View>
        <View style={styles.buttons}>
          <PanelButton
            title="Capture"
            accessibilityLabel="Press capture button"
            testID="mock-panel-capture-shortPress"
            onPress={() => glasses.simulateCapture('shortPress')}
          />
          <PanelButton
            title="Hold"
            accessibilityLabel="Hold capture button"
            testID="mock-panel-capture-hold"
            onPress={() => glasses.simulateCapture('hold')}
          />
          <PanelButton
            title="Double"
            accessibilityLabel="Double-press capture button"
            testID="mock-panel-capture-doublePress"
            onPress={() => glasses.simulateCapture('doublePress')}
          />
        </View>
      </Section>

      <Section
        title="Motion"
        footer="Experimental (@nosebridge/motion): played to the app's Motion. Pick one before the app starts motion; a new choice applies the next time it starts."
      >
        <Segmented
          testID="mock-panel-motion"
          options={MOTION_FEEDS}
          value={settings.motion}
          onChange={(value) => {
            const feed = MOTION_FEEDS.find((option) => option.value === value);
            if (!feed) return;
            glasses.setMotionFeed(feed.samples(), true);
            update({ motion: value });
          }}
        />
      </Section>

      <SpeechControls glasses={glasses} />

      <VoiceControls glasses={glasses} />

      <Section
        title="Permissions"
        footer="What Meta AI reports now, and how the person answers when the app asks."
      >
        {PERMISSIONS.map(({ value, label }) => (
          <PermissionControls key={value} permission={value} label={label} />
        ))}
      </Section>

      <Section title="Updates">
        <ToggleRow
          title="Glasses need an update"
          detail="Firmware too old for the SDK"
          testID="mock-panel-firmware-update"
          value={settings.firmwareUpdate ?? false}
          onChange={(on) => {
            glasses.setFirmwareUpdateRequired(on);
            update({ firmwareUpdate: on });
          }}
        />
        <ToggleRow
          title="Glasses app needs an update"
          detail="Sessions fail with DAT_APP_UPDATE_REQUIRED"
          testID="mock-panel-app-update"
          value={settings.appUpdate ?? false}
          onChange={(on) => {
            glasses.setDATAppUpdateRequired(on);
            update({ appUpdate: on });
          }}
        />
      </Section>

      {showDisplayPreview && device?.supportsDisplay ? (
        <Section title="Display" footer="What the glasses show. Tap it to tap the glasses.">
          <View style={styles.previewFrame}>
            <MockDisplayPreview glasses={glasses} style={styles.preview} />
          </View>
        </Section>
      ) : null}
    </>
  );
}

const ARROWS = { up: '↑', down: '↓', left: '←', right: '→' } as const;

let lastPhrase = 'What am I looking at?';

function SpeechControls({ glasses }: { glasses: NativeMockGlasses }) {
  const colors = useColors();
  const [phrase, setPhrase] = useState(lastPhrase);
  const say = (isFinal: boolean) => glasses.simulateTranscription(phrase, isFinal, 0.95);
  return (
    <Section
      title="Speech"
      footer="Experimental (@nosebridge/speech): heard while the app's Speech is listening. A partial result is replaced by the next one; a final one ends the phrase."
    >
      <TextInput
        testID="mock-panel-speech-text"
        accessibilityLabel="Phrase"
        value={phrase}
        onChangeText={(text) => {
          lastPhrase = text;
          setPhrase(text);
        }}
        placeholder="Something to say"
        placeholderTextColor={colors.secondary}
        style={[styles.input, { color: colors.text }]}
      />
      <View style={styles.buttons}>
        <PanelButton
          title="Partial"
          testID="mock-panel-speech-partial"
          onPress={() => say(false)}
        />
        <PanelButton title="Final" testID="mock-panel-speech-final" onPress={() => say(true)} />
        <PanelButton
          title="End"
          accessibilityLabel="End listening"
          testID="mock-panel-speech-end"
          onPress={() => glasses.simulateSpeechCompletion()}
        />
      </View>
    </Section>
  );
}

function VoiceControls({ glasses }: { glasses: NativeMockGlasses }) {
  const colors = useColors();
  const [result, setResult] = useState<string | null>(null);
  return (
    <Section
      title="Hey Meta"
      footer="Experimental: a voice invocation, delivered to the app's voice invocations stream."
    >
      <View style={styles.buttons}>
        <PanelButton
          title="Hey Meta, open the app"
          testID="mock-panel-voice-launch"
          onPress={() => {
            const id = glasses.simulateLaunchAppAction();
            setResult(id ? 'Sent' : 'No app is listening for voice invocations');
          }}
        />
      </View>
      {result ? (
        <Text
          testID="mock-panel-voice-status"
          style={[styles.detail, styles.result, { color: colors.secondary }]}
        >
          {result}
        </Text>
      ) : null}
    </Section>
  );
}

function PermissionControls({ permission, label }: { permission: Permission; label: string }) {
  const colors = useColors();
  const statusKey = `${permission}:status`;
  const requestKey = `${permission}:request`;
  const [status, setStatus] = useState(permissionSettings.get(statusKey));
  const [request, setRequest] = useState(permissionSettings.get(requestKey) ?? 'granted');

  useEffect(() => {
    if (status) return;
    // The current status is readable; what the person answers next isn't, so that one starts
    // at "Allowed", MockDeviceKit's default.
    Wearables.checkPermissionStatus(permission).then(setStatus, () => {});
  }, [permission, status]);

  const options: readonly { value: PermissionStatus; label: string }[] = [
    { value: 'granted', label: 'Allowed' },
    { value: 'denied', label: 'Not allowed' },
  ];
  return (
    <View style={styles.permission}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.detail, { color: colors.secondary }]}>Now</Text>
      <Segmented
        testID={`mock-panel-${permission}-status`}
        options={options}
        value={status}
        inset={false}
        onChange={(next) => {
          NativeModule.setPermissionStatus(permission, next);
          permissionSettings.set(statusKey, next);
          setStatus(next);
        }}
      />
      <Text style={[styles.detail, { color: colors.secondary }]}>When asked</Text>
      <Segmented
        testID={`mock-panel-${permission}-request`}
        options={options}
        value={request}
        inset={false}
        onChange={(next) => {
          NativeModule.setPermissionRequestResult(permission, next);
          permissionSettings.set(requestKey, next);
          setRequest(next);
        }}
      />
    </View>
  );
}

/** "Connected · 82% · Worn", or why the glasses aren't visible to the SDK. */
function describe(device: Device | null): string {
  if (!device) return 'Not visible: powered off or folded';
  const parts: string[] = [device.linkState === 'connected' ? 'Connected' : device.linkState];
  if (device.batteryLevel != null) parts.push(`${device.batteryLevel}%`);
  if (device.chargingState === 'charging') parts.push('Charging');
  parts.push(device.donState === 'donned' ? 'Worn' : 'Not worn');
  return parts.join(' · ');
}

// MARK: - Building blocks

function Section({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
}) {
  const colors = useColors();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={styles.section}>
      {title ? (
        <Text style={[styles.sectionTitle, { color: colors.secondary }]}>{title}</Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.card }]}>
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 ? (
              <View style={[styles.separator, { backgroundColor: colors.separator }]} />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? <Text style={[styles.footer, { color: colors.secondary }]}>{footer}</Text> : null}
    </View>
  );
}

function ToggleRow({
  title,
  detail,
  value,
  onChange,
  testID,
}: {
  title: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={[styles.label, { color: colors.text }]}>{title}</Text>
        {detail ? <Text style={[styles.detail, { color: colors.secondary }]}>{detail}</Text> : null}
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={title}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent }}
      />
    </View>
  );
}

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  testID,
  inset = true,
}: {
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T) => void;
  testID: string;
  inset?: boolean;
}) {
  const colors = useColors();
  return (
    <View
      testID={testID}
      style={[styles.segmented, inset && styles.inset, { backgroundColor: colors.track }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            testID={`${testID}-${option.value}`}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && { backgroundColor: colors.selected }]}
          >
            <Text
              numberOfLines={1}
              style={[styles.segmentLabel, { color: colors.text }, selected && styles.bold]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function PanelButton({
  title,
  onPress,
  testID,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  testID: string;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.track, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={[styles.buttonLabel, { color: colors.accent }]}>{title}</Text>
    </Pressable>
  );
}

function useColors() {
  return useColorScheme() === 'dark' ? DARK : LIGHT;
}

const LIGHT = {
  text: '#0D0E14',
  secondary: '#6A6E7E',
  card: '#FFFFFF',
  separator: 'rgba(60, 60, 67, 0.14)',
  track: '#EBECF2',
  selected: '#FFFFFF',
  accent: '#4F5BFF',
};

const DARK: typeof LIGHT = {
  text: '#F4F5F9',
  secondary: '#9599A8',
  card: '#17181E',
  separator: 'rgba(255, 255, 255, 0.09)',
  track: '#23252D',
  selected: '#3A3D48',
  accent: '#7C83FF',
};

const styles = StyleSheet.create({
  panel: { gap: 24 },
  empty: { fontSize: 15, padding: 16, textAlign: 'center' },
  section: { gap: 6 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: 16,
  },
  card: { borderRadius: 20, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  footer: { fontSize: 13, lineHeight: 18, marginHorizontal: 16 },
  header: { padding: 16, gap: 2 },
  title: { fontSize: 17, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  rowText: { flex: 1, gap: 2 },
  label: { fontSize: 16 },
  detail: { fontSize: 13 },
  bold: { fontWeight: '600' },
  segmented: { flexDirection: 'row', borderRadius: 9, padding: 2 },
  inset: { marginHorizontal: 16, marginVertical: 10 },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    minHeight: 32,
    paddingHorizontal: 4,
  },
  segmentLabel: { fontSize: 13 },
  permission: { paddingHorizontal: 16, paddingVertical: 10, gap: 6 },
  buttons: { flexDirection: 'row', gap: 8, padding: 12 },
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    borderRadius: 10,
  },
  buttonLabel: { fontSize: 15, fontWeight: '600' },
  input: { fontSize: 16, minHeight: 48, paddingHorizontal: 16 },
  result: { paddingHorizontal: 16, paddingBottom: 12 },
  previewFrame: { padding: 12, alignItems: 'center' },
  // The display is 600×600 and transparent: give it a square and a dark backdrop.
  preview: { width: '100%', aspectRatio: 1, backgroundColor: '#000000', borderRadius: 8 },
});
