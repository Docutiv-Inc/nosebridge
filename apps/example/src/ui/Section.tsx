import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { radius, spacing, type Tone, toneColors, useColors } from './theme';

/** A titled group of rows on a card, like a settings screen. */
export function Section({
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
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{title}</Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 ? (
              <View style={[styles.separator, { backgroundColor: colors.separator }]} />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Text style={[styles.footer, { color: colors.textSecondary }]}>{footer}</Text>
      ) : null}
    </View>
  );
}

/** One line in a {@link Section}: an icon, a title, an optional detail, and whatever goes on the right. */
export function Row({
  icon,
  iconTone = 'accent',
  title,
  detail,
  value,
  right,
  onPress,
  disabled,
  destructive,
}: {
  icon?: IconName;
  iconTone?: Tone;
  title: string;
  detail?: string;
  value?: string;
  right?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  const colors = useColors();
  const tone = toneColors(colors, iconTone);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      // Only tappable rows are one accessibility element; otherwise a switch or badge on the
      // right stays reachable on its own.
      accessible={onPress != null}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.fill },
        disabled && styles.disabled,
      ]}
    >
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: tone.bg }]}>
          <Icon name={icon} size={17} color={tone.fg} />
        </View>
      ) : null}
      <View style={styles.rowText}>
        <Text
          style={[styles.rowTitle, { color: destructive ? colors.danger : colors.text }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {detail ? (
          <Text style={[styles.rowDetail, { color: colors.textSecondary }]}>{detail}</Text>
        ) : null}
      </View>
      {value ? (
        <Text style={[styles.rowValue, { color: colors.textSecondary }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.s },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: spacing.l,
  },
  card: { borderRadius: radius.large, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.l },
  footer: { fontSize: 13, lineHeight: 18, marginHorizontal: spacing.l },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
    minHeight: 52,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '500' },
  rowDetail: { fontSize: 13, lineHeight: 17 },
  rowValue: { fontSize: 15, maxWidth: '45%' },
  disabled: { opacity: 0.45 },
});
