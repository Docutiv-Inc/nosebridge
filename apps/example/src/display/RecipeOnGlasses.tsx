import { Button, ButtonGroup, FlexBox, Icon, Text } from '@nosebridge/display';

import { GlassesHeader } from './GlassesHeader';
import type { CookingGuide, StepTimer } from './useCookingGuide';

/*
 * What the glasses show while cooking, written with the components from `@nosebridge/display`.
 *
 * Content for the glasses is described, not rendered: these components are plain functions of
 * their props and can't use hooks. Keep the state in the phone component (`useCookingGuide`) and
 * pass it down. `onPress` handlers run on the phone when the wearer taps.
 */

export function RecipeOnGlasses({ guide }: { guide: CookingGuide }) {
  const { recipe, step, index, timer } = guide;
  if (guide.finished || !step) return <Finished guide={guide} />;
  const last = index === recipe.steps.length - 1;

  return (
    <FlexBox gap={20} padding={28}>
      <GlassesHeader title={recipe.name} detail={`Step ${index + 1} of ${recipe.steps.length}`} />

      <FlexBox gap={10}>
        <FlexBox direction="row" gap={12} crossAlignment="center">
          <Icon name={step.icon} />
          <Text variant="heading">{step.title}</Text>
        </FlexBox>
        <Text color="secondary">{step.text}</Text>
      </FlexBox>

      {timer ? <TimerCard timer={timer} /> : null}

      <ButtonGroup>
        {index > 0 ? (
          <Button label="Back" variant="secondary" icon="arrowLeft" onPress={guide.back} />
        ) : null}
        {/* `autoFocus` picks the button the wearer lands on. */}
        <Button
          label={last ? 'Finish' : 'Next'}
          icon={last ? 'checkmark' : 'arrowRight'}
          autoFocus
          onPress={guide.next}
        />
      </ButtonGroup>
    </FlexBox>
  );
}

/**
 * Each update replaces the whole screen on the glasses, so this shows whole minutes instead of a
 * ticking clock: the content changes once a minute rather than every second.
 */
function TimerCard({ timer }: { timer: StepTimer }) {
  const minutes = Math.ceil(timer.remaining / 60);
  const readyAt = new Date(Date.now() + timer.remaining * 1000).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    // A tappable card: `onPress` works on any FlexBox, not only on buttons.
    <FlexBox
      direction="row"
      gap={16}
      padding={20}
      background="card"
      crossAlignment="center"
      onPress={timer.toggle}
    >
      <Icon name={timer.done ? 'bell' : 'clock'} />
      <FlexBox gap={4} flexGrow={1}>
        <Text variant="heading">{timer.done ? 'Time’s up' : `${minutes} min`}</Text>
        <Text variant="meta" color="secondary">
          {timer.done
            ? 'On to the next step'
            : timer.running
              ? `Ready at ${readyAt} · Tap to pause`
              : 'Tap to start the timer'}
        </Text>
      </FlexBox>
    </FlexBox>
  );
}

function Finished({ guide }: { guide: CookingGuide }) {
  return (
    <FlexBox gap={16} padding={28} alignment="center" crossAlignment="center">
      <Icon name="checkmarkCircle" />
      <Text variant="heading">Enjoy your meal</Text>
      <Text color="secondary">{guide.recipe.name} is ready.</Text>
      <ButtonGroup>
        <Button label="Start over" icon="twoArrowsClockwise" autoFocus onPress={guide.restart} />
      </ButtonGroup>
    </FlexBox>
  );
}
