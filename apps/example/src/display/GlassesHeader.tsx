import { FlexBox, Image, Text } from '@nosebridge/display';

/**
 * A bundled image (`require()`), like any non-`https` image, is loaded on the phone and sent to
 * the glasses with the screen. Keep such images small.
 */
const LOGO = require('@/assets/display-logo.png');

/** The small title line at the top of each glasses screen. */
export function GlassesHeader({ title, detail }: { title: string; detail: string }) {
  return (
    <FlexBox direction="row" gap={12} crossAlignment="center">
      <Image source={LOGO} size="icon" />
      <FlexBox gap={2}>
        <Text variant="meta">{title}</Text>
        <Text variant="meta" color="secondary">
          {detail}
        </Text>
      </FlexBox>
    </FlexBox>
  );
}
