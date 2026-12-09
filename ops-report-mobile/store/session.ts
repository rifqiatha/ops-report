import { create } from 'zustand';
import { auth } from './auth';

type SessionState = {
  authenticated: boolean;
  checking: boolean;
  user: { name: string; email: string; role: string } | null;
  pendingUrl: string | null;
  setAuthenticated: (v: boolean) => void;
  setChecking: (v: boolean) => void;
  setPendingUrl: (v: string | null) => void;
  check: () => Promise<void>;
  login: (password: string) => Promise<boolean>;
  logout: () => Promise<void>;
};

export const useSession = create<SessionState>((set) => ({
  authenticated: false,
  checking: true,
  user: null,
  pendingUrl: null,
  setAuthenticated: (v) => set({ authenticated: v }),
  setChecking: (v) => set({ checking: v }),
  setPendingUrl: (v) => set({ pendingUrl: v }),
  check: async () => {
    set({ checking: true });
    try {
      const ok = await auth.isAuthenticated();
      const user = ok ? await auth.getUser() : null;
      set({ authenticated: ok, user, checking: false });
    } catch {
      set({ authenticated: false, user: null, checking: false });
    }
  },
  login: async (password: string) => {
    set({ checking: true });
    try {
      const user = await auth.login(password);
      if (user) {
        set({ authenticated: true, user, checking: false });
        return true;
      }
      set({ authenticated: false, user: null, checking: false });
      return false;
    } catch {
      set({ authenticated: false, user: null, checking: false });
      return false;
    }
  },
  logout: async () => {
    try {
      await auth.logout();
    } catch {
      // Storage failure must not prevent a user from leaving the session.
    }
    set({ authenticated: false, user: null, checking: false, pendingUrl: null });
  },
}));
