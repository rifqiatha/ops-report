import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CloudCog,
  CreditCard,
  Globe,
  Inbox,
  Info,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Wifi,
} from 'lucide-react-native';
import { useAppState } from '../../hooks/useAppState';
import { useSession } from '../../store/session';
import { Card, ListItem, SectionHeader } from '../../components';
import { COLORS } from '../../constants/colors';

export default function PengaturanScreen() {
  const { normalized, loading, syncingServer, error, syncNotice, refresh, syncSheets } = useAppState();
  const { logout, user } = useSession();
  const router = useRouter();

  const onRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);

  const reimburseCount = normalized?.reimbursement?.length ?? 0;
  const requestCount = normalized?.items?.length ?? 0;
  const internetCount = normalized?.internet?.length ?? 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Menu & Pengaturan</Text>
        <Text style={styles.subtitle}>Semua modul operasional dan sinkronisasi</Text>

        <Card style={styles.profileCard} padding={16}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(user?.name || 'A').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{user?.name ?? 'Administrator'}</Text>
              <Text style={styles.profileEmail}>{user?.email ?? 'admin@sisops-bsi.site'}</Text>
            </View>
            <View style={styles.connBadge}>
              <ShieldCheck size={14} color="#047857" strokeWidth={2.2} />
              <Text style={styles.connText}>Online</Text>
            </View>
          </View>
        </Card>

        <SectionHeader title="Modul Operasional" />
        <View style={styles.group}>
          <ListItem
            title="Reimbursement"
            subtitle="Tagihan dan status persetujuan"
            badgeText={String(reimburseCount)}
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: COLORS.primarySoft }]}>
                <CreditCard size={18} color={COLORS.primary} strokeWidth={2.1} />
              </View>
            }
            onPress={() => router.push('/reimbursement')}
          />
          <ListItem
            title="Pengajuan Barang"
            subtitle="Permintaan kebutuhan operasional"
            badgeText={String(requestCount)}
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: COLORS.warningBg }]}>
                <Inbox size={18} color={COLORS.warning} strokeWidth={2.1} />
              </View>
            }
            onPress={() => router.push('/pengajuan')}
          />
          <ListItem
            title="Cek Internet"
            subtitle="Checklist jaringan & speedtest"
            badgeText={String(internetCount)}
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: COLORS.successBg }]}>
                <Wifi size={18} color={COLORS.success} strokeWidth={2.1} />
              </View>
            }
            onPress={() => router.push('/internet')}
          />
        </View>

        <SectionHeader title="Sinkronisasi & Aplikasi" />
        <View style={styles.group}>
          <ListItem
            title={loading ? 'Menyinkronkan data…' : 'Muat ulang dari server'}
            subtitle="Ambil snapshot terbaru dari sisops-bsi.site"
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: COLORS.infoBg }]}>
                <RefreshCw size={18} color={COLORS.info} strokeWidth={2.1} />
              </View>
            }
            onPress={onRefresh}
          />
          <ListItem
            title={syncingServer ? 'Menarik Google Sheet…' : 'Sinkronkan Spreadsheet di server'}
            subtitle="Perbarui laporan pekerjaan & suhu server dari Google Sheet"
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: COLORS.purpleBg }]}>
                <CloudCog size={18} color={COLORS.purple} strokeWidth={2.1} />
              </View>
            }
            onPress={() => void syncSheets()}
          />
          <ListItem
            title="Buka Web OPS Report"
            subtitle="https://sisops-bsi.site"
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceMuted }]}>
                <Globe size={18} color={COLORS.textSecondary} strokeWidth={2.1} />
              </View>
            }
            onPress={() => {
              void Linking.openURL('https://sisops-bsi.site/');
            }}
          />
          <ListItem
            title="Informasi Aplikasi"
            subtitle="OPS Report Mobile v1.0.0"
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceMuted }]}>
                <Info size={18} color={COLORS.textSecondary} strokeWidth={2.1} />
              </View>
            }
            onPress={() =>
              Alert.alert(
                'OPS Report Mobile',
                'Versi 1.0.0\nTerhubung langsung ke API operasional https://sisops-bsi.site.',
              )
            }
          />
          <ListItem
            title="Keluar"
            subtitle="Akhiri sesi admin pada perangkat ini"
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: COLORS.dangerBg }]}>
                <LogOut size={18} color={COLORS.danger} strokeWidth={2.1} />
              </View>
            }
            onPress={() =>
              Alert.alert('Keluar', 'Akhiri sesi aplikasi?', [
                { text: 'Batal', style: 'cancel' },
                {
                  text: 'Keluar',
                  style: 'destructive',
                  onPress: () => {
                    void logout();
                  },
                },
              ])
            }
          />
        </View>

        {syncNotice ? (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>{syncNotice}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Text style={styles.sync}>
          Terakhir diperbarui server:{' '}
          {normalized?.updatedAt
            ? new Date(normalized.updatedAt).toLocaleString('id-ID')
            : 'belum tersedia'}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.4 },
  subtitle: { marginTop: 3, marginBottom: 18, fontSize: 13.5, color: COLORS.textMuted },
  profileCard: { marginBottom: 22 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  profileEmail: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 2 },
  connBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.successBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  connText: { fontSize: 11.5, fontWeight: '800', color: '#047857' },
  group: { marginBottom: 14 },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBox: {
    backgroundColor: COLORS.infoBg,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
  },
  noticeText: { color: '#1E40AF', fontSize: 13, fontWeight: '600' },
  errorBox: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
  },
  errorText: { color: COLORS.danger, fontSize: 13 },
  sync: { marginTop: 8, textAlign: 'center', fontSize: 12, color: COLORS.textMuted },
});
