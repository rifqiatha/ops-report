import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppState } from '../../hooks/useAppState';
import { EmptyState, FilterChips, ListItem, SearchBar } from '../../components';
import { COLORS } from '../../constants/colors';

const FILTERS = ['Semua', 'Hadir', 'Terlambat', 'Izin', 'Tidak hadir'];

export default function AbsensiScreen() {
  const { normalized, loading, error, refresh } = useAppState();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('Semua');

  const attendance = useMemo(() => normalized?.attendance ?? [], [normalized?.attendance]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attendance
      .map((item, originalIndex) => ({ item, originalIndex }))
      .filter(({ item }) => {
        if (selectedFilter !== 'Semua') {
          const st = item.status.toLowerCase();
          if (selectedFilter === 'Izin') {
            if (!st.includes('izin') && !st.includes('cuti')) return false;
          } else if (st !== selectedFilter.toLowerCase()) {
            return false;
          }
        }
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.date.toLowerCase().includes(q) ||
          item.status.toLowerCase().includes(q)
        );
      });
  }, [attendance, query, selectedFilter]);

  const onRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        style={styles.container}
        data={filtered}
        keyExtractor={({ item, originalIndex }) => `${item.date}-${item.name}-${originalIndex}`}
        renderItem={({ item: { item, originalIndex } }) => {
          const isClockTime = /^\d{1,2}:\d{2}/.test(item.timeIn);
          const subtitle = isClockTime
            ? `${item.date} · Masuk ${item.timeIn || '—'} · Pulang ${item.timeOut || '—'}`
            : `${item.date} · ${item.timeIn || item.status || '—'}`;
          const initial = (item.name || 'A').trim().charAt(0).toUpperCase();
          return (
            <ListItem
              title={item.name || 'Karyawan'}
              subtitle={subtitle}
              status={item.status}
              leftIcon={
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initial}</Text>
                </View>
              }
              onPress={() => router.push(`/detail/attendance-${originalIndex}`)}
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
          <View style={styles.header}>
            <Text style={styles.title}>Absensi</Text>
            <Text style={styles.subtitle}>
              {filtered.length} dari {attendance.length} catatan kehadiran
            </Text>
            <View style={styles.controls}>
              <SearchBar value={query} onChangeText={setQuery} placeholder="Cari nama, tanggal, atau status…" />
              <FilterChips options={FILTERS} selected={selectedFilter} onSelect={setSelectedFilter} />
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            message={
              loading && !normalized
                ? 'Memuat data absensi…'
                : error ?? 'Tidak ada catatan absensi yang cocok.'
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
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 28 },
  emptyContent: { flexGrow: 1, padding: 16 },
  header: { paddingBottom: 14 },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.4 },
  subtitle: { marginTop: 3, fontSize: 13.5, color: COLORS.textMuted },
  controls: { marginTop: 14, gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  error: { marginTop: 10, color: COLORS.danger, fontSize: 13 },
});
