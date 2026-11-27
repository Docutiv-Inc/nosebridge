import { Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Image as RNImage } from 'react-native';

import {
  Button,
  ButtonGroup,
  type ButtonGroupProps,
  type ButtonProps,
  FlexBox,
  type FlexBoxProps,
  type FlexItemProps,
  Icon,
  type IconProps,
  Image,
  type ImageProps,
  Text,
  type TextProps,
} from './components';
import { ICON_NAMES } from './icons';
import type { ImageSource } from './types';

/*
 * The wire format sent to native code. Both platforms build the SDK's view tree from it.
 */

interface FlexItemNode {
  flexGrow?: number;
  flexShrink?: number;
  alignSelf?: string;
}

export interface FlexBoxNode extends FlexItemNode {
  type: 'flexBox';
  direction: string;
  gap: number;
  alignment: string;
  crossAlignment: string;
  wrap: boolean;
  padding: { top: number; bottom: number; start: number; end: number };
  background: string;
  pressId?: string;
  children: DisplayNode[];
}

export interface TextNode extends FlexItemNode {
  type: 'text';
  content: string;
  variant: string;
  color: string;
}

export interface ImageNode extends FlexItemNode {
  type: 'image';
  uri: string;
  /** Load on the phone and send the pixels, instead of letting the SDK fetch `uri`. */
  inline: boolean;
  size: string;
  cornerRadius: string;
}

export interface IconNode extends FlexItemNode {
  type: 'icon';
  name: string;
  variant: string;
}

export interface ButtonNode extends FlexItemNode {
  type: 'button';
  label: string;
  variant: string;
  icon?: string;
  pressId?: string;
  autoFocus: boolean;
}

export interface ButtonGroupNode extends FlexItemNode {
  type: 'buttonGroup';
  alignment: string;
  buttons: ButtonNode[];
}

export type DisplayNode =
  | FlexBoxNode
  | TextNode
  | ImageNode
  | IconNode
  | ButtonNode
  | ButtonGroupNode;

export interface SerializedContent {
  root: FlexBoxNode;
  /** Tap handlers by `pressId`. */
  handlers: Map<string, () => void>;
}

const ICONS = new Set<string>(ICON_NAMES);

/** Thrown for content the glasses can't show. Code `INVALID_CONTENT`. */
function contentError(message: string): Error {
  return Object.assign(new Error(`[Nosebridge] ${message}`), { code: 'INVALID_CONTENT' });
}

/**
 * Turns display components into the native wire format. Content that isn't a single `FlexBox`
 * is wrapped in a column.
 */
