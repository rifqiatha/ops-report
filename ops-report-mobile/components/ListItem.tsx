import { Text, View, TouchableOpacity, StyleSheet, type ViewStyle, type TextStyle } from 'react-native';
import React from 'react';
import { ChevronRight } from 'lucide-react-native';
import { COLORS } from '../constants/colors';

type Props = {
  title: string;
  subtitle?: string;
  status?: string;
  onPress?: () => void;
  rightText?: string;
  chevron?: boolean;
  style?: ViewStyle;
  leftIcon?: React.ReactNode;
  badgeText?: string;
  subtitleLines?: number;
};

export function ListItem({
  title,
  subtitle,
  status,
  onPress,
  rightText,
  chevron = true,
  style,
  leftIcon,
  badgeText,
  subtitleLines = 2,
}: Props) {
  const statusPalette = status ? resolveStatusStyle(status) : null;
  const showChevron = chevron && Boolean(onPress);

  const inner = (
    <>
      {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={styles.side}>
        {status && statusPalette ? (
          <View style={[styles.pill, statusPalette.box]}>
            <Text style={[styles.pillText, statusPalette.text]} numberOfLines={1}>
              {status}
            </Text>
          </View>
        ) : null}
        {badgeText ? (
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{badgeText}</Text>
          </View>
        ) : null}
        {rightText ? (
          <Text style={styles.rightText} numberOfLines={1}>
            {rightText}
          </Text>
        ) : null}
        {showChevron ? <ChevronRight size={17} color={COLORS.textMuted} strokeWidth={2} /> : null}
      </View>
    </>
  );

  if (!onPress) {
    return <View style={[styles.container, style]}>{inner}</View>;
  }

  return (
    <TouchableOpacity style={[styles.container, style]} onPress={onPress} activeOpacity={0.78}>
      {inner}
    </TouchableOpacity>
  );
}

function resolveStatusStyle(rawStatus: string): { box: ViewStyle; text: TextStyle } {
  const s = rawStatus.trim().toLowerCase();
  if (['hadir', 'disetujui', 'normal', 'aman', 'selesai', 'aktif', 'up'].includes(s)) {
    return {
      box: { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder },
      text: { color: '#047857' },
    };
  }
  if (['terlambat', 'pending', 'menunggu', 'parsial'].includes(s)) {
    return {
      box: { backgroundColor: COLORS.warningBg, borderColor: COLORS.warningBorder },
      text: { color: '#B45309' },
    };
  }
  if (['ditolak', 'abnormal', 'bahaya', 'gagal', 'down'].includes(s)) {
    return {
      box: { backgroundColor: COLORS.dangerBg, borderColor: COLORS.dangerBorder },
      text: { color: '#B91C1C' },
    };
  }
  if (s.includes('izin') || s.includes('cuti') || s.includes('libur')) {
    return {
      box: { backgroundColor: COLORS.infoBg, borderColor: COLORS.infoBorder },
      text: { color: '#1D4ED8' },
    };
  }
  return {
    box: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
    text: { color: '#475569' },
  };
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 10,
    elevation: 1,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  leftIcon: {
    marginRight: 12,
  },
  body: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 20,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 3,
    lineHeight: 18,
  },
  side: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '42%',
  },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  countBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 7,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  rightText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
