import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { type InputEvent, type InputSource, useInputs } from '@nosebridge/inputs';
import { type MotionState, toEulerAngles, useMotion, useMotionSample } from '@nosebridge/motion';
import { type SpeechState, useSpeech, useTranscript } from '@nosebridge/speech';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { describeError } from '@/glasses/errors';
import { useGlasses, type VoiceRequest } from '@/glasses/GlassesProvider';
import {
  Badge,
  Button,
  EmptyState,
  Notice,
  Row,
  radius,
  Screen,
  Section,
  spacing,
  type Tone,
  useColors,
} from '@/ui';

const SUBTITLE =
  'Experimental capabilities. Meta’s SDK runs them in development and beta builds only, not in apps on the App Store or Google Play.';

/**
 * Meta's experimental capabilities, one package each: `@nosebridge/inputs`, `@nosebridge/motion`
 * and `@nosebridge/speech`, plus voice invocations from `@nosebridge/core`.
 *
 * Each one attaches to the shared session only while its switch is on, the way an app would turn
 * them on only when it needs them. They stay on when you switch tabs, so you can drive them from
 * the Simulator tab and come back.
 */
export default function LabsScreen() {
  const { session, sessionState, voice } = useGlasses();
  const connected = session != null && (sessionState === 'started' || sessionState === 'paused');

  return (
    <Screen title="Labs" subtitle={SUBTITLE}>
      {connected ? (
        <>
          <InputsSection session={session} />
          <MotionSection session={session} />
          <SpeechSection session={session} />
        </>
      ) : (
        <EmptyState
          icon="labs"
          title="No glasses connected"
          message="Inputs, motion and speech need a connected pair."
        >
          <Button title="Go to Glasses" variant="secondary" onPress={() => router.navigate('/')} />
        </EmptyState>
      )}
      <VoiceSection voice={voice} />
    </Screen>
  );
}

// MARK: - Inputs

interface LoggedInput {
  id: number;
  event: InputEvent;
}

/**
 * `useInputs(session, onInput)` attaches inputs and calls `onInput` for each swipe, press and
 * gesture. While attached, Back on the glasses comes to the app (`consumeBack`, on by default).
 */
function InputsSection({ session }: { session: DeviceSession }) {
  const colors = useColors();
  const [on, setOn] = useState(false);
  const [log, setLog] = useState<LoggedInput[]>([]);
  const nextId = useRef(0);
  const { state, error } = useInputs(
    session,
    (event) => {
      nextId.current += 1;
      const entry = { id: nextId.current, event };
      setLog((previous) => [entry, ...previous].slice(0, 5));
    },
    { enabled: on },
  );
  const badge = inputsBadge(on ? state : null);

  return (
    <>
      <Section
        title="Buttons and gestures"
        footer="@nosebridge/inputs: touchpad swipes and taps, the capture and action buttons, and Neural Band gestures. While it's on, Back on the glasses comes to the app."
      >
        <Row
          icon="inputs"
          title="Receive input"
          right={
            <Switch
              testID="labs-inputs-switch"
              accessibilityLabel="Receive input"
              value={on}
              onValueChange={setOn}
              trackColor={{ true: colors.accent }}
            />
          }
        />
        {on ? <Row title="Status" right={<Badge label={badge.label} tone={badge.tone} />} /> : null}
        {on && log.length === 0 ? (
          <Row title="Nothing yet" detail="Swipe or press something on the glasses." />
        ) : null}
        {log.map(({ id, event }) => (
          <Row key={id} title={describeInput(event)} detail={SOURCES[event.source]} />
        ))}
      </Section>
      <ErrorNotice error={on ? error : null} />
    </>
  );
}

const SOURCES: Record<InputSource, string> = {
  captouch: 'Touchpad',
  neuralBand: 'Neural Band',
  captureButton: 'Capture button',
  actionButton: 'Action button',
  neuralBandDrag: 'Neural Band drag',
  unknown: 'Unknown source',
};

