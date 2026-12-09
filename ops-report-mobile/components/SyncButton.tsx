import { Text, TouchableOpacity, ActivityIndicator, StyleSheet, type ViewStyle } from 'react-native';
import React from 'react';
import { RefreshCw } from 'lucide-react-native';
import { COLORS } from '../constants/colors';

type Props = {
  onPress: () => void;
  syncing?: boolean;
  label?: string;
  variant?: 'primary' | 'secondary';
  style?: ViewStyle;
};

export function SyncButton({
  onPress,
  syncing = false,
  label = 'Sinkronkan data',
  variant = 'primary',
  style,
}: Props) {
  const isPrimary = variant === 'primary';
  return (
    <TouchableOpacity
      style={[
        styles.container,
        isPrimary ? styles.primary : styles.secondary,
        syncing && styles.disabled,
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.82}
      disabled={syncing}
    >
      {syncing ? (
        <ActivityIndicator size="small" color={isPrimary ? '#FFFFFF' : COLORS.primary} />
      ) : (
        <RefreshCw size={16} color={isPrimary ? '#FFFFFF' : COLORS.primary} strokeWidth={2.2} />
      )}
      <Text style={[styles.label, isPrimary ? styles.labelPrimary : styles.labelSecondary]}>
        {syncing ? 'Menyinkronkan…' : label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 8,
  },
  primary: {
    backgroundColor: COLORS.primary,
  },
  secondary: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  disabled: {
    opacity: 0.72,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
  labelPrimary: {
    color: '#FFFFFF',
  },
  labelSecondary: {
    color: COLORS.primary,
  },
});
