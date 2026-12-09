import { View, StyleSheet, type ViewProps } from 'react-native';
import React from 'react';
import { COLORS } from '../constants/colors';

type Props = ViewProps & {
  children: React.ReactNode;
  padding?: number;
};

export function Card({ children, style, padding = 16, ...rest }: Props) {
  return (
    <View style={[styles.container, { padding }, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
});
