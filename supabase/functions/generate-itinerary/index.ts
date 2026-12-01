// Seyahat için AI ile gün gün, saatlik rota üretir ve yeni plan sürümü olarak kaydeder.
//
// İstek:  POST { "trip_id": "<uuid>" }   (Authorization: Bearer <kullanıcı JWT>)
// Yanıt:  { "plan_version_id", "days_planned", "days_total", "truncated" }
//
// Ücretsiz planda en fazla FREE_MAX_DAYS gün planlanır (daha uzunsa truncated: true).
// Gerekli sunucu sırları: GEMINI_API_KEY, isteğe bağlı GEMINI_MODEL.
// İsteğe bağlı: GOOGLE_MAPS_API_KEY (mekan doğrulama), AFFILIATE_* (bilet bağlantıları).
import { adminClient } from '../_shared/admin.ts';
import { consumeQuota, userClient } from '../_shared/auth.ts';
import { airportTransferMinutes } from '../_shared/airport.ts';
import { destinationCoords, enrichDays, googleConfig } from '../_shared/enrich.ts';
import { DEFAULT_GEMINI_MODEL, GeminiError, generateJson } from '../_shared/gemini.ts';
import { corsHeaders, error, json } from '../_shared/http.ts';
import {
  buildItineraryPrompt,
  planOptionRules,
  sanitizePlanOptions,
  type PlanOptions,
  datesBetween,
  fixedItemsByDate,
  ITINERARY_RESPONSE_SCHEMA,
  normalizeItinerary,
  timezonesByDate,
  toPlanPayload,
} from '../_shared/itinerary.ts';
import { preferenceRule } from '../_shared/report.ts';
import { loadPastInsights, loadProfile, loadTrip } from '../_shared/trip-context.ts';

const DEFAULT_MODEL = DEFAULT_GEMINI_MODEL;
// Ücretsiz planda da tüm seyahat planlanır; maliyet için yalnızca çok uzun seyahatler 10 günde kesilir.
const FREE_MAX_DAYS = 10;
const MAX_DAYS = 30;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return error('bad_request', 405, 'POST only');

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return error('not_configured', 503, 'GEMINI_API_KEY is not set');

  const auth = await userClient(req);
  if (!auth) return error('unauthorized', 401);
  const { supabase, user } = auth;

  let tripId: unknown;
  let options: PlanOptions = {};
  try {
    const body = await req.json();
    tripId = body?.trip_id;
    options = sanitizePlanOptions(body?.options);
  } catch {
    return error('bad_request', 400, 'body must be JSON');
  }
  if (typeof tripId !== 'string') return error('bad_request', 400, 'trip_id is required');

  const trip = await loadTrip(supabase, tripId, await loadProfile(supabase, user.id));
  if (!trip) return error('not_found', 404);
  if (!trip.startDate || !trip.endDate) return error('bad_request', 400, 'trip has no dates');

  let quota;
  try {
    quota = await consumeQuota(supabase, 'itinerary_generation', tripId);
  } catch (e) {
    console.error('generate-itinerary: quota failed', e instanceof Error ? e.message : String(e));
    return error('bad_request', 400, 'quota_failed');
  }
  if (!quota.allowed) return error('quota_exceeded', 402);

  const allDates = datesBetween(trip.startDate, trip.endDate, MAX_DAYS);
  const dates = quota.plan === 'free' ? allDates.slice(0, FREE_MAX_DAYS) : allDates;
  const timezones = timezonesByDate(dates, trip.reservations);
  const fixed = fixedItemsByDate(dates, trip.reservations);

  // Dönüş günü için otelden havalimanına gerçek yol süresi (varsa); yoksa plan 60 dk varsayar.
  const google = googleConfig();
  const ctx = { ...trip.ctx, airport_transfer_min: trip.ctx.departure_time ? await airportTransferMinutes({ apiKey: google.apiKey, reservations: trip.reservations, manualAirport: trip.ctx.departure_airport, language: trip.ctx.language }) : null };

  let raw: unknown;
  try {
    raw = await generateJson({
      apiBase: Deno.env.get('GEMINI_API_BASE'),
      apiKey,
      model: Deno.env.get('GEMINI_MODEL') ?? DEFAULT_MODEL,
      prompt: buildItineraryPrompt(
        // Bu seyahat için seçilen ilgi alanları profildekilerin yerine geçer.
        options.interests ? { ...ctx, interests: options.interests } : ctx,
        dates,
        fixed,
        timezones,
        [...planOptionRules(options), preferenceRule(await loadPastInsights(supabase, tripId))].filter((r): r is string => r !== null),
      ),
      responseSchema: ITINERARY_RESPONSE_SCHEMA,
      timeoutMs: 120_000,
    });
  } catch (e) {
    const message = e instanceof GeminiError ? e.message : String(e);
    console.error('generate-itinerary: AI failed', message);
    return error('ai_failed', 502);
  }

  const { summary, days } = normalizeItinerary(raw, { dates, fixed, timezones, currency: trip.ctx.currency });
  const nearByCity = await destinationCoords(supabase, trip.destinations, trip.ctx.language);
  const payload = await enrichDays(toPlanPayload(days), { language: trip.ctx.language, nearByCity });
  const { data: planVersionId, error: saveError } = await supabase.rpc('save_plan_version', {
    p_trip_id: tripId,
    p_reason: 'initial',
    p_days: payload,
    p_summary: summary,
  });
  if (saveError) {
    console.error('generate-itinerary: save failed', saveError.message);
    return error('bad_request', 400, 'save_failed');
  }
  // Davet ödülü: arkadaşı davet eden, davet edilen gerçekten ilk planını üretince 7 gün Pro kazanır.
  // Yalnızca sunucu verebilir (istemci kota kaydı ya da plan satırı ekleyerek ödül alamaz).
  await adminClient()
    ?.rpc('reward_referrer', { p_user: user.id })
    .then(({ error: rewardError }) => rewardError && console.warn('generate-itinerary: referral reward failed', rewardError.message));

  return json({
    plan_version_id: planVersionId,
    days_planned: dates.length,
    days_total: allDates.length,
    truncated: dates.length < allDates.length,
    quota: { plan: quota.plan, remaining: quota.remaining },
  });
});
