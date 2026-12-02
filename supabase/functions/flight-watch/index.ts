// Zamanlayıcı (pg_cron, 15 dakikada bir) çağırır: kalkışına 24 saatten az kalan uçuşları kontrol eder ve yeni
// gecikme/iptal ya da kapı açıklandığında/değiştiğinde seyahat üyelerinin cihazlarına anlık bildirim (Expo Push) gönderir.
// JWT doğrulaması kapalıdır (supabase/config.toml); çağıran x-cron-secret başlığıyla doğrulanır
// (değer veritabanında internal_secrets.cron).
import { adminClient } from '../_shared/admin.ts';
import { cachedFlight } from '../_shared/flight-provider.ts';
import { alertKey, alertLevel, alertMessage, cacheTtlMin, gateMessage, gateToAnnounce, localDate, localTime, normalizeFlightNumber } from '../_shared/flight-status.ts';
import { allowsNotification, normalizePrefs } from '../_shared/notify-prefs.ts';
import { apnsConfig, liveActivityPayload, sendLiveActivity } from '../_shared/apns.ts';
import { boardingIso, flightActivityProps, flightActivityWindow, type FlightActivityLabels } from '../_shared/flight-activity.ts';
import type { FlightStatus } from '../_shared/flight-status.ts';
import { error, json } from '../_shared/http.ts';
import { safeEqual, sendPush, type PushMessage } from '../_shared/push.ts';