function describeInput(event: InputEvent): string {
  switch (event.type) {
    case 'nav':
      return `Navigate ${event.direction}`;
    case 'select':
      return 'Select';
    case 'back':
      return 'Back';
    case 'button':
      return 'Action button pressed';
    case 'capture':
      return {
        shortPress: 'Capture pressed',
        hold: 'Capture held',
        doublePress: 'Capture double-pressed',
      }[event.pressType];
    case 'drag':
      return `Drag ${event.action} at ${Math.round(event.x)}, ${Math.round(event.y)}`;
  }
}

function inputsBadge(state: string | null): { label: string; tone: Tone } {
  switch (state) {
    case 'active':
      return { label: 'Receiving', tone: 'success' };
    case 'activating':
      return { label: 'Starting', tone: 'warning' };
    default:
      return { label: 'Off', tone: 'neutral' };
  }
}

// MARK: - Motion

/**
 * `useMotion(session)` attaches and starts the motion sensors; `useMotionSample(motion)` re-renders
 * with each new sample. At 10 samples a second that's fine; for faster rates, handle samples in
 * `useMotionSamples(motion, listener)` without re-rendering.
 */
function MotionSection({ session }: { session: DeviceSession }) {
  const colors = useColors();
  const [on, setOn] = useState(false);
  const { motion, state, error } = useMotion(session, { enabled: on, samplingRate: 10 });
  const sample = useMotionSample(motion);
  const angles = sample?.orientation ? toEulerAngles(sample.orientation) : null;
  const badge = motionBadge(on ? state : null, sample != null);

  return (
    <>
      <Section
        title="Head motion"
        footer="@nosebridge/motion: accelerometer, gyroscope and orientation, 10 times a second here (up to 60)."
      >
        <Row
          icon="motion"
          title="Track head motion"
          right={
            <Switch
              testID="labs-motion-switch"
              accessibilityLabel="Track head motion"
              value={on}
              onValueChange={setOn}
              trackColor={{ true: colors.accent }}
            />
          }
        />
        {on ? <Row title="Status" right={<Badge label={badge.label} tone={badge.tone} />} /> : null}
        {on && angles ? <Horizon pitch={angles.pitch} roll={angles.roll} /> : null}
        {on && angles ? <Row title="Turn" value={degrees(angles.yaw)} /> : null}
        {on && angles ? <Row title="Tilt" value={degrees(angles.pitch)} /> : null}
        {on && angles ? <Row title="Lean" value={degrees(angles.roll)} /> : null}
      </Section>
      <ErrorNotice error={on ? error : null} />
    </>
  );
}

/** An artificial horizon: the line tilts and moves with the wearer's head. */
function Horizon({ pitch, roll }: { pitch: number; roll: number }) {
  const colors = useColors();
  return (
    <View style={styles.horizonFrame}>
      <View style={[styles.horizon, { backgroundColor: colors.fill }]}>
        <View
          style={[
            styles.horizonLine,
            {
              backgroundColor: colors.accent,
              transform: [
                { translateY: Math.max(-40, Math.min(40, pitch)) },
                { rotate: `${-roll}deg` },
              ],
            },
          ]}
        />
      </View>
    </View>
  );
}

function degrees(value: number): string {
  return `${Math.round(value)}°`;
}

function motionBadge(state: MotionState | null, receiving: boolean): { label: string; tone: Tone } {
  switch (state) {
    case 'started':
      return receiving
        ? { label: 'Receiving', tone: 'success' }
        : { label: 'Waiting for samples', tone: 'warning' };
    case 'starting':
      return { label: 'Starting', tone: 'warning' };
    case 'paused':
      return { label: 'Paused', tone: 'neutral' };
    default:
      return { label: 'Off', tone: 'neutral' };
  }
}

// MARK: - Speech

/**
 * `useSpeech(session)` attaches speech recognition, stopped: `speech.start()` listens through the
 * glasses' microphones. `useTranscript(speech)` collects the finished phrases and the one being
 * said.
 */
