import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from './controls';
import { Icon, type IconName } from './Icon';
import { radius, spacing, type Tone, toneColors, useColors } from './theme';

export interface NoticeAction {
  label: string;
  onPress: () => void;
}

/** An inline banner for errors, warnings and tips. */
export function Notice({
  tone = 'warning',
  title,
  message,
  action,
}: {
  tone?: Tone;
  title: string;
  message?: string;
  action?: NoticeAction;
}) {
  const colors = useColors();
  const { fg, bg } = toneColors(colors, tone);
  const icon: IconName = tone === 'danger' || tone === 'warning' ? 'warning' : 'info';
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      <Icon name={icon} size={18} color={fg} />
      <View style={styles.noticeBody}>
        <Text style={[styles.noticeTitle, { color: colors.text }]}>{title}</Text>
        {message ? (
          <Text style={[styles.noticeMessage, { color: colors.textSecondary }]}>{message}</Text>
        ) : null}
        {action ? (
          <View style={styles.noticeAction}>
            <Button
              title={action.label}
              size="small"
              variant="secondary"
              onPress={action.onPress}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** A centred placeholder for a card with nothing to show yet. */
export function EmptyState({
  icon,
  title,
  message,
  children,
}: {
  icon: IconName;
  title: string;
  message?: string;
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.separator }]}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} size={28} color={colors.accent} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {message ? (
        <Text style={[styles.emptyMessage, { color: colors.textSecondary }]}>{message}</Text>
      ) : null}
      {children ? <View style={styles.emptyActions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    gap: spacing.m,
    padding: spacing.l,
    borderRadius: radius.large,
  },
  noticeBody: { flex: 1, gap: spacing.xs },
  noticeTitle: { fontSize: 15, fontWeight: '600' },
  noticeMessage: { fontSize: 14, lineHeight: 19 },
  noticeAction: { flexDirection: 'row', marginTop: spacing.s },
  empty: {
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: spacing.s,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    borderRadius: radius.large,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.s,
  },
  emptyTitle: { fontSize: 18, fontWeight: '600', textAlign: 'center' },
  emptyMessage: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
  emptyActions: { alignSelf: 'stretch', gap: spacing.s, marginTop: spacing.m },
});