export function serializeContent(content: ReactNode): SerializedContent {
  const handlers = new Map<string, () => void>();
  let autoId = 0;

  const register = (onPress: (() => void) | undefined, id: string | undefined) => {
    if (!onPress) return undefined;
    if (id !== undefined && handlers.has(id)) {
      throw contentError(`Duplicate id '${id}'`);
    }
    const pressId = id ?? `#${autoId++}`;
    handlers.set(pressId, onPress);
    return pressId;
  };

  const visit = (node: ReactNode, path: string): DisplayNode[] => {
    if (node == null || typeof node === 'boolean') return [];
    if (typeof node === 'string' || typeof node === 'number') {
      return [{ type: 'text', content: String(node), variant: 'body', color: 'primary' }];
    }
    if (Array.isArray(node)) return node.flatMap((child, i) => visit(child, `${path}.${i}`));
    if (!isValidElement(node)) {
      throw contentError(`Unsupported content at ${path}: ${String(node)}`);
    }
    const element = node as ReactElement<Record<string, unknown>>;
    const { type } = element;
    if (type === Fragment) return visit(element.props.children as ReactNode, path);
    switch (type) {
      case FlexBox:
        return [flexBox(element.props as unknown as FlexBoxProps, path)];
      case Text:
        return [text(element.props as unknown as TextProps, path)];
      case Image:
        return [image(element.props as unknown as ImageProps, path)];
      case Icon:
        return [icon(element.props as unknown as IconProps, path)];
      case Button:
        return [button(element.props as unknown as ButtonProps, path)];
      case ButtonGroup:
        return [buttonGroup(element.props as unknown as ButtonGroupProps, path)];
    }
    if (typeof type === 'function' && !(type.prototype && 'render' in type.prototype)) {
      let rendered: ReactNode;
      try {
        rendered = (type as (props: unknown) => ReactNode)(element.props);
      } catch (e) {
        const name = (type as { displayName?: string }).displayName ?? type.name ?? 'component';
        throw contentError(
          `<${name}> threw while building display content. Display components can't use hooks; ` +
            `keep state in the phone component that renders <WearablesDisplay>. ${(e as Error)?.message ?? e}`,
        );
      }
      return visit(rendered, path);
    }
    const name = typeof type === 'string' ? type : 'this component';
    throw contentError(
      `<${name}> can't be shown on the glasses. Use FlexBox, Text, Image, Icon, Button and ButtonGroup.`,
    );
  };

  const flexBox = (props: FlexBoxProps, path: string): FlexBoxNode => {
    const all = props.padding ?? 0;
    const horizontal = props.paddingHorizontal ?? all;
    const vertical = props.paddingVertical ?? all;
    return {
      type: 'flexBox',
      direction: props.direction ?? 'column',
      gap: props.gap ?? 0,
      alignment: props.alignment ?? 'start',
      crossAlignment: props.crossAlignment ?? 'start',
      wrap: props.wrap ?? false,
      padding: {
        top: props.paddingTop ?? vertical,
        bottom: props.paddingBottom ?? vertical,
        start: props.paddingStart ?? horizontal,
        end: props.paddingEnd ?? horizontal,
      },
      background: props.background ?? 'none',
      ...pressIdOf(register(props.onPress, props.id)),
      ...flexItem(props),
      children: visit(props.children, path),
    };
  };

  const text = (props: TextProps, path: string): TextNode => ({
    type: 'text',
    content: plainText(props.children, `Text at ${path}`),
    variant: props.variant ?? 'body',
    color: props.color ?? 'primary',
    ...flexItem(props),
  });

  const image = (props: ImageProps, path: string): ImageNode => {
    const uri = resolveImageUri(props.source, path);
    return {
      type: 'image',
      uri,
      inline: !uri.startsWith('https://'),
      size: props.size ?? 'fill',
      cornerRadius: props.cornerRadius ?? 'none',
      ...flexItem(props),
    };
  };

  const icon = (props: IconProps, path: string): IconNode => ({
    type: 'icon',
    name: checkIcon(props.name, `Icon at ${path}`),
    variant: props.variant ?? 'filled',
    ...flexItem(props),
  });

  const button = (props: ButtonProps, path: string): ButtonNode => {
    const label = props.label;
    if (!label) throw contentError(`Button at ${path} needs a label`);
    return {
      type: 'button',
      label,
      variant: props.variant ?? 'primary',
      ...(props.icon !== undefined ? { icon: checkIcon(props.icon, `Button at ${path}`) } : {}),
      ...pressIdOf(register(props.onPress, props.id)),
      autoFocus: props.autoFocus ?? false,
      ...flexItem(props),
    };
  };

  const buttonGroup = (props: ButtonGroupProps, path: string): ButtonGroupNode => {
    const buttons = visit(props.children, path).map((child) => {
      if (child.type !== 'button') {
        throw contentError(`ButtonGroup at ${path} can only contain Buttons (found ${child.type})`);
      }
      return child;
    });
    return {
      type: 'buttonGroup',
      alignment: props.alignment ?? 'center',
      buttons,
      ...flexItem(props),
    };
  };

  const nodes = visit(content, 'root');
  const only = nodes.length === 1 ? nodes[0] : undefined;
  const root: FlexBoxNode =
    only?.type === 'flexBox'
      ? only
      : {
          type: 'flexBox',
          direction: 'column',
          gap: 0,
          alignment: 'start',
          crossAlignment: 'start',
          wrap: false,
          padding: { top: 0, bottom: 0, start: 0, end: 0 },
          background: 'none',
          children: nodes,
        };
  return { root, handlers };
}

function pressIdOf(pressId: string | undefined): { pressId?: string } {
  return pressId === undefined ? {} : { pressId };
}

function flexItem(props: FlexItemProps): FlexItemNode {
  const node: FlexItemNode = {};
  if (props.flexGrow !== undefined) node.flexGrow = props.flexGrow;
  if (props.flexShrink !== undefined) node.flexShrink = props.flexShrink;
  if (props.alignSelf !== undefined) node.alignSelf = props.alignSelf;
  return node;
}

function plainText(children: ReactNode, where: string): string {
  if (children == null || typeof children === 'boolean') return '';
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map((child) => plainText(child, where)).join('');
  throw contentError(`${where} can only contain strings and numbers`);
}

function checkIcon(name: string, where: string): string {
  if (!ICONS.has(name)) throw contentError(`${where}: unknown icon '${name}'`);
  return name;
}

function resolveImageUri(source: ImageSource, path: string): string {
  if (typeof source === 'number') {
    const resolved = RNImage.resolveAssetSource(source);
    if (!resolved?.uri) throw contentError(`Image at ${path}: could not resolve the asset`);
    return resolved.uri;
  }
  if (!source?.uri) throw contentError(`Image at ${path} needs a source`);
  return source.uri;
}
