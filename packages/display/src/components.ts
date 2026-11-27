import type { ReactNode } from 'react';

import type { IconName } from './icons';
import type {
  Alignment,
  ButtonGroupAlignment,
  ButtonVariant,
  CornerRadius,
  Direction,
  FlexBoxBackground,
  IconVariant,
  ImageSize,
  ImageSource,
  TextColor,
  TextVariant,
} from './types';

/*
 * Glasses display components. They describe content for the glasses and render nothing on the
 * phone: pass them to `<WearablesDisplay>`, `useDisplayContent` or `display.render()`.
 *
 * Your own function components can compose them, but hooks must live in the phone component that
 * renders `<WearablesDisplay>`: display content is a snapshot, not a React tree on the glasses.
 */

/** Flex sizing shared by every component. */
export interface FlexItemProps {
  flexGrow?: number;
  flexShrink?: number;
  /** Overrides the parent's `crossAlignment` for this child. */
  alignSelf?: Alignment;
}

export interface FlexBoxProps extends FlexItemProps {
  /** Defaults to `column`. */
  direction?: Direction;
  /** Space between children, in dp. */
  gap?: number;
  /** Main-axis placement of children. Defaults to `start`. */
  alignment?: Alignment;
  /** Cross-axis placement of children. Defaults to `start`. */
  crossAlignment?: Alignment;
  /** Wrap children onto new lines. */
  wrap?: boolean;
  /** Padding in dp. The more specific props win. */
  padding?: number;
  paddingHorizontal?: number;
  paddingVertical?: number;
  paddingTop?: number;
  paddingBottom?: number;
  paddingStart?: number;
  paddingEnd?: number;
  background?: FlexBoxBackground;
  /** Makes the whole box tappable. */
  onPress?: () => void;
  /** Stable identifier for the tap target. Defaults to its position in the tree. */
  id?: string;
  children?: ReactNode;
}

/** Layout container. Every screen starts with one. */
export function FlexBox(_props: FlexBoxProps): null {
  return null;
}

export interface TextProps extends FlexItemProps {
  /** Strings and numbers only. */
  children?: ReactNode;
  /** Defaults to `body`. */
  variant?: TextVariant;
  /** Defaults to `primary`. */
  color?: TextColor;
}

export function Text(_props: TextProps): null {
  return null;
}

export interface ImageProps extends FlexItemProps {
  source: ImageSource;
  /** Defaults to `fill`. */
  size?: ImageSize;
  /** Defaults to `none`. */
  cornerRadius?: CornerRadius;
}

export function Image(_props: ImageProps): null {
  return null;
}

export interface IconProps extends FlexItemProps {
  name: IconName;
  /** Defaults to `filled`. */
  variant?: IconVariant;
}

export function Icon(_props: IconProps): null {
  return null;
}

export interface ButtonProps extends FlexItemProps {
  label: string;
  /** Defaults to `primary`. */
  variant?: ButtonVariant;
  icon?: IconName;
  onPress?: () => void;
  /** Focus this button when the screen appears. */
  autoFocus?: boolean;
  /** Stable identifier for the tap target. Defaults to its position in the tree. */
  id?: string;
}

export function Button(_props: ButtonProps): null {
  return null;
}

export interface ButtonGroupProps extends FlexItemProps {
  /** Defaults to `center`. */
  alignment?: ButtonGroupAlignment;
  /** `Button`s only. */
  children?: ReactNode;
}

/** A row of buttons rendered as one control. */
export function ButtonGroup(_props: ButtonGroupProps): null {
  return null;
}
