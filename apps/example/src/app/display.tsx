import type { NosebridgeErrorEvent } from '@nosebridge/core';
import { type Display, type DisplayState, WearablesDisplay } from '@nosebridge/display';
import { MockDisplayPreview } from '@nosebridge/mock-device';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { PhotosOnGlasses } from '@/display/PhotosOnGlasses';
import { RecipeOnGlasses } from '@/display/RecipeOnGlasses';
import { RECIPE } from '@/display/recipe';
import { formatSeconds, useCookingGuide } from '@/display/useCookingGuide';
import { describeError, toErrorEvent } from '@/glasses/errors';
import { modelName } from '@/glasses/format';
import { useGlasses } from '@/glasses/GlassesProvider';
import { usePhotos } from '@/media/library';
import { useSimulator } from '@/simulator/SimulatorProvider';
import {
  Badge,
  Button,
  EmptyState,
  Icon,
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

/**
 * An MP4 for `display.playVideo()`: `https` only, at most 400 px per side and 70,000 px in total.
 * This one comes from Meta's sample app; use your own in a real app.
 */
const SAMPLE_VIDEO =
  'https://github.com/meta/meta-wearables-dat-android/raw/refs/heads/assets/video_266x150_faststart.mp4';

const SUBTITLE = 'Show your app on Meta Ray-Ban Display glasses.';

type Scene = 'recipe' | 'photos';

const SCENES = [
  { value: 'recipe', label: 'Cooking guide' },
  { value: 'photos', label: 'Photos' },
] as const;

/**
 * The display of Meta Ray-Ban Display glasses with `@nosebridge/display`.
 *
 * `<WearablesDisplay>` attaches the display to the session and keeps its children on the glasses:
 * when this component's state changes, the glasses update. Taps on the glasses call the `onPress`
 * handlers in that content, here on the phone.
 *
 * Nothing reaches the glasses until you turn on "Show on glasses".
 *
 * Prefer imperative code? `useDisplay(session)` gives you the `Display`, and
 * `display.render(<FlexBox>…</FlexBox>)` sends content once.
 */
export default function DisplayScreen() {
  const colors = useColors();
  const { session, sessionState, device } = useGlasses();
  const simulator = useSimulator();
  const photos = usePhotos();
  const guide = useCookingGuide(RECIPE);

  const [scene, setScene] = useState<Scene>('recipe');
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showOnGlasses, setShowOnGlasses] = useState(false);
  const [display, setDisplay] = useState<Display | null>(null);
  const [displayState, setDisplayState] = useState<DisplayState | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const [video, setVideo] = useState<'idle' | 'starting' | 'playing'>('idle');

  const connected = session != null && (sessionState === 'started' || sessionState === 'paused');
  const supportsDisplay = device?.supportsDisplay === true;
  const shownPhoto = Math.min(photoIndex, Math.max(photos.length - 1, 0));
  const stepPhoto = (delta: number) =>
    setPhotoIndex(photos.length ? (shownPhoto + delta + photos.length) % photos.length : 0);

  // A video takes over the display until it ends; the content comes back afterwards.
  useEffect(() => {
    if (!display) {
      setVideo('idle');
      return;
    }
    const subscription = display.addListener('onVideoEvent', (event) => {
      if (event.type === 'started') setVideo('playing');
      else if (event.type === 'error') {
        setVideo('idle');
        setError({ code: event.code, message: event.message });
      } else if (event.type !== 'paused') setVideo('idle');
    });
    return () => subscription.remove();
  }, [display]);

  const playVideo = async () => {
    if (!display) return;
    setError(null);
    setVideo('starting');
    try {
      await display.playVideo(SAMPLE_VIDEO);
    } catch (e) {
      setVideo('idle');
      setError(toErrorEvent(e));
    }
  };

  if (!connected) {
    return (
      <Screen title="Display" subtitle={SUBTITLE}>
        <EmptyState
          icon="display"
          title="No glasses connected"
          message="Connect your glasses first."
        >
          <Button title="Go to Glasses" variant="secondary" onPress={() => router.navigate('/')} />
        </EmptyState>
      </Screen>
    );
  }

  if (!supportsDisplay) {
    return (
      <Screen title="Display" subtitle={SUBTITLE}>
        <EmptyState
          icon="display"
          title="These glasses have no display"
          message={`${device ? modelName(device.type) : 'Your glasses'} can’t show content. This needs Meta Ray-Ban Display glasses.`}
        >
          {simulator.enabled ? (
            <Button
              title="Simulate Meta Ray-Ban Display"
              icon="simulator"
              onPress={() => simulator.enable('metaRayBanDisplay')}
              loading={simulator.busy}
            />
          ) : null}
        </EmptyState>
      </Screen>
    );
  }

  const state = displayBadge(display ? displayState : null, video);

  return (
    <Screen title="Display" subtitle={SUBTITLE}>
      <Section>
        <Row
          icon="display"
          title="Show on glasses"
          detail={showOnGlasses ? undefined : 'Off: the glasses’ display stays as it is.'}
          right={
            <Switch
              testID="display-switch"
              accessibilityLabel="Show on glasses"
              value={showOnGlasses}
              onValueChange={setShowOnGlasses}
              trackColor={{ true: colors.accent }}
            />
          }
        />
        {showOnGlasses ? (
          <Row
            icon="glasses"
            title="Display"
            right={<Badge label={state.label} tone={state.tone} />}
          />
        ) : null}
      </Section>

      <WearablesDisplay
        session={session}
        enabled={showOnGlasses}
        onDisplay={setDisplay}
        onStateChange={setDisplayState}
        onError={setError}
      >
        {scene === 'recipe' ? (
          <RecipeOnGlasses guide={guide} />
        ) : (
          <PhotosOnGlasses
            photos={photos}
            index={shownPhoto}
            onPrevious={() => stepPhoto(-1)}
            onNext={() => stepPhoto(1)}
          />
        )}
      </WearablesDisplay>

      {simulator.enabled ? (
        // Development only: what the simulated glasses show. Tap it like the wearer would.
        <View style={styles.mirror}>
          <View style={[styles.mirrorScreen, { backgroundColor: colors.media }]}>
            <MockDisplayPreview glasses={simulator.glasses} style={StyleSheet.absoluteFill} />
          </View>
          <Text style={[styles.mirrorCaption, { color: colors.textSecondary }]}>
            Simulated display · tap it to interact
          </Text>
        </View>
      ) : null}

      {error ? <Notice tone="danger" {...describeError(error)} /> : null}

      <Segmented
        options={SCENES}
        value={scene}
        onChange={(next) => {
          setScene(next);
          setError(null);
        }}
      />

      {scene === 'recipe' ? <RecipeControls guide={guide} /> : null}
      {scene === 'photos' ? (
        <Section
          title="Photos"
          footer="Photos from the Camera tab. They’re scaled down and sent to the glasses from your phone."
        >
          <Row
            icon="photo"
            title={photos.length ? `Photo ${shownPhoto + 1} of ${photos.length}` : 'No photos yet'}
            detail={photos.length ? undefined : 'Take one on the Camera tab.'}
          />
          {photos.length > 1 ? (
            <View style={styles.pager}>
              <Button
                title="Previous"
                icon="chevronLeft"
                variant="secondary"
                size="small"
                onPress={() => stepPhoto(-1)}
              />
              <Button
                title="Next"
                icon="chevronRight"
                variant="secondary"
                size="small"
                onPress={() => stepPhoto(1)}
              />
            </View>
          ) : null}
        </Section>
      ) : null}

      <Section
        title="Video"
        footer="Videos play full screen on the glasses: MP4 over https, at most 400 px per side. Your content comes back when the video ends."
      >
        <Row
          icon="video"
          title="Sample video"
          detail="266 × 150 MP4"
          right={
            video === 'playing' ? (
              <Button
                title="Stop"
                icon="stop"
                size="small"
                variant="secondary"
                onPress={() => display?.stopVideo()}
              />
            ) : (
              <Button
                title="Play"
                icon="play"
                size="small"
                onPress={playVideo}
                loading={video === 'starting'}
                disabled={displayState !== 'started'}
              />
            )
          }
        />
      </Section>
    </Screen>
  );
}

