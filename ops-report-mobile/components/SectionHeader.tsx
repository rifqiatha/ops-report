import { Text, View, TouchableOpacity, StyleSheet, type TextStyle } from 'react-native';
import React from 'react';
import { COLORS } from '../constants/colors';

type Props = {
  title: string;
  subtitle?: string;
  titleStyle?: TextStyle;
  actionLabel?: string;
  onActionPress?: () => void;
};

export function SectionHeader({ title, subtitle, titleStyle, actionLabel, onActionPress }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <Text style={[styles.title, titleStyle]}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onActionPress ? (
        <TouchableOpacity onPress={onActionPress} activeOpacity={0.7}>
          <Text style={styles.action}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flex: 1,
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  action: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
