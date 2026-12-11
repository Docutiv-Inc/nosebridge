import { type Device, type NosebridgeErrorEvent, Wearables } from '@nosebridge/core';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { describeError, toErrorEvent } from '@/glasses/errors';
import {
  batteryText,
  hingesText,
  linkStateBadge,
  modelName,
  permissionBadge,
  registrationBadge,
  sessionBadge,
  thermalText,
  wornText,
} from '@/glasses/format';
import { useGlasses } from '@/glasses/GlassesProvider';
import { usePermission } from '@/glasses/usePermission';
import { SIMULATOR_AVAILABLE, useSimulator } from '@/simulator/SimulatorProvider';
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
  spacing,
  useColors,
} from '@/ui';

/**
 * Connecting glasses: registration with Meta AI, the linked devices, the shared session and
 * permissions. All of it comes from `@nosebridge/core`; see `GlassesProvider` for the setup.
 */
export default function GlassesScreen() {
  const { initialization, registration, devices, device } = useGlasses();
  const registered = registration === 'registered';
  // The session's glasses, or else the first linked pair, so there's always something to show.
  const shown = device ?? devices.find((d) => d.linkState === 'connected') ?? devices[0];

  return (
    <Screen title="Glasses" subtitle="Your Meta glasses and how this app connects to them.">
      {initialization && !initialization.initialized ? (
        <Notice
          tone="danger"
          title="The Wearables SDK didn’t start"
          message={`${initialization.errorMessage ?? 'Unknown error'} (${initialization.errorCode})`}
        />
      ) : null}

      {!registered ? <ConnectCard /> : shown ? <DeviceCard device={shown} /> : <SearchingCard />}

      {registered ? (
        <>
          <SessionSection />
          <DeviceChoiceSection />
          <PermissionsSection />
          <MetaAISection />
        </>
      ) : null}
    </Screen>
  );
}

/** Not registered yet: the app connects to glasses through the Meta AI app. */
function ConnectCard() {
  const { registration } = useGlasses();
  const simulator = useSimulator();
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);

  const connect = async () => {
    setError(null);
    try {
      // Opens Meta AI, where the person confirms. The registration state changes to `registered`
      // when they come back.
      await Wearables.startRegistration();
    } catch (e) {
      setError(toErrorEvent(e));
    }
  };

  return (
    <>
      <EmptyState
        icon="glasses"
        title="Connect your glasses"
        message="Works with Ray-Ban Meta, Oakley Meta and Meta Ray-Ban Display. You’ll confirm in the Meta AI app."
      >
        <Button
          title="Connect with Meta AI"
          icon="link"
          onPress={connect}
          loading={registration === 'registering'}
          disabled={registration === 'unavailable'}
        />
        {SIMULATOR_AVAILABLE ? (
          <Button
            title="Use simulated glasses"
            icon="simulator"
            variant="secondary"
            onPress={() => simulator.enable()}
            loading={simulator.busy}
          />
        ) : null}
      </EmptyState>
      {error ? <Notice tone="danger" {...describeError(error)} /> : null}
    </>
  );
}

function SearchingCard() {
  return (
    <EmptyState
      icon="glasses"
      title="Looking for your glasses"
      message="Turn them on, unfold them and keep them close to your phone. They also need to be paired in the Meta AI app."
    />
  );
}

/** A live view of one pair: `useDevices()` updates as battery, wear and hinge states change. */
function DeviceCard({ device }: { device: Device }) {
  const colors = useColors();
  const link = linkStateBadge(device.linkState);
  return (
    <View
      style={[styles.deviceCard, { backgroundColor: colors.card, borderColor: colors.separator }]}
    >
      <View style={styles.deviceHeader}>
        <View style={[styles.deviceIcon, { backgroundColor: colors.accentSoft }]}>
          <Icon name="glasses" size={30} color={colors.accent} />
        </View>
        <View style={styles.deviceTitle}>
          <Text style={[styles.deviceName, { color: colors.text }]} numberOfLines={2}>
            {device.name}
          </Text>
          <Text style={[styles.deviceModel, { color: colors.textSecondary }]}>
            {modelName(device.type)}
            {device.firmwareVersion ? ` · ${device.firmwareVersion}` : ''}
          </Text>
        </View>
        <Badge label={link.label} tone={link.tone} />
      </View>

      <View style={styles.stats}>
        <Stat
          icon={device.chargingState === 'charging' ? 'charging' : 'battery'}
          label="Battery"
          value={batteryText(device)}
        />
        <Stat icon="worn" label="Wearing" value={wornText(device)} />
        <Stat icon="hinges" label="Hinges" value={hingesText(device)} />
        <Stat icon="thermometer" label="Temperature" value={thermalText(device.thermalLevel)} />
      </View>

      {device.compatibility === 'deviceUpdateRequired' ? (
        <Notice
          title="Update your glasses"
          message="This app needs newer glasses software."
          action={{ label: 'Update in Meta AI', onPress: () => Wearables.openFirmwareUpdate() }}
        />
      ) : null}
      {device.compatibility === 'sdkUpdateRequired' ? (
        <Notice title="Update this app" message="Your glasses need a newer version of this app." />
      ) : null}
    </View>
  );
}

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={[styles.stat, { backgroundColor: colors.fill }]}>
      <Icon name={icon} size={18} color={colors.textSecondary} />
      <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

