import { create } from 'zustand';
import { api, normalizeState, type ApiInternetState, type ApiState } from '../services/api';

type AppState = {
  state: ApiState | null;
  internet: ApiInternetState | null;
  normalized: ReturnType<typeof normalizeState> | null;
  loading: boolean;
  syncingServer: boolean;
  error: string | null;
  syncNotice: string | null;
  hasLoaded: boolean;
  lastSyncedAt: string | null;
  load: (force?: boolean) => Promise<void>;
  syncServerAndReload: () => Promise<void>;
};

let activeRequest: Promise<void> | null = null;

export const useAppStore = create<AppState>((set, get) => ({
  state: null,
  internet: null,
  normalized: null,
  loading: false,
  syncingServer: false,
  error: null,
  syncNotice: null,
  hasLoaded: false,
  lastSyncedAt: null,
  load: async (force = false) => {
    if (!force && get().hasLoaded && get().normalized !== null) return;
    if (activeRequest) return activeRequest;

    activeRequest = (async () => {
      set({ loading: true, error: null });
      try {
        const [stateResult, internetResult] = await Promise.allSettled([api.state(), api.internetState()]);
        if (stateResult.status === 'rejected') {
          throw stateResult.reason;
        }
        const state = stateResult.value;
        if (!state.ok) throw new Error('Server tidak dapat memuat data operasional.');
        const internet = internetResult.status === 'fulfilled' && internetResult.value?.ok ? internetResult.value : get().internet;
        set({
          state,
          internet,
          normalized: normalizeState(state, internet),
          hasLoaded: true,
          error: null,
          lastSyncedAt: new Date().toISOString(),
        });
      } catch (error) {
        set({
          error: error instanceof Error ? error.message : 'Gagal memuat data dari server.',
        });
      } finally {
        set({ loading: false });
        activeRequest = null;
      }
    })();

    return activeRequest;
  },
  syncServerAndReload: async () => {
    if (get().syncingServer) return;
    set({ syncingServer: true, syncNotice: null, error: null });
    const messages: string[] = [];
    try {
      const [workRes, tempRes] = await Promise.allSettled([api.syncWork(), api.syncTemperature()]);
      if (workRes.status === 'fulfilled' && workRes.value?.ok) {
        messages.push(`Laporan: ${workRes.value.rows ?? 0} baris`);
      } else if (workRes.status === 'rejected') {
        messages.push(`Laporan gagal: ${workRes.reason instanceof Error ? workRes.reason.message : 'gagal'}`);
      }
      if (tempRes.status === 'fulfilled' && tempRes.value?.ok) {
        messages.push(`Suhu: ${tempRes.value.rows ?? 0} baris`);
      } else if (tempRes.status === 'rejected') {
        messages.push(`Suhu sebagian/cache: ${tempRes.reason instanceof Error ? tempRes.reason.message : 'gagal'}`);
      }
      await get().load(true);
      set({
        syncNotice: messages.length ? messages.join(' · ') : 'Data berhasil disinkronkan dari server.',
      });
    } finally {
      set({ syncingServer: false });
    }
  },
}));
