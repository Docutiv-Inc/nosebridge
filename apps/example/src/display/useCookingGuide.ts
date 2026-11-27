import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';

import type { Recipe, RecipeStep } from './recipe';

export interface StepTimer {
  /** Seconds left. */
  remaining: number;
  running: boolean;
  done: boolean;
  toggle: () => void;
}

export interface CookingGuide {
  recipe: Recipe;
  index: number;
  step: RecipeStep | undefined;
  /** `true` after the last step. */
  finished: boolean;
  timer: StepTimer | null;
  next: () => void;
  back: () => void;
  goTo: (index: number) => void;
  restart: () => void;
}

/**
 * The state behind the cooking guide: the current step and its timer. It lives on the phone, and
 * both the phone screen and the glasses render from it, so a tap on either one updates both.
 */
export function useCookingGuide(recipe: Recipe): CookingGuide {
  const [index, setIndex] = useState(0);
  const step = recipe.steps[index];
  const [remaining, setRemaining] = useState((step?.minutes ?? 0) * 60);
  const [running, setRunning] = useState(false);

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(next, recipe.steps.length));
      setIndex(clamped);
      setRemaining((recipe.steps[clamped]?.minutes ?? 0) * 60);
      setRunning(false);
    },
    [recipe],
  );

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setRemaining((seconds) => {
        if (seconds <= 1) {
          setRunning(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          return 0;
        }
        return seconds - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running]);

  const toggle = useCallback(() => {
    if (remaining === 0) return;
    setRunning((value) => !value);
  }, [remaining]);

  return {
    recipe,
    index,
    step,
    finished: index >= recipe.steps.length,
    timer: step?.minutes ? { remaining, running, done: remaining === 0, toggle } : null,
    next: () => goTo(index + 1),
    back: () => goTo(index - 1),
    goTo,
    restart: () => goTo(0),
  };
}

/** `9:05` */
export function formatSeconds(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