/** The shared session: its state, pausing, and letting go of the glasses. */
function SessionSection() {
  const colors = useColors();
  const { session, sessionState, sessionError, connectionEnabled, setConnectionEnabled } =
    useGlasses();
  const badge = sessionBadge(sessionState);
  return (
    <>
      <Section
        title="Session"
        footer="The camera and the display attach to this session. Pausing it pauses them too."
      >
        <Row icon="link" title="Session" right={<Badge label={badge.label} tone={badge.tone} />} />
        <Row
          icon="power"
          title="Stay connected"
          detail="Turn off to free your glasses for other apps."
          right={
            <Switch
              value={connectionEnabled}
              onValueChange={setConnectionEnabled}
              trackColor={{ true: colors.accent }}
            />
          }
        />
        {sessionState === 'started' ? (
          <Row icon="pause" title="Pause session" onPress={() => session?.pause()} />
        ) : null}
        {sessionState === 'paused' ? (
          <Row icon="play" title="Resume session" onPress={() => session?.resume()} />
        ) : null}
      </Section>
      {sessionError ? <Notice tone="danger" {...describeError(sessionError)} /> : null}
    </>
  );
}

/** Device selectors: `auto` follows whichever pair is connected; `specific` sticks to one. */
function DeviceChoiceSection() {
  const colors = useColors();
  const { devices, selector, setSelector } = useGlasses();
  if (devices.length === 0) return null;
  const check = <Icon name="check" size={18} color={colors.accent} />;
  return (
    <Section title="Use these glasses">
      <Row
        icon="sparkles"
        title="Automatic"
        detail="Whichever pair is connected"
        right={selector.type === 'auto' ? check : null}
        onPress={() => setSelector({ type: 'auto' })}
      />
      {devices.map((device) => (
        <Row
          key={device.id}
          icon="glasses"
          iconTone={device.linkState === 'connected' ? 'success' : 'neutral'}
          title={device.name}
          detail={`${modelName(device.type)} · ${linkStateBadge(device.linkState).label}`}
          right={selector.type === 'specific' && selector.deviceId === device.id ? check : null}
          onPress={() => setSelector({ type: 'specific', deviceId: device.id })}
        />
      ))}
    </Section>
  );
}

function PermissionsSection() {
  const camera = usePermission('camera');
  const microphone = usePermission('microphone');
  const error = camera.error ?? microphone.error;
  return (
    <>
      <Section
        title="Permissions"
        footer="Glasses permissions are granted per app in Meta AI, not in your phone’s settings."
      >
        <PermissionRow icon="camera" title="Camera" permission={camera} />
        <PermissionRow icon="microphone" title="Microphone" permission={microphone} />
      </Section>
      {error ? <Notice tone="warning" {...describeError(error)} /> : null}
    </>
  );
}

function PermissionRow({
  icon,
  title,
  permission,
}: {
  icon: IconName;
  title: string;
  permission: ReturnType<typeof usePermission>;
}) {
  const badge = permissionBadge(permission.status);
  return (
    <Row
      icon={icon}
      title={title}
      right={
        permission.status === 'granted' ? (
          <Badge label={badge.label} tone={badge.tone} />
        ) : (
          <Button
            title="Allow"
            size="small"
            onPress={permission.request}
            loading={permission.requesting}
          />
        )
      }
    />
  );
}

function MetaAISection() {
  const { registration } = useGlasses();
  const badge = registrationBadge(registration);
  const disconnect = () => {
    Alert.alert(
      'Disconnect from Meta AI?',
      'This app will stop using your glasses until you connect again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          // Opens Meta AI to confirm. Every session stops.
          onPress: () => Wearables.startUnregistration().catch(() => {}),
        },
      ],
    );
  };
  return (
    <Section title="Meta AI">
      <Row icon="shield" title="This app" right={<Badge label={badge.label} tone={badge.tone} />} />
      <Row icon="close" iconTone="danger" title="Disconnect" destructive onPress={disconnect} />
    </Section>
  );
}

const styles = StyleSheet.create({
  deviceCard: {
    borderRadius: radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.l,
    gap: spacing.l,
  },
  deviceHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  deviceIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceTitle: { flex: 1, gap: 2 },
  deviceName: { fontSize: 20, fontWeight: '700' },
  deviceModel: { fontSize: 14 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  stat: { flexBasis: '48%', flexGrow: 1, borderRadius: radius.medium, padding: spacing.m, gap: 4 },
  statLabel: { fontSize: 13 },
  statValue: { fontSize: 17, fontWeight: '600' },
});
