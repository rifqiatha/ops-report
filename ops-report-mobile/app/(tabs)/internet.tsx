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
import { ArrowLeft, Wifi } from 'lucide-react-native';
import { useAppState } from '../../hooks/useAppState';
import { EmptyState, FilterChips, ListItem, SearchBar } from '../../components';
import { COLORS } from '../../constants/colors';

const TYPE_FILTERS = ['Semua', 'Checklist', 'Speedtest'];

export default function InternetScreen() {
  const router = useRouter();
  const { normalized, loading, error, refresh } = useAppState();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('Semua');
  const [limit, setLimit] = useState(40);

  const entries = useMemo(() => normalized?.internet ?? [], [normalized?.internet]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      if (typeFilter !== 'Semua' && item.type !== typeFilter.toLowerCase()) return false;
      if (!q) return true;
      return (
        item.area.toLowerCase().includes(q) ||
        item.date.toLowerCase().includes(q) ||
        item.activity.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q)
      );
    });
  }, [entries, query, typeFilter]);

  const paged = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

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
          <Text style={styles.title}>Cek Internet</Text>
          <Text style={styles.subtitle}>
            {filtered.length} dari {entries.length} catatan jaringan
          </Text>
        </View>
        <View style={styles.topIcon}>
          <Wifi size={20} color={COLORS.success} strokeWidth={2.2} />
        </View>
      </View>

      <FlatList
        style={styles.list}
        data={paged}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const isSpeedtest = item.type === 'speedtest';
          const title = isSpeedtest
            ? `Speedtest · ${item.area}`
            : `${item.activity} (${item.area})`;
          const speedInfo = isSpeedtest
            ? [
                item.morningSpeed ? `Pagi ${item.morningSpeed}` : null,
                item.afternoonSpeed ? `Sore ${item.afternoonSpeed}` : null,
              ]
                .filter(Boolean)
                .join(' · ')
            : item.notes;
          const subtitle = [item.date, item.time || null, speedInfo || null]
            .filter(Boolean)
            .join(' · ');

          return (
            <ListItem
              title={title}
              subtitle={subtitle}
              status={item.status}
              chevron={false}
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
              placeholder="Cari area, tanggal, catatan…"
            />
            <FilterChips
              options={TYPE_FILTERS}
              selected={typeFilter}
              onSelect={(val) => {
                setTypeFilter(val);
                setLimit(40);
              }}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        }
        ListFooterComponent={
          filtered.length > limit ? (
            <TouchableOpacity
              style={styles.loadMoreBtn}
              onPress={() => setLimit((prev) => prev + 40)}
              activeOpacity={0.8}
            >
              <Text style={styles.loadMoreText}>
                Tampilkan lebih banyak ({filtered.length - limit} tersisa)
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyState
            message={
              loading && !normalized
                ? 'Memuat data jaringan…'
                : error ?? 'Belum ada catatan cek internet.'
            }
            loading={loading && !normalized}
          />
        }
        contentContainerStyle={paged.length ? styles.content : styles.emptyContent}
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
    backgroundColor: COLORS.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { flex: 1 },
  controls: { gap: 10, marginBottom: 14 },
  content: { padding: 16, paddingBottom: 28 },
  emptyContent: { flexGrow: 1, padding: 16 },
  loadMoreBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 4,
  },
  loadMoreText: { fontSize: 13.5, fontWeight: '700', color: COLORS.primary },
  error: { color: COLORS.danger, fontSize: 13 },
});
