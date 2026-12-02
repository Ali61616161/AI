import { useEffect } from 'react';

import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { useSessionStore } from '@/stores/session-store';

import { useNotifyPrefs } from './prefs-store';
import { pruneScheduled } from './schedule';

/**
 * Bildirim tercihlerini hesapla eşitler: telefonda değiştirilmediyse hesaptaki tercih yüklenir (yeni telefon); değişince
 * hesaba yazılır (sunucu push'ları buna uyar) ve kurulu hatırlatmalardan artık izin verilmeyenler iptal edilir.
 */
export function useNotifyPrefsSync(): void {
  const userId = useSessionStore((s) => s.session?.user.id ?? null);
  const prefs = useNotifyPrefs((s) => s.prefs);
  const touched = useNotifyPrefs((s) => s.touched);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured() || useNotifyPrefs.getState().touched) return;
    getSupabase()
      .from('profiles')
      .select('notification_prefs')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data && !useNotifyPrefs.getState().touched && Object.keys((data.notification_prefs as object) ?? {}).length) useNotifyPrefs.getState().load(data.notification_prefs);
      });
  }, [userId]);

  useEffect(() => {
    if (!touched) return;
    pruneScheduled().catch(() => undefined);
    if (!userId || !isSupabaseConfigured()) return;
    const timer = setTimeout(() => {
      getSupabase().from('profiles').update({ notification_prefs: prefs }).eq('id', userId).then(() => undefined);
    }, 600);
    return () => clearTimeout(timer);
  }, [prefs, touched, userId]);
}