const MAX_RESERVATIONS = 200;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return error('bad_request', 405, 'POST only');
  const admin = adminClient();
  const key = Deno.env.get('AERODATABOX_KEY');
  if (!admin) return error('not_configured', 503);

  const { data: secret } = await admin.from('internal_secrets').select('value').eq('key', 'cron').maybeSingle();
  const given = req.headers.get('x-cron-secret') ?? '';
  if (!secret?.value || !safeEqual(given, secret.value)) return error('unauthorized', 401);
  if (!key) return json({ ok: true, configured: false });

  const now = Date.now();
  const apns = apnsConfig((n) => Deno.env.get(n));

  /**
   * Kilit ekranındaki uçuş kartlarını (Canlı Etkinlik) APNs ile günceller: içerik değiştiyse gönderir, uçuş penceresi
   * bittiyse kartı kapatır, geçersiz token'ları siler. Etiketler kartı başlatan telefonun dilindedir.
   */
  // deno-lint-ignore no-explicit-any
  async function updateLiveActivities(r: any, number: string, status: FlightStatus) {
    const { data: cards } = await admin!.from('live_activity_tokens').select('token, labels, last_sent').eq('reservation_id', r.id);
    if (!cards?.length) return;
    const details = (r.details ?? {}) as Record<string, unknown>;
    const scheduledDepart = status.departure.scheduled_utc ?? r.starts_at;
    const open = flightActivityWindow(scheduledDepart, status.arrival.scheduled_utc ?? r.ends_at, now);
    for (const card of cards) {
      const labels = card.labels as FlightActivityLabels;
      if (!labels || typeof labels.gate !== 'string' || typeof labels.departure !== 'string') continue;
      const props = flightActivityProps({
        number,
        route: r.origin_code && r.destination_code ? `${r.origin_code} → ${r.destination_code}` : String(r.title ?? number),
        scheduledDepart,
        revisedDepart: status.departure.revised_utc,
        scheduledArrive: status.arrival.scheduled_utc ?? r.ends_at,
        revisedArrive: status.arrival.revised_utc,
        state: status.state,
        delayMin: status.departure.delay_min,
        terminal: status.departure.terminal ?? (typeof details.terminal === 'string' ? details.terminal : null),
        gate: status.departure.gate ?? (typeof details.gate === 'string' ? details.gate : null),
        checkInDesk: status.departure.check_in_desk ?? null,
        belt: status.arrival.baggage_belt,
        boarding: boardingIso(typeof details.boarding_time === 'string' ? details.boarding_time : null, scheduledDepart, r.start_timezone),
        nowMs: now,
        labels,
        clock: (iso) => localTime(iso, r.start_timezone, 'en-GB'),
      });
      const sig = open ? JSON.stringify([props.status, props.countLabel, props.targetMs, props.line, props.detail, props.icon]) : 'ended';
      if (sig === card.last_sent) continue;
      const payload = liveActivityPayload('Flight', props, { event: open ? 'update' : 'end', nowMs: now, staleMs: open ? Math.max(props.targetMs, now) + 30 * 60_000 : null });
      const result = await sendLiveActivity(apns!, card.token as string, payload);
      if (result === 'gone' || (!open && result === 'ok')) await admin!.from('live_activity_tokens').delete().eq('token', card.token);
      else if (result === 'ok') await admin!.from('live_activity_tokens').update({ last_sent: sig }).eq('token', card.token);
    }
  }
  const { data: reservations, error: dbErr } = await admin
    .from('reservations')
    .select('id, trip_id, title, starts_at, ends_at, start_timezone, origin_code, destination_code, details')
    .eq('type', 'flight')
    .eq('is_cancelled', false)
    .gte('starts_at', new Date(now - 12 * 3600_000).toISOString())
    .lte('starts_at', new Date(now + 24 * 3600_000).toISOString())
    .order('starts_at')
    .limit(MAX_RESERVATIONS);
  if (dbErr) {
    console.error('flight-watch: reservations', dbErr.message);
    return error('bad_request', 500, 'db_error');
  }

  let checked = 0;
  let sent = 0;
  const dead: string[] = [];
  for (const r of reservations ?? []) {
    const number = normalizeFlightNumber((r.details as Record<string, unknown> | null)?.flight_number);
    if (!number) continue;
    const toDeparture = (Date.parse(r.starts_at) - now) / 60_000;
    const sinceArrival = r.ends_at ? (now - Date.parse(r.ends_at)) / 60_000 : -Infinity;
    const ttl = cacheTtlMin(toDeparture, sinceArrival);
    if (ttl === null) continue;

    const got = await cachedFlight(admin, key, { number, date: localDate(r.starts_at, r.start_timezone), origin: (r.origin_code ?? '').toUpperCase().slice(0, 4), ttlMin: ttl, now });
    checked++;
    if (!got) continue;
    if (apns) await updateLiveActivities(r, number, got.status);
    // Gönderilecek bildirimler: rötar/iptal ve kapı (ilk açıklama ya da değişiklik). Her biri imzasıyla bir kez gider.
    const pending: { sig: string; text: (language: string) => { title: string; body: string } }[] = [];
    const level = alertLevel(got.status);
    if (level !== 'none') {
      const revised = got.status.departure.revised_utc;
      pending.push({
        sig: alertKey(level, got.status),
        text: (language) => alertMessage(language, level, { number, time: revised ? localTime(revised, r.start_timezone, language) : '', min: got.status.departure.delay_min }),
      });
    }
    const gate = gateToAnnounce(got.status);
    if (gate) {
      const { data: gates } = await admin.from('flight_alerts_sent').select('alert_key').eq('reservation_id', r.id).like('alert_key', 'gate:%');
      const changed = (gates ?? []).length > 0;
      pending.push({ sig: `gate:${gate}`, text: (language) => gateMessage(language, { number, gate, terminal: got.status.departure.terminal, changed }) });
    }

    for (const alert of pending) {
      const { data: already } = await admin.from('flight_alerts_sent').select('reservation_id').eq('reservation_id', r.id).eq('alert_key', alert.sig).maybeSingle();
      if (already) continue;
      // Seyahatin tüm üyeleri (sahip ve davetliler) bilgilendirilir; uçuş bildirimini kapatanlar hariç.
      const { data: members } = await admin.from('trip_members').select('user_id').eq('trip_id', r.trip_id);
      const ids = (members ?? []).map((m) => m.user_id as string);
      // Önce işaretlenir (gönderim yarıda kalsa bile aynı bildirim tekrar tekrar gitmez).
      await admin.from('flight_alerts_sent').upsert({ reservation_id: r.id, alert_key: alert.sig });
      if (ids.length === 0) continue;
      const [{ data: tokens }, { data: profiles }] = await Promise.all([
        admin.from('push_tokens').select('token, user_id').in('user_id', ids),
        admin.from('profiles').select('id, preferred_language, notification_prefs').in('id', ids),
      ]);
      const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
      const at = new Date();
      const messages: PushMessage[] = (tokens ?? []).flatMap((t) => {
        const profile = byId.get(t.user_id as string);
        if (!allowsNotification(normalizePrefs(profile?.notification_prefs), 'flights', at)) return [];
        const { title, body } = alert.text((profile?.preferred_language as string) ?? 'en');
        return [{ to: t.token as string, title, body, data: { url: `/trip/${r.trip_id}` }, sound: 'default', priority: 'high' } as PushMessage];
      });
      if (messages.length > 0) {
        dead.push(...(await sendPush(messages, 'flight-watch')));
        sent += messages.length;
      }
    }
  }
  if (dead.length > 0) await admin.from('push_tokens').delete().in('token', dead);
  return json({ ok: true, configured: true, checked, sent });
});
