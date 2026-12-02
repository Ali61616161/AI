import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import brand from '@/config/brand.json';
import { useNotifyPrefs } from '@/features/notifications/prefs-store';
import { useFlightStatus } from '@/features/travel/flight-status';
import { useTrip, useTrips } from '@/features/trips/queries';
import { formatTime } from '@/lib/format';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

import { flightActivityProps, type FlightActivityLabels, type FlightActivityProps } from '../../../supabase/functions/_shared/flight-activity.ts';
import { pickWidgetTrip } from './build-widget-timeline';
import { pickActiveFlight } from './flight-pick';

type Activity = {
  update(props: FlightActivityProps, staleDate?: Date): Promise<void>;
  end(policy?: 'default' | 'immediate'): Promise<void>;
  getPushToken(): Promise<string | null>;
  addPushTokenListener(listener: (e: { pushToken: string }) => void): { remove(): void };
};
type Factory = { start(props: FlightActivityProps, url?: string, staleDate?: Date): Activity; getInstances(): Activity[] };
let factory: Factory | null | undefined;

function getFactory(): Factory | null {
  if (factory === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      factory = (require('./next-stop-activity') as { flightActivity: Factory }).flightActivity;
    } catch {
      factory = null;
    }
  }
  return factory;
}

let queue: Promise<unknown> = Promise.resolve();
let started: string | null = null;
const tokenSubs: { remove(): void }[] = [];

/** Kartın push token'ını (ve çevrilmiş etiketleri) kaydeder: sunucu kapı/rötar değişince kartı uygulama kapalıyken günceller. */
function registerToken(token: string, reservationId: string, labels: FlightActivityLabels) {
  if (!isSupabaseConfigured() || !/^[0-9a-f]{32,256}$/.test(token)) return;
  getSupabase()
    .from('live_activity_tokens')
    .upsert({ token, reservation_id: reservationId, labels, updated_at: new Date().toISOString() })
    .then(() => undefined);
}

/**
 * Uçuş günü kilit ekranı ve Dynamic Island kartı: kalkıştan 4 saat önce açılır; bagaj teslimi, biniş, kalkış ve iniş
 * geri sayımı, kapı/terminal ve varışta bagaj bandı. Uygulama açıkken dakikada bir, kapalıyken sunucu (APNs) günceller.
 * Ayarlardan kapatılabilir (Canlı Etkinlikler).
 */
export function useSyncFlightActivity() {
  const { t, i18n } = useTranslation();
  const { data: trips } = useTrips();
  const trip = pickWidgetTrip(trips);
  const { data: detail } = useTrip(trip?.id);
  const enabled = useNotifyPrefs((s) => !s.prefs.off.includes('liveActivity'));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const flight = detail ? pickActiveFlight(detail.reservations, nowMs) : null;
  const { data: statuses } = useFlightStatus(trip?.id, Boolean(flight));
  const status = statuses?.find((s) => s.reservation_id === flight?.reservation.id)?.status ?? null;

  // Uygulama öne gelince ve açıkken dakikada bir: aşama (bagaj → biniş → kalkış) zamanla değişir.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNowMs(Date.now());
    });
    const timer = setInterval(() => AppState.currentState === 'active' && setNowMs(Date.now()), 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const f = getFactory();
    if (!f || trips === undefined) return;
    const labels: FlightActivityLabels = {
      bagDrop: t('flightActivity.bagDrop'),
      boarding: t('flightActivity.boarding'),
      departure: t('flightActivity.departure'),
      landing: t('flightActivity.landing'),
      departAt: t('flightActivity.departAt'),
      boardAt: t('flightActivity.boardAt'),
      landAt: t('flightActivity.landAt'),
      gate: t('flightActivity.gate'),
      terminal: t('flightActivity.terminal'),
      belt: t('flightActivity.belt'),
      estimated: t('flightActivity.estimated'),
      delayed: t('flightActivity.delayed'),
      canceled: t('flightActivity.canceled'),
      onTime: t('flightActivity.onTime'),
      landed: t('flightActivity.landed'),
      checkIn: t('flightActivity.checkIn'),
      deskUnknown: t('flightActivity.deskUnknown'),
      gatePending: t('flightActivity.gatePending'),
      beltPending: t('flightActivity.beltPending'),
    };
    queue = queue
      .then(async () => {
        const instances = f.getInstances();
        if (!enabled || !flight) {
          started = null;
          await Promise.all(instances.map((a) => a.end('default')));
          return;
        }
        const r = flight.reservation;
        const props = flightActivityProps({
          number: flight.number,
          route: flight.route,
          scheduledDepart: status?.departure.scheduled_utc ?? r.starts_at,
          revisedDepart: status?.departure.revised_utc ?? null,
          scheduledArrive: status?.arrival.scheduled_utc ?? r.ends_at,
          revisedArrive: status?.arrival.revised_utc ?? null,
          state: status?.state ?? 'scheduled',
          delayMin: status?.departure.delay_min ?? 0,
          terminal: status?.departure.terminal ?? flight.terminal,
          gate: status?.departure.gate ?? flight.gate,
          checkInDesk: status?.departure.check_in_desk ?? null,
          belt: status?.arrival.baggage_belt ?? null,
          boarding: flight.boarding,
          nowMs: Date.now(),
          labels,
          clock: (iso) => formatTime(iso, r.start_timezone),
        });
        const stale = new Date(Math.max(props.targetMs, Date.now()) + 30 * 60_000);
        if (instances.length > 0) {
          await instances[0].update(props, stale);
          await Promise.all(instances.slice(1).map((a) => a.end('immediate')));
          return;
        }
        if (started === r.id) return; // Kullanıcı bu uçuşun kartını kapattı.
        started = r.id;
        const activity = f.start(props, `${brand.scheme}://trip/${detail!.id}`, stale);
        tokenSubs.splice(0).forEach((s) => s.remove());
        tokenSubs.push(activity.addPushTokenListener((e) => registerToken(e.pushToken, r.id, labels)));
        const token = await activity.getPushToken().catch(() => null);
        if (token) registerToken(token, r.id, labels);
      })
      .catch((e) => {
        if (__DEV__) console.warn('[flight activity] sync failed', e);
      });
  }, [t, i18n.language, trips, detail, flight?.reservation.id, status, enabled, nowMs]); // eslint-disable-line react-hooks/exhaustive-deps
}
