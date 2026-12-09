import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import React, { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, Eye, EyeOff, LayoutGrid, Lock, ShieldCheck } from 'lucide-react-native';
import { useSession } from '../store/session';
import { COLORS } from '../constants/colors';

export default function LoginScreen() {
  const { login, checking } = useSession();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setError('');
    if (!password) {
      setError('Masukkan kata sandi terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    try {
      const ok = await login(password);
      if (!ok) {
        setError('Kata sandi salah. Coba: admin123');
      }
    } catch {
      setError('Terjadi kesalahan saat masuk.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <View style={styles.logoWrap}>
              <LayoutGrid size={34} color="#FFFFFF" strokeWidth={2.3} />
            </View>
            <Text style={styles.appName}>OPS Report Mobile</Text>
            <Text style={styles.tagline}>Dashboard Operasional Terintegrasi</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>Masuk ke Akun Admin</Text>
            <Text style={styles.hint}>
              Pantau absensi, laporan pekerjaan, suhu ruang server, dan pengajuan secara real-time.
            </Text>

            <Text style={styles.label}>Kata Sandi</Text>
            <View style={styles.inputWrap}>
              <Lock size={19} color={COLORS.textMuted} strokeWidth={1.9} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Masukkan kata sandi"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="off"
                onSubmitEditing={handleLogin}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={8}
                accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              >
                {showPassword ? (
                  <EyeOff size={19} color={COLORS.textMuted} strokeWidth={1.9} />
                ) : (
                  <Eye size={19} color={COLORS.textMuted} strokeWidth={1.9} />
                )}
              </TouchableOpacity>
            </View>

            {error ? (
              <View style={styles.errorRow}>
                <AlertCircle size={16} color={COLORS.danger} strokeWidth={2} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.button, (checking || submitting) && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={submitting || checking}
              activeOpacity={0.85}
            >
              {checking || submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Masuk ke Dashboard</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footer}>
              <View style={styles.serverBadge}>
                <ShieldCheck size={14} color={COLORS.success} strokeWidth={2.2} />
                <Text style={styles.serverBadgeText}>Terhubung ke sisops-bsi.site</Text>
              </View>
              <Text style={styles.footerText}>
                Kata sandi default: <Text style={styles.footerPass}>admin123</Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  header: {
    alignItems: 'center',
    marginBottom: 26,
  },
  logoWrap: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  appName: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  tagline: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 22,
    elevation: 3,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 6,
  },
  hint: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    lineHeight: 20,
    marginBottom: 20,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    marginBottom: 14,
    gap: 10,
  },
  input: {
    flex: 1,
    height: 50,
    color: COLORS.text,
    fontSize: 15,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.dangerBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  errorText: {
    marginLeft: 8,
    fontSize: 13,
    color: COLORS.danger,
    fontWeight: '600',
    flex: 1,
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  buttonDisabled: {
    opacity: 0.75,
  },
  buttonText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  footer: {
    alignItems: 'center',
    gap: 8,
  },
  serverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.successBg,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  serverBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  footerText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  footerPass: {
    color: COLORS.primary,
    fontWeight: '700',
  },
});