function SpeechSection({ session }: { session: DeviceSession }) {
  const colors = useColors();
  const [on, setOn] = useState(false);
  const { speech, state, locale, error } = useSpeech(session, { enabled: on });
  const transcript = useTranscript(speech);
  const listening = state === 'started' || state === 'starting';
  const badge = speechBadge(on ? state : null);
  const recent = transcript.final.slice(-3);

  return (
    <>
      <Section
        title="Speech"
        footer={`@nosebridge/speech: recognized on the glasses, so no audio reaches the phone.${locale ? ` Language: ${locale}.` : ''}`}
      >
        <Row
          icon="speech"
          title="Speech recognition"
          right={
            <Switch
              testID="labs-speech-switch"
              accessibilityLabel="Speech recognition"
              value={on}
              onValueChange={setOn}
              trackColor={{ true: colors.accent }}
            />
          }
        />
        {on ? (
          <Row
            title="Status"
            right={
              <View style={styles.inline}>
                <Badge label={badge.label} tone={badge.tone} />
                <Button
                  title={listening ? 'Stop' : 'Listen'}
                  icon={listening ? 'stop' : 'microphone'}
                  size="small"
                  variant={listening ? 'secondary' : 'primary'}
                  disabled={!speech}
                  onPress={() => (listening ? speech?.stop() : speech?.start())}
                />
              </View>
            }
          />
        ) : null}
        {recent.map((result, index) => (
          <Row
            // Phrases are only ever appended, so their position is stable.
            key={`${transcript.final.length - recent.length + index}`}
            title={result.text}
            detail={confidence(result.confidence)}
          />
        ))}
        {on && transcript.partial ? (
          <Row title={`${transcript.partial.text}…`} detail="Still listening" />
        ) : null}
        {on && listening && !transcript.partial && recent.length === 0 ? (
          <Row title="Say something" detail="Speak with the glasses on." />
        ) : null}
      </Section>
      <ErrorNotice error={on ? error : null} />
    </>
  );
}

function confidence(value: number): string | undefined {
  return value >= 0 ? `${Math.round(value * 100)}% sure` : undefined;
}

function speechBadge(state: SpeechState | null): { label: string; tone: Tone } {
  switch (state) {
    case 'started':
      return { label: 'Listening', tone: 'success' };
    case 'starting':
      return { label: 'Starting', tone: 'warning' };
    case 'stopping':
    case 'stopped':
      return { label: 'Not listening', tone: 'neutral' };
    default:
      return { label: 'Off', tone: 'neutral' };
  }
}

// MARK: - Voice invocations

/** "Hey Meta, open Nosebridge". `GlassesProvider` listens and answers; this shows what happened. */
function VoiceSection({
  voice,
}: {
  voice: { state: string | null; lastRequest: VoiceRequest | null };
}) {
  const badge =
    voice.state === 'started'
      ? { label: 'Listening', tone: 'success' as const }
      : voice.state === 'starting'
        ? { label: 'Starting', tone: 'warning' as const }
        : { label: 'Waiting for glasses', tone: 'neutral' as const };
  const last = voice.lastRequest;

  return (
    <Section
      title="Hey Meta"
      footer="Say “Hey Meta, open Nosebridge”. Turn on Voice Invocation for the app in the Wearables Developer Center first. With simulated glasses, use Hey Meta on the Simulator tab."
    >
      <Row
        icon="voice"
        title="Voice invocations"
        right={<Badge label={badge.label} tone={badge.tone} />}
      />
      <Row
        title="Last request"
        value={
          last
            ? `${last.at.toLocaleTimeString()} · ${last.answered == null ? 'Answering' : last.answered ? 'Answered' : 'Not delivered'}`
            : 'None yet'
        }
      />
    </Section>
  );
}

function ErrorNotice({ error }: { error: NosebridgeErrorEvent | null }) {
  return error ? <Notice tone="danger" {...describeError(error)} /> : null;
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  horizonFrame: { padding: spacing.m, alignItems: 'center' },
  horizon: {
    width: 160,
    height: 96,
    borderRadius: radius.medium,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  horizonLine: { width: 240, height: 3, borderRadius: 2 },
});
