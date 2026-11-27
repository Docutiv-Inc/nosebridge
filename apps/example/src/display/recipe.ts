import type { IconName } from '@nosebridge/display';

export interface RecipeStep {
  title: string;
  text: string;
  /** One of the glasses' built-in icons (`ICON_NAMES`). */
  icon: IconName;
  /** A timer for this step, in minutes. */
  minutes?: number;
}

export interface Recipe {
  name: string;
  steps: RecipeStep[];
}

export const RECIPE: Recipe = {
  name: 'Tomato basil pasta',
  steps: [
    {
      title: 'Boil the water',
      text: 'Bring a large pot of well-salted water to a rolling boil.',
      icon: 'campfire',
    },
    {
      title: 'Cook the pasta',
      text: 'Add 200 g of spaghetti and stir. Cook until just tender.',
      icon: 'forkKnife',
      minutes: 9,
    },
    {
      title: 'Make the sauce',
      text: 'Warm olive oil, add sliced garlic for a minute, then the tomatoes. Simmer.',
      icon: 'dropper',
      minutes: 6,
    },
    {
      title: 'Toss together',
      text: 'Drain, keeping a cup of the water. Toss the pasta with the sauce, adding water as needed.',
      icon: 'twoArrowsClockwise',
    },
    {
      title: 'Serve',
      text: 'Top with torn basil, parmesan and a little more olive oil.',
      icon: 'heart',
    },
  ],
};
