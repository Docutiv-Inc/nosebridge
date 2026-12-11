import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { radius, spacing, type Tone, toneColors, useColors } from './theme';

export function Button({
  title,
  icon,
  variant = 'primary',
  size = 'large',
  onPress,
  disabled,
  loading,
}: {
  title: string;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'destructive';
  size?: 'large' | 'small';
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const colors = useColors();
  const background =
    variant === 'primary'
      ? colors.accent
      : variant === 'destructive'
        ? colors.dangerSoft
        : colors.fill;
  const foreground =
    variant === 'primary'
      ? colors.onAccent
      : variant === 'destructive'
        ? colors.danger
        : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        size === 'small' && styles.buttonSmall,
        { backgroundColor: background },
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={size === 'small' ? 14 : 17} color={foreground} /> : null}
          <Text
            style={[
              styles.buttonText,
              size === 'small' && styles.buttonTextSmall,
              { color: foreground },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** A small coloured status pill. */
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const { fg, bg } = toneColors(useColors(), tone);
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: fg }]} />
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

/** A row of mutually exclusive choices. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.fill }, disabled && styles.disabled]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            style={[styles.segment, selected && { backgroundColor: colors.card }]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: selected ? colors.text : colors.textSecondary },
                selected && styles.segmentTextSelected,
              ]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
    minHeight: 50,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.medium,
  },
  buttonSmall: { minHeight: 34, paddingHorizontal: spacing.m, borderRadius: radius.small },
  buttonText: { fontSize: 17, fontWeight: '600' },
  buttonTextSmall: { fontSize: 14 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 13, fontWeight: '600' },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: radius.small },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: radius.small - 2,
  },
  segmentText: { fontSize: 14, fontWeight: '500' },
  segmentTextSelected: { fontWeight: '600' },
});
