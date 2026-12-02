import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_PREFS, normalizePrefs, type NotifyCategory, type NotifyPrefs } from '../../../supabase/functions/_shared/notify-prefs.ts';

export type { NotifyCategory, NotifyPrefs };

type State = {
  prefs: NotifyPrefs;
  /** Kullanıcı bu telefonda değiştirdi mi (değiştirmediyse sunucudaki tercih yüklenir). */
  touched: boolean;
  setCategory: (category: NotifyCategory, on: boolean) => void;
  setQuiet: (patch: Partial<NotifyPrefs['quiet']>) => void;
  load: (raw: unknown) => void;
};

const deviceTz = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
};

/** Bildirim tercihleri: telefonda saklanır (hatırlatmalar internetsiz de buna uyar) ve hesaba eşitlenir (push'lar için). */
export const useNotifyPrefs = create<State>()(
  persist(
    (set) => ({
      prefs: DEFAULT_PREFS,
      touched: false,
      setCategory: (category, on) =>
        set((s) => ({
          touched: true,
          prefs: { ...s.prefs, tz: deviceTz(), off: on ? s.prefs.off.filter((c) => c !== category) : [...new Set([...s.prefs.off, category])] },
        })),
      setQuiet: (patch) => set((s) => ({ touched: true, prefs: { ...s.prefs, tz: deviceTz(), quiet: { ...s.prefs.quiet, ...patch } } })),
      load: (raw) => set({ prefs: normalizePrefs(raw), touched: false }),
    }),
    { name: 'yola.notifyPrefs', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
