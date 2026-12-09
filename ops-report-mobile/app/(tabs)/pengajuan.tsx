import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Inbox } from 'lucide-react-native';
import { useAppState } from '../../hooks/useAppState';
import { EmptyState, FilterChips, ListItem, SearchBar } from '../../components';
import { COLORS } from '../../constants/colors';

const STATUS_FILTERS = ['Semua', 'Menunggu', 'Disetujui', 'Ditolak'];

export default function PengajuanScreen() {
  const router = useRouter();
  const { normalized, loading, error, refresh } = useAppState();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');

  const items = useMemo(() => normalized?.items ?? [], [normalized?.items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .map((item, originalIndex) => ({ item, originalIndex }))
      .filter(({ item }) => {
        if (statusFilter !== 'Semua' && item.status.toLowerCase() !== statusFilter.toLowerCase()) {
          return false;
        }
        if (!q) return true;
        return (
          item.nomor.toLowerCase().includes(q) ||
          item.barang.toLowerCase().includes(q) ||
          item.keperluan.toLowerCase().includes(q) ||
          item.tanggal.toLowerCase().includes(q)
        );
      });
  }, [items, query, statusFilter]);

  const onRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.replace('/pengaturan')}
          accessibilityLabel="Kembali ke Menu"
        >
          <ArrowLeft size={20} color={COLORS.text} strokeWidth={2.2} />
        </TouchableOpacity>
        <View style={styles.topText}>
          <Text style={styles.title}>Pengajuan Barang</Text>
          <Text style={styles.subtitle}>
            {filtered.length} dari {items.length} permintaan
          </Text>
        </View>
        <View style={styles.topIcon}>
          <Inbox size={20} color={COLORS.warning} strokeWidth={2.2} />
        </View>
      </View>

      <FlatList
        style={styles.list}
        data={filtered}
        keyExtractor={({ item, originalIndex }) => `${item.nomor}-${originalIndex}`}
        renderItem={({ item: { item, originalIndex } }) => {
          const qty = item.jumlah ? item.jumlah : '';
          const subtitle = [item.nomor, qty, item.keperluan || '—'].filter(Boolean).join(' · ');
          return (
            <ListItem
              title={item.barang || 'Pengajuan Barang'}
              subtitle={subtitle}
              rightText={item.tanggal || '—'}
              status={item.status}
              onPress={() => router.push(`/detail/request-${originalIndex}`)}
            />
          );
        }}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.controls}>
            <SearchBar
              value={query}
              onChangeText={setQuery}
              placeholder="Cari nomor, nama barang, atau keperluan…"
            />
            <FilterChips
              options={STATUS_FILTERS}
              selected={statusFilter}
              onSelect={setStatusFilter}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            message={
              loading && !normalized
                ? 'Memuat pengajuan barang…'
                : error ?? 'Belum ada pengajuan barang.'
            }
            loading={loading && !normalized}
          />
        }
        contentContainerStyle={filtered.length ? styles.content : styles.emptyContent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topText: { flex: 1 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 1 },
  topIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.warningBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { flex: 1 },
  controls: { gap: 10, marginBottom: 14 },
  content: { padding: 16, paddingBottom: 28 },
  emptyContent: { flexGrow: 1, padding: 16 },
  error: { color: COLORS.danger, fontSize: 13 },
});