/** The phone side of the cooking guide: the same state, so either side can move it along. */
function RecipeControls({ guide }: { guide: ReturnType<typeof useCookingGuide> }) {
  const colors = useColors();
  return (
    <Section title={guide.recipe.name} footer="Tap a step to jump to it. The glasses follow.">
      {guide.recipe.steps.map((step, index) => {
        const current = index === guide.index;
        const done = index < guide.index;
        return (
          <Row
            key={step.title}
            icon={done ? 'check' : 'recipe'}
            iconTone={current ? 'accent' : done ? 'success' : 'neutral'}
            title={`${index + 1}. ${step.title}`}
            detail={step.minutes ? `${step.minutes} min timer` : undefined}
            right={
              current && guide.timer ? (
                <Button
                  title={guide.timer.done ? 'Done' : formatSeconds(guide.timer.remaining)}
                  icon={guide.timer.running ? 'pause' : 'timer'}
                  size="small"
                  variant={guide.timer.running ? 'primary' : 'secondary'}
                  onPress={guide.timer.toggle}
                  disabled={guide.timer.done}
                />
              ) : current ? (
                <Icon name="chevronRight" size={16} color={colors.accent} />
              ) : null
            }
            onPress={() => guide.goTo(index)}
          />
        );
      })}
      {guide.finished ? <Row icon="refresh" title="Start over" onPress={guide.restart} /> : null}
    </Section>
  );
}

function displayBadge(
  state: DisplayState | null,
  video: 'idle' | 'starting' | 'playing',
): { label: string; tone: Tone } {
  if (video === 'playing') return { label: 'Playing video', tone: 'accent' };
  switch (state) {
    case 'started':
      return { label: 'Showing', tone: 'success' };
    case 'starting':
      return { label: 'Starting', tone: 'warning' };
    case 'stopping':
    case 'stopped':
    case 'closed':
      return { label: 'Off', tone: 'neutral' };
    default:
      return { label: 'Off', tone: 'neutral' };
  }
}

const styles = StyleSheet.create({
  mirror: { gap: spacing.s, alignItems: 'center' },
  mirrorScreen: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.large,
    overflow: 'hidden',
  },
  mirrorCaption: { fontSize: 13 },
  pager: { flexDirection: 'row', gap: spacing.s, padding: spacing.m, justifyContent: 'flex-end' },
});
