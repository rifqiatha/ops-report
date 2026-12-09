import { Text, View, ActivityIndicator, StyleSheet } from 'react-native';
import React from 'react';
import { Inbox } from 'lucide-react-native';
import { COLORS } from '../constants/colors';

type Props = {
  message: string;
  loading?: boolean;
};

export function EmptyState({ message, loading }: Props) {
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>{message || 'Memuat data…'}</Text>
      </View>
    );
  }
  return (
    <View style={styles.center}>
      <View style={styles.iconWrap}>
        <Inbox size={26} color={COLORS.textMuted} strokeWidth={1.8} />
      </View>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 40,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  message: {
    fontSize: 14.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textMuted,
  },
});
