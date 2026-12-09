import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { Card, EmptyState } from '../../components';
import { useAppState } from '../../hooks/useAppState';
import { COLORS } from '../../constants/colors';

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value || '—'}</Text>
    </View>
  );
}

export default function DetailScreen() {
  const router = useRouter();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { normalized } = useAppState();
  const [kind, rawIndex] = String(id).split('-');
  const index = Number(rawIndex);

  const attendance = normalized?.attendance ?? [];
  const work = normalized?.work ?? [];
  const reimbursement = normalized?.reimbursement ?? [];
  const items = normalized?.items ?? [];

  const header = (title: string) => (
    <View style={styles.header}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Kembali"
        onPress={() => router.back()}
        style={styles.back}
      >
        <ArrowLeft size={20} color={COLORS.primary} strokeWidth={2.3} />
      </TouchableOpacity>
      <Text style={styles.title}>{title}</Text>
    </View>
  );

  if (kind === 'attendance' && Number.isInteger(index) && attendance[index]) {
    const item = attendance[index];
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
          {header('Detail Absensi')}
          <Card padding={18}>
            <DetailField label="Nama Karyawan" value={item.name} />
            <DetailField label="Tanggal" value={item.date} />
            <DetailField label="Jam Masuk" value={item.timeIn || '—'} />
            <DetailField label="Jam Pulang" value={item.timeOut || '—'} />
            <DetailField label="Status Kehadiran" value={item.status || '—'} />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (kind === 'work' && Number.isInteger(index) && work[index]) {
    const item = work[index];
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
          {header('Detail Laporan')}
          <Card padding={18}>
            <DetailField label="Judul Pekerjaan" value={item.title} />
            <DetailField label="Kategori" value={item.category || '—'} />
            <DetailField label="Tanggal" value={item.date || '—'} />
            <DetailField label="Permasalahan" value={item.problem || '—'} />
            <DetailField label="Solusi / Tindak Lanjut" value={item.solution || '—'} />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (kind === 'reimburse' && Number.isInteger(index) && reimbursement[index]) {
    const item = reimbursement[index];
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
          {header('Detail Reimbursement')}
          <Card padding={18}>
            <DetailField label="Nomor Pengajuan" value={item.nomor || '—'} />
            <DetailField label="Tanggal" value={item.tanggal || '—'} />
            <DetailField label="Pemohon" value={item.nama || '—'} />
            <DetailField label="Keterangan" value={item.keterangan || '—'} />
            <DetailField label="Nominal Total" value={item.total || '—'} />
            <DetailField label="Status" value={item.status || '—'} />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (kind === 'request' && Number.isInteger(index) && items[index]) {
    const item = items[index];
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
          {header('Detail Pengajuan Barang')}
          <Card padding={18}>
            <DetailField label="Nomor Pengajuan" value={item.nomor || '—'} />
            <DetailField label="Tanggal" value={item.tanggal || '—'} />
            <DetailField label="Nama Barang" value={item.barang || '—'} />
            <DetailField label="Jumlah" value={item.jumlah || '—'} />
            <DetailField label="Keperluan" value={item.keperluan || '—'} />
            <DetailField label="Status" value={item.status || '—'} />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.container}>
        <View style={styles.content}>{header('Detail')}</View>
        <EmptyState message="Data tidak ditemukan atau telah berubah." />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, gap: 12 },
  back: {
    width: 42,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  field: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  fieldValue: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    lineHeight: 22,
  },
});
