import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React, { useCallback, useMemo } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ClipboardList,
  Clock3,
  CreditCard,
  Inbox,
  RefreshCw,
  Thermometer,
  UserCheck,
  UserRoundX,
  Wifi,
} from 'lucide-react-native';
import { useAppState } from '../../hooks/useAppState';
import { Card, EmptyState, ListItem, SectionHeader, StatCard } from '../../components';
import { COLORS } from '../../constants/colors';

const ROOMS = ['Lantai 5', 'R.610 Kaca'];

export default function RingkasanScreen() {
  const router = useRouter();
  const { normalized, loading, error, refresh, lastSyncedAt } = useAppState();
  const onRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);

  const attendance = normalized?.attendance ?? [];
  const work = normalized?.work ?? [];
  const server = normalized?.server ?? [];
  const reimbursement = normalized?.reimbursement ?? [];
  const items = normalized?.items ?? [];
  const internet = normalized?.internet ?? [];

  const countStatus = useCallback(
    (status: string) =>
      attendance.filter((item) => item.status.toLowerCase() === status.toLowerCase()).length,
    [attendance],
  );

  const latestRoomReadings = useMemo(
    () =>
      ROOMS.map((room) => {
        const latest = server.find(
          (row) => row.room.toLowerCase() === room.toLowerCase() && row.hasReading,
        );
        return { room, reading: latest ?? null };
      }),
    [server],
  );

  const syncTimeText = normalized?.updatedAt
    ? new Date(normalized.updatedAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : lastSyncedAt
      ? new Date(lastSyncedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
      >
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroBadge}>
              <View style={[styles.dot, { backgroundColor: error ? COLORS.warning : '#34D399' }]} />
              <Text style={styles.heroBadgeText}>
                {syncTimeText ? `Sinkron ${syncTimeText}` : 'Siap menyinkronkan'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.refreshChip}
              onPress={onRefresh}
              disabled={loading}
              activeOpacity={0.8}
              accessibilityLabel="Sinkronkan sekarang"
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <RefreshCw size={15} color="#FFFFFF" strokeWidth={2.2} />
              )}
              <Text style={styles.refreshChipText}>{loading ? 'Sinkron…' : 'Segarkan'}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.title}>OPS Report</Text>
          <Text style={styles.subtitle}>
            Ringkasan operasional terhubung ke sisops-bsi.site
          </Text>
        </View>

        <View style={styles.statsGrid}>
          <StatCard
            label="Hadir"
            value={countStatus('Hadir')}
            subtitle="Tepat waktu"
            icon={UserCheck}
            color={COLORS.success}
            onPress={() => router.push('/absensi')}
          />
          <StatCard
            label="Terlambat"
            value={countStatus('Terlambat')}
            subtitle="Catatan masuk"
            icon={Clock3}
            color={COLORS.warning}
            onPress={() => router.push('/absensi')}
          />
          <StatCard
            label="Tidak Hadir"
            value={countStatus('Tidak hadir')}
            subtitle="Absen / lainnya"
            icon={UserRoundX}
            color={COLORS.danger}
            onPress={() => router.push('/absensi')}
          />
          <StatCard
            label="Laporan Kerja"
            value={work.length}
            subtitle="Total tercatat"
            icon={ClipboardList}
            color={COLORS.primary}
            onPress={() => router.push('/laporan')}
          />
        </View>

        <SectionHeader
          title="Suhu Ruang Server"
          actionLabel="Lihat semua"
          onActionPress={() => router.push('/suhu')}
        />
        <View style={styles.roomRow}>
          {latestRoomReadings.map(({ room, reading }) => {
            const isAbnormal = reading?.status.toLowerCase() === 'abnormal';
            return (
              <TouchableOpacity
                key={room}
                style={styles.roomCard}
                onPress={() => router.push('/suhu')}
                activeOpacity={0.82}
              >
                <View style={styles.roomTop}>
                  <View style={[styles.roomIcon, isAbnormal && styles.roomIconDanger]}>
                    <Thermometer size={16} color={isAbnormal ? COLORS.danger : COLORS.primary} strokeWidth={2.3} />
                  </View>
                  <View style={[styles.roomPill, isAbnormal ? styles.pillDanger : styles.pillOk]}>
                    <Text style={[styles.roomPillText, isAbnormal ? styles.pillTextDanger : styles.pillTextOk]}>
                      {reading?.status || '—'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.roomName}>{room}</Text>
                <Text style={styles.roomTemp}>{reading?.temperature || '—'}</Text>
                <Text style={styles.roomMeta} numberOfLines={1}>
                  {reading
                    ? `${reading.date}${reading.humidity ? ` · ${reading.humidity}` : ''}`
                    : 'Belum ada pembacaan'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <SectionHeader title="Akses Cepat" />
        <View style={styles.quickGrid}>
          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => router.push('/reimbursement')}
            activeOpacity={0.82}
          >
            <View style={[styles.quickIcon, { backgroundColor: COLORS.primarySoft }]}>
              <CreditCard size={18} color={COLORS.primary} strokeWidth={2.2} />
            </View>
            <Text style={styles.quickLabel}>Reimbursement</Text>
            <Text style={styles.quickCount}>{reimbursement.length} pengajuan</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => router.push('/pengajuan')}
            activeOpacity={0.82}
          >
            <View style={[styles.quickIcon, { backgroundColor: COLORS.warningBg }]}>
              <Inbox size={18} color={COLORS.warning} strokeWidth={2.2} />
            </View>
            <Text style={styles.quickLabel}>Pengajuan Barang</Text>
            <Text style={styles.quickCount}>{items.length} permintaan</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => router.push('/internet')}
            activeOpacity={0.82}
          >
            <View style={[styles.quickIcon, { backgroundColor: COLORS.successBg }]}>
              <Wifi size={18} color={COLORS.success} strokeWidth={2.2} />
            </View>
            <Text style={styles.quickLabel}>Cek Internet</Text>
            <Text style={styles.quickCount}>{internet.length} catatan</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => router.push('/suhu')}
            activeOpacity={0.82}
          >
            <View style={[styles.quickIcon, { backgroundColor: COLORS.purpleBg }]}>
              <Thermometer size={18} color={COLORS.purple} strokeWidth={2.2} />
            </View>
            <Text style={styles.quickLabel}>Riwayat Suhu</Text>
            <Text style={styles.quickCount}>{server.filter((r) => r.hasReading).length} data</Text>
          </TouchableOpacity>
        </View>

        <SectionHeader
          title="Absensi Terbaru"
          subtitle={`${attendance.length} catatan`}
          actionLabel="Semua"
          onActionPress={() => router.push('/absensi')}
        />
        {loading && !normalized ? (
          <Card style={styles.loadingCard}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </Card>
        ) : attendance.length === 0 ? (
          <EmptyState message={error ?? 'Belum ada data absensi.'} />
        ) : (
          attendance.slice(0, 4).map((item, index) => (
            <ListItem
              key={`${item.date}-${item.name}-${index}`}
              title={item.name}
              subtitle={`${item.date} · ${item.timeIn || '—'} – ${item.timeOut || '—'}`}
              status={item.status}
              onPress={() => router.push(`/detail/attendance-${index}`)}
            />
          ))
        )}

        <SectionHeader
          title="Laporan Terbaru"
          subtitle={`${work.length} laporan`}
          actionLabel="Semua"
          onActionPress={() => router.push('/laporan')}
        />
        {work.slice(0, 3).map((item, index) => (
          <ListItem
            key={`${item.date}-${item.title}-${index}`}
            title={item.title || 'Laporan pekerjaan'}
            subtitle={`${item.date || '—'} · ${item.category || 'Umum'}`}
            status={item.category || 'Selesai'}
            onPress={() => router.push(`/detail/work-${index}`)}
          />
        ))}

        {error && normalized ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 28 },
  hero: {
    backgroundColor: COLORS.primary,
    borderRadius: 22,
    padding: 20,
    marginBottom: 18,
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  heroBadgeText: { color: '#EFF6FF', fontSize: 11.5, fontWeight: '700' },
  refreshChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  refreshChipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  title: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { color: '#DBEAFE', fontSize: 13, lineHeight: 19, marginTop: 4 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 22,
  },
  roomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 22,
  },
  roomCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    elevation: 2,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  roomTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  roomIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomIconDanger: {
    backgroundColor: COLORS.dangerBg,
  },
  roomPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillOk: { backgroundColor: COLORS.successBg },
  pillDanger: { backgroundColor: COLORS.dangerBg },
  roomPillText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  pillTextOk: { color: '#047857' },
  pillTextDanger: { color: '#B91C1C' },
  roomName: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  roomTemp: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  roomMeta: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 4 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 22,
  },
  quickCard: {
    width: '48.2%',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickLabel: { fontSize: 13.5, fontWeight: '700', color: COLORS.text },
  quickCount: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  loadingCard: { alignItems: 'center', paddingVertical: 28, marginBottom: 16 },
  errorBox: {
    marginTop: 10,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
  },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },
});
