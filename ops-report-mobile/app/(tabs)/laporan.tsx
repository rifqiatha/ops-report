import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppState } from '../../hooks/useAppState';
import { EmptyState, FilterChips, ListItem, SearchBar } from '../../components';
import { COLORS } from '../../constants/colors';

export default function LaporanScreen() {
  const { normalized, loading, error, refresh } = useAppState();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');

  const work = useMemo(() => normalized?.work ?? [], [normalized?.work]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(work.map((item) => item.category || 'Lain-lain')));
    return ['Semua', ...unique];
  }, [work]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return work
      .map((item, originalIndex) => ({ item, originalIndex }))
      .filter(({ item }) => {
        const cat = item.category || 'Lain-lain';
        if (selectedCategory !== 'Semua' && cat !== selectedCategory) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          item.problem.toLowerCase().includes(q) ||
          item.solution.toLowerCase().includes(q) ||
          item.date.toLowerCase().includes(q)
        );
      });
  }, [work, query, selectedCategory]);

  const onRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        style={styles.container}
        data={filtered}
        keyExtractor={({ item, originalIndex }) => `${item.date}-${item.title}-${originalIndex}`}
        renderItem={({ item: { item, originalIndex } }) => (
          <ListItem
            title={item.title || 'Laporan pekerjaan'}
            subtitle={`${item.date || '—'} · ${item.problem && item.problem !== '—' ? item.problem : item.solution || 'Ketuk untuk detail'}`}
            status={item.category || 'Umum'}
            onPress={() => router.push(`/detail/work-${originalIndex}`)}
          />
        )}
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
            <Text style={styles.title}>Laporan Pekerjaan</Text>
            <Text style={styles.subtitle}>
              {filtered.length} dari {work.length} laporan operasional
            </Text>
            <View style={styles.controls}>
              <SearchBar value={query} onChangeText={setQuery} placeholder="Cari judul, masalah, solusi…" />
              <FilterChips
                options={categories}
                selected={selectedCategory}
                onSelect={setSelectedCategory}
              />
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            message={
              loading && !normalized
                ? 'Memuat laporan pekerjaan…'
                : error ?? 'Tidak ada laporan yang cocok.'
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
  error: { marginTop: 10, color: COLORS.danger, fontSize: 13 },
});
