import { useCallback, useEffect } from 'react';
import { useAppStore } from '../store/state';

export function useAppState() {
  const state = useAppStore((store) => store.state);
  const normalized = useAppStore((store) => store.normalized);
  const loading = useAppStore((store) => store.loading);
  const syncingServer = useAppStore((store) => store.syncingServer);
  const error = useAppStore((store) => store.error);
  const syncNotice = useAppStore((store) => store.syncNotice);
  const lastSyncedAt = useAppStore((store) => store.lastSyncedAt);
  const load = useAppStore((store) => store.load);
  const syncServerAndReload = useAppStore((store) => store.syncServerAndReload);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);
  const syncSheets = useCallback(() => syncServerAndReload(), [syncServerAndReload]);

  return {
    state,
    normalized,
    loading,
    syncingServer,
    error,
    syncNotice,
    lastSyncedAt,
    refresh,
    syncSheets,
  };
}
