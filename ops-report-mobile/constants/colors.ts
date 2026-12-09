export const COLORS = {
  primary: '#0F62FE',
  primaryDark: '#0A48C4',
  primarySoft: '#EEF4FF',
  primaryBorder: '#BFDBFE',
  secondary: '#64748B',
  background: '#F4F7FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  success: '#10B981',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  warning: '#F59E0B',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#EF4444',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  info: '#3B82F6',
  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
  purple: '#7C3AED',
  purpleBg: '#F5F3FF',
  shadow: '#0F172A',
} as const;

export const TEMPERATURE_STATUS_COLORS: Record<string, string> = {
  Normal: COLORS.success,
  Abnormal: COLORS.danger,
  Aman: COLORS.success,
  Bahaya: COLORS.danger,
};

export const ATTENDANCE_STATUS_COLORS: Record<string, string> = {
  Hadir: COLORS.success,
  Terlambat: COLORS.warning,
  'Tidak hadir': COLORS.secondary,
  Izin: COLORS.info,
};
