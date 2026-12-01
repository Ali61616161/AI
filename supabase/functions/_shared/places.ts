// Google Places API (New) — Text Search. Yakındaki açık yerler, otel önerileri ve
// AI'ın önerdiği mekanları doğrulama için kullanılır. İstek gövdesindeki ve alan
// maskesindeki her alan google/schema.json'daki resmi şemayla test edilir.
//
// Sunucu sırrı: GOOGLE_MAPS_API_KEY (Places API ve Weather API açık olmalı).
// GOOGLE_PLACES_API_BASE sadece testlerde kullanılır.

export const PLACES_API_BASE = 'https://places.googleapis.com';
export const SEARCH_TEXT_PATH = 'v1/places:searchText';

/** Place nesnesinden istenen alanlar (alan maskesinde "places." ön ekiyle). */
export const PLACE_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'shortFormattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'priceLevel',
  'priceRange',
  'googleMapsUri',
  'primaryType',
  'businessStatus',
  'currentOpeningHours.openNow',
] as const;

/** Doğrulamada açık/kapalı bilgisi gerekmez; daha ucuz alan seti. */
export const VERIFY_FIELDS = PLACE_FIELDS.filter((f) => f !== 'currentOpeningHours.openNow');

export function fieldMask(fields: readonly string[]): string {
  return fields.map((f) => `places.${f}`).join(',');
}

export type PriceLevel = 'PRICE_LEVEL_FREE' | 'PRICE_LEVEL_INEXPENSIVE' | 'PRICE_LEVEL_MODERATE' | 'PRICE_LEVEL_EXPENSIVE' | 'PRICE_LEVEL_VERY_EXPENSIVE';

export type SearchTextRequest = {
  textQuery: string;
  languageCode?: string;
  includedType?: string;
  strictTypeFiltering?: boolean;
  openNow?: boolean;
  minRating?: number;
  priceLevels?: PriceLevel[];
  rankPreference?: 'DISTANCE' | 'RELEVANCE';
  pageSize?: number;
  locationBias?: { circle: { center: { latitude: number; longitude: number }; radius: number } };
};

export type Place = {
  id: string;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  ratingCount: number | null;
  priceLevel: number | null;
  /** Google'ın bildirdiği gerçek fiyat aralığı; yoksa null. */
  priceRange: PriceRange | null;
  mapsUrl: string | null;
  type: string | null;
  status: string | null;
  openNow: boolean | null;
  distanceM: number | null;
};

// ---------------------------------------------------------------------------
// İstekler
// ---------------------------------------------------------------------------

/** "Yakında şu an açık" kategorileri → Places tipi (Table A). */
export const NEARBY_CATEGORIES = {
  restaurant: { type: 'restaurant', query: 'restaurant' },
  cafe: { type: 'cafe', query: 'cafe' },
  museum: { type: 'museum', query: 'museum' },
  attraction: { type: 'tourist_attraction', query: 'tourist attraction' },
  pharmacy: { type: 'pharmacy', query: 'pharmacy' },
  supermarket: { type: 'supermarket', query: 'supermarket' },
  atm: { type: 'atm', query: 'atm' },
  bar: { type: 'bar', query: 'bar' },
  bakery: { type: 'bakery', query: 'bakery' },
  dessert: { type: 'dessert_shop', query: 'dessert' },
  park: { type: 'park', query: 'park' },
} as const;

export type NearbyCategory = keyof typeof NEARBY_CATEGORIES;

export function isNearbyCategory(value: unknown): value is NearbyCategory {
  return typeof value === 'string' && Object.hasOwn(NEARBY_CATEGORIES, value);
}

const circle = (lat: number, lng: number, radius: number) => ({ circle: { center: { latitude: lat, longitude: lng }, radius } });

/** Konuma yakın, şu an açık yerler. searchNearby'de openNow olmadığı için Text Search kullanılır. */
export function openNowRequest(input: { lat: number; lng: number; category: NearbyCategory; language: string; radius?: number; pageSize?: number; keyword?: string | null }): SearchTextRequest {
  const c = NEARBY_CATEGORIES[input.category];
  return {
    // Kullanıcının istediği özel kelime (ör. "vegan", "deniz manzaralı") aramaya eklenir; tür filtresi korunur.
    textQuery: input.keyword ? `${input.keyword} ${c.query}` : c.query,
    includedType: c.type,
    strictTypeFiltering: true,
    openNow: true,
    // Google Haritalar gibi: alaka (popülerlik + yakınlık); sonuçlar rankNearby ile yeniden tartılır.
    rankPreference: 'RELEVANCE',
    locationBias: circle(input.lat, input.lng, input.radius ?? 1500),
    pageSize: input.pageSize ?? 10,
    languageCode: input.language,
  };
}

const HOTEL_RULES: Record<string, { query: string; minRating: number }> = {
  low: { query: 'budget hotel', minRating: 3.5 },
  mid: { query: 'hotel', minRating: 4 },
  lux: { query: 'luxury hotel', minRating: 4.5 },
};

/**
 * Bütçeye göre otel araması. Oteller için Google çoğu zaman fiyat seviyesi vermediği
 * için priceLevels yerine sorgu ve en düşük puanla filtrelenir.
 */
export function hotelRequest(input: { city: string; budget: string; language: string; lat?: number | null; lng?: number | null }): SearchTextRequest {
  const rule = HOTEL_RULES[input.budget] ?? HOTEL_RULES.mid;
  return {
    textQuery: `${rule.query} in ${input.city}`,
    includedType: 'lodging',
    minRating: rule.minRating,
    rankPreference: 'RELEVANCE',
    pageSize: 8,
    languageCode: input.language,
    ...(input.lat != null && input.lng != null ? { locationBias: circle(input.lat, input.lng, 5000) } : {}),
  };
}

/** AI'ın önerdiği mekanı adıyla bulur; varsa yakın bir konuma göre önceliklendirir. */
export function verifyRequest(input: { placeName: string; city: string | null; language: string; near?: { lat: number; lng: number } | null }): SearchTextRequest {
  return {
    textQuery: input.city && !input.placeName.toLowerCase().includes(input.city.toLowerCase()) ? `${input.placeName}, ${input.city}` : input.placeName,
    // Birkaç aday istenir; zincir işletmelerde (ör. başka ilçedeki şube) şehir merkezine en yakını seçilir.
    pageSize: 5,
    languageCode: input.language,
    ...(input.near ? { locationBias: circle(input.near.lat, input.near.lng, 20000) } : {}),
  };
}

/** Şehrin merkez koordinatı (hava durumu ve otel araması için). */
export function cityRequest(city: string, language: string): SearchTextRequest {
  return { textQuery: city, includedType: 'locality', pageSize: 1, languageCode: language };
}

// ---------------------------------------------------------------------------
// Yanıt
// ---------------------------------------------------------------------------

const PRICE_LEVELS: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

/** İki koordinat arası yaklaşık mesafe (metre, haversine). */
/** Puanı az yorumlu yerlerin şişirmemesi için ortalamaya çekilen yorum sayısı ve ortalama. */
const PRIOR_COUNT = 30;
const PRIOR_RATING = 4.0;

/**
 * Yakındaki yerlerin sırası, Google Haritalar gibi: yorum sayısıyla düzeltilmiş puan × popülerlik × yakınlık.
 * Çok yakın ama az bilinen yer, biraz uzaktaki çok sevilen yerin önüne kendiliğinden geçmez; arama
 * yarıçapının 3 katından uzak sonuçlar atılır.
 */
export function rankNearby<T extends Pick<Place, 'rating' | 'ratingCount' | 'distanceM'>>(places: T[], radiusM: number): T[] {
  const score = (p: T) => {
    const count = Math.max(p.ratingCount ?? 0, 0);
    const rating = (((p.rating ?? PRIOR_RATING) * count + PRIOR_RATING * PRIOR_COUNT) / (count + PRIOR_COUNT)) / 5;
    const popularity = 0.6 + 0.4 * Math.min(1, Math.log10(1 + count) / 3.5);
    const proximity = p.distanceM === null ? 0.5 : 1 / (1 + Math.pow(p.distanceM / radiusM, 1.5));
    return rating * popularity * proximity;
  };
  return places
    .filter((p) => p.distanceM === null || p.distanceM <= radiusM * 3)
    .map((p, i) => ({ p, i, s: score(p) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p);
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(h)));
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Google'ın işletme için bildirdiği gerçek fiyat aralığı (kişi başı olmayabilir). */
export type PriceRange = { min: number | null; max: number | null; currency: string };

export function normalizePriceRange(raw: unknown): PriceRange | null {
  // deno-lint-ignore no-explicit-any
  const r = raw as any;
  const money = (m: { units?: unknown; nanos?: unknown } | undefined) => {
    const v = Number(m?.units ?? 0) + Number(m?.nanos ?? 0) / 1e9;
    return m && Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  };
  const currency = str(r?.startPrice?.currencyCode) ?? str(r?.endPrice?.currencyCode);
  const min = money(r?.startPrice);
  const max = money(r?.endPrice);
  if (!currency || !/^[A-Z]{3}$/.test(currency) || (min === null && max === null)) return null;
  return { min, max, currency };
}

export function normalizePlace(raw: unknown, origin?: { lat: number; lng: number } | null): Place | null {
  if (!raw || typeof raw !== 'object') return null;
  // deno-lint-ignore no-explicit-any
  const p = raw as any;
  const id = str(p.id);
  const name = str(p.displayName?.text);
  if (!id || !name) return null;
  const lat = num(p.location?.latitude);
  const lng = num(p.location?.longitude);
  const rating = num(p.rating);
  return {
    id,
    name,
    address: str(p.shortFormattedAddress) ?? str(p.formattedAddress),
    lat,
    lng,
    rating: rating === null ? null : Math.round(Math.min(Math.max(rating, 0), 5) * 10) / 10,
    ratingCount: num(p.userRatingCount),
    priceLevel: typeof p.priceLevel === 'string' && p.priceLevel in PRICE_LEVELS ? PRICE_LEVELS[p.priceLevel] : null,
    priceRange: normalizePriceRange(p.priceRange),
    mapsUrl: typeof p.googleMapsUri === 'string' && p.googleMapsUri.startsWith('https://') ? p.googleMapsUri : null,
    type: str(p.primaryType),
    status: str(p.businessStatus),
    openNow: typeof p.currentOpeningHours?.openNow === 'boolean' ? p.currentOpeningHours.openNow : null,
    distanceM: origin && lat !== null && lng !== null ? distanceMeters(origin, { lat, lng }) : null,
  };
}

export class PlacesError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
  }
}

export async function searchText(options: {
  apiKey: string;
  body: SearchTextRequest;
  fields?: readonly string[];
  origin?: { lat: number; lng: number } | null;
  fetchImpl?: typeof fetch;
  apiBase?: string;
  timeoutMs?: number;
}): Promise<Place[]> {
  const doFetch = options.fetchImpl ?? fetch;
  const res = await doFetch(`${options.apiBase ?? PLACES_API_BASE}/${SEARCH_TEXT_PATH}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'X-Goog-Api-Key': options.apiKey,
      'X-Goog-FieldMask': fieldMask(options.fields ?? PLACE_FIELDS),
    },
    body: JSON.stringify(options.body),
    signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
  }).catch((e) => {
    throw new PlacesError(`places request failed: ${e instanceof Error ? e.message : String(e)}`, null);
  });
  if (!res.ok) throw new PlacesError(`places http ${res.status}: ${(await res.text()).slice(0, 300)}`, res.status);
  const data = await res.json();
  return (Array.isArray(data?.places) ? data.places : [])
    .map((p: unknown) => normalizePlace(p, options.origin))
    .filter((p: Place | null): p is Place => p !== null);
}

// ---------------------------------------------------------------------------
// Plan kalemlerini doğrulama
// ---------------------------------------------------------------------------

/** Doğrulanacak kalem: place_name'i olan, kilitli olmayan, ulaşım dışı duraklar. */
export type VerifiableItem = {
  kind: string;
  place_name: string | null;
  address?: string | null;
  is_locked: boolean;
  google_place_id?: string | null;
};

export type PlaceFields = {
  google_place_id: string;
  place_name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  rating_count: number | null;
  maps_url: string | null;
  place_status: string | null;
  place_checked_at: string;
};

export function needsVerification(item: VerifiableItem): boolean {
  return Boolean(item.place_name) && !item.is_locked && !item.google_place_id && item.kind !== 'transport' && item.kind !== 'free_time';
}

/** Bulunan mekan, kalemin önerildiği bölgeden çok uzaksa (başka şehirdeki aynı isim) kabul edilmez. */
export const MAX_DISTANCE_M = 30_000;

/** Adaylar arasında verilen noktaya en yakın olan; nokta yoksa ilk aday. Konumsuz adaylar sona kalır. */
export function pickNearest(places: Place[], near: { lat: number; lng: number } | null | undefined): Place | undefined {
  if (!near) return places[0];
  const withDistance = places.map((p, i) => ({ p, i, d: p.lat !== null && p.lng !== null ? distanceMeters(near, { lat: p.lat, lng: p.lng }) : Infinity }));
  withDistance.sort((a, b) => a.d - b.d || a.i - b.i);
  return withDistance[0]?.p;
}

/**
 * Google fiyat aralığı varsa plan kaleminin fiyatını ondan alır: estimated_cost aralığın ortası,
 * cost_min/cost_max aralık (doluysa fiyat Google'dandır, AI tahmini değildir).
 */
export function priceFields(place: Place): { estimated_cost: number; cost_currency: string; cost_min: number; cost_max: number } | null {
  const r = place.priceRange;
  if (!r) return null;
  const min = r.min ?? r.max;
  const max = r.max ?? r.min;
  if (min === null || max === null) return null;
  return { estimated_cost: Math.round(((min + max) / 2) * 100) / 100, cost_currency: r.currency, cost_min: Math.min(min, max), cost_max: Math.max(min, max) };
}

export function placeToFields(place: Place, checkedAt: string): PlaceFields {
  return {
    google_place_id: place.id,
    place_name: place.name,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    rating: place.rating,
    rating_count: place.ratingCount,
    maps_url: place.mapsUrl,
    place_status: place.status,
    place_checked_at: checkedAt,
  };
}

/**
 * Günlerdeki mekanları Google Places ile doğrular ve kalemlere yer kimliği, konum,
 * puan ve harita bağlantısı ekler. Hata olursa kalem olduğu gibi kalır; doğrulama
 * planın kaydedilmesini asla engellemez. Aynı mekan bir kez sorgulanır.
 */
export async function verifyPlanDays<T extends VerifiableItem, D extends { city: string | null; items: T[] }>(
  days: D[],
  options: {
    apiKey: string;
    language: string;
    /** Şehir adına (küçük harf) göre merkez koordinatı; bulunan mekan buna yakın olmalı. */
    nearByCity?: Record<string, { lat: number; lng: number }>;
    near?: { lat: number; lng: number } | null;
    /** Aynı istek içinde tekrar sorgulamamak için paylaşılan sonuçlar. */
    cache?: Map<string, Place | null>;
    fetchImpl?: typeof fetch;
    apiBase?: string;
    maxLookups?: number;
    concurrency?: number;
    now?: Date;
  },
): Promise<{ days: D[]; lookups: number; verified: number; failed: number }> {
  const checkedAt = (options.now ?? new Date()).toISOString();
  const keyOf = (item: T, city: string | null) => `${item.place_name!.trim().toLowerCase()}|${(city ?? '').toLowerCase()}`;
  const nearOf = (city: string | null) => (city ? options.nearByCity?.[city.toLowerCase()] : undefined) ?? options.near ?? null;
  const results = options.cache ?? new Map<string, Place | null>();
  const queue = new Map<string, { placeName: string; city: string | null; near: { lat: number; lng: number } | null }>();
  for (const day of days) {
    for (const item of day.items) {
      const key = needsVerification(item) ? keyOf(item, day.city) : null;
      if (key && !results.has(key) && !queue.has(key) && queue.size < (options.maxLookups ?? 40)) {
        queue.set(key, { placeName: item.place_name!.trim(), city: day.city, near: nearOf(day.city) });
      }
    }
  }

  let failed = 0;
  const entries = [...queue.entries()];
  let next = 0;
  async function worker() {
    while (next < entries.length) {
      const [key, q] = entries[next++];
      try {
        const place = pickNearest(
          await searchText({
            apiKey: options.apiKey,
            body: verifyRequest({ ...q, language: options.language }),
            fields: VERIFY_FIELDS,
            fetchImpl: options.fetchImpl,
            apiBase: options.apiBase,
          }),
          q.near,
        );
        const tooFar = place && q.near && place.lat !== null && place.lng !== null && distanceMeters(q.near, { lat: place.lat, lng: place.lng }) > MAX_DISTANCE_M;
        results.set(key, place && !tooFar ? place : null);
      } catch (e) {
        failed++;
        console.warn('place verification failed', e instanceof Error ? e.message : String(e));
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(options.concurrency ?? 5, entries.length) }, worker));

  let verified = 0;
  const out = days.map((day) => ({
    ...day,
    items: day.items.map((item) => {
      if (!needsVerification(item)) return item;
      const place = results.get(keyOf(item, day.city));
      if (!place) return item;
      verified++;
      return { ...item, ...placeToFields(place, checkedAt), address: place.address ?? item.address ?? null, ...(priceFields(place) ?? {}) };
    }),
  }));
  return { days: out, lookups: entries.length, verified, failed };
}

// ---------------------------------------------------------------------------
// Mekân kartı: Place Details (New) + fotoğraflar
// ---------------------------------------------------------------------------

/** Mekân kartı için istenen alanlar (GET alan maskesi, "places." öneki yok). */
export const PLACE_DETAIL_FIELDS = [
  'id',
  'priceRange',
  'displayName',
  'primaryTypeDisplayName',
  'formattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'priceLevel',
  'googleMapsUri',
  'websiteUri',
  'nationalPhoneNumber',
  'editorialSummary',
  'businessStatus',
  'currentOpeningHours.openNow',
  'regularOpeningHours.weekdayDescriptions',
  'photos',
  // Yorumlar: özet ve fiyat aralığıyla aynı ücret kademesinde (Enterprise + Atmosphere); ek maliyet yok.
  'reviews',
] as const;

/** Kartta gösterilen en fazla yorum ve yorum metni uzunluğu. */
export const MAX_PLACE_REVIEWS = 3;
const MAX_REVIEW_CHARS = 600;

export type PlaceReview = { author: string | null; authorUrl: string | null; photo: string | null; rating: number | null; when: string | null; text: string; maps: string | null };

export const MAX_PLACE_PHOTOS = 4;
export const PHOTO_WIDTH_PX = 900;

/** Google yer kimlikleri harf, rakam, "-" ve "_" içerir. */
export const PLACE_ID_PATTERN = /^[A-Za-z0-9_-]{10,200}$/;
const PHOTO_NAME_PATTERN = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export type PlacePhotoRef = { name: string; author: string | null; authorUrl: string | null };

export type PlaceDetails = Omit<Place, 'distanceM' | 'openNow'> & {
  typeLabel: string | null;
  website: string | null;
  phone: string | null;
  summary: string | null;
  openNow: boolean | null;
  hours: string[];
  photoRefs: PlacePhotoRef[];
  reviews: PlaceReview[];
};

const httpsUrl = (v: unknown) => (typeof v === 'string' && v.startsWith('https://') ? v : null);

export function normalizePlaceDetails(raw: unknown): PlaceDetails | null {
  const base = normalizePlace(raw);
  if (!base) return null;
  // deno-lint-ignore no-explicit-any
  const p = raw as any;
  const hours: string[] = Array.isArray(p.regularOpeningHours?.weekdayDescriptions)
    ? p.regularOpeningHours.weekdayDescriptions.map(str).filter((h: string | null): h is string => h !== null).slice(0, 7)
    : [];
  const photoRefs: PlacePhotoRef[] = (Array.isArray(p.photos) ? p.photos : [])
    // deno-lint-ignore no-explicit-any
    .filter((ph: any) => typeof ph?.name === 'string' && PHOTO_NAME_PATTERN.test(ph.name))
    .slice(0, MAX_PLACE_PHOTOS)
    // deno-lint-ignore no-explicit-any
    .map((ph: any) => ({ name: ph.name, author: str(ph.authorAttributions?.[0]?.displayName), authorUrl: httpsUrl(ph.authorAttributions?.[0]?.uri) }));
  // Google'ın "en alakalı" sırasıyla ilk yorumlar; metni olmayanlar atlanır. Yazar adı ve bağlantısı (Google'ın
  // atıf kuralı gereği) birlikte gösterilir.
  const reviews: PlaceReview[] = (Array.isArray(p.reviews) ? p.reviews : [])
    // deno-lint-ignore no-explicit-any
    .map((r: any) => {
      const text = str(r?.text?.text) ?? str(r?.originalText?.text);
      const rating = typeof r?.rating === 'number' && r.rating >= 1 && r.rating <= 5 ? Math.round(r.rating) : null;
      return text
        ? {
            author: str(r.authorAttribution?.displayName),
            authorUrl: httpsUrl(r.authorAttribution?.uri),
            photo: httpsUrl(r.authorAttribution?.photoUri),
            rating,
            when: str(r.relativePublishTimeDescription),
            text: text.length > MAX_REVIEW_CHARS ? `${text.slice(0, MAX_REVIEW_CHARS - 1).trimEnd()}…` : text,
            maps: httpsUrl(r.googleMapsUri),
          }
        : null;
    })
    .filter((r: PlaceReview | null): r is PlaceReview => r !== null)
    .slice(0, MAX_PLACE_REVIEWS);
  const { distanceM: _distance, ...rest } = base;
  return {
    ...rest,
    reviews,
    typeLabel: str(p.primaryTypeDisplayName?.text),
    website: httpsUrl(p.websiteUri),
    phone: str(p.nationalPhoneNumber),
    summary: str(p.editorialSummary?.text),
    hours,
    photoRefs,
  };
}

async function googleGet(url: string, apiKey: string, fieldMask: string | null, fetchImpl: typeof fetch | undefined, timeoutMs = 10_000): Promise<unknown> {
  const res = await (fetchImpl ?? fetch)(url, {
    headers: { 'X-Goog-Api-Key': apiKey, ...(fieldMask ? { 'X-Goog-FieldMask': fieldMask } : {}) },
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((e) => {
    throw new PlacesError(`places request failed: ${e instanceof Error ? e.message : String(e)}`, null);
  });
  if (!res.ok) throw new PlacesError(`places http ${res.status}: ${(await res.text()).slice(0, 300)}`, res.status);
  return res.json();
}

/** Yer kimliğiyle mekân ayrıntıları (GET v1/places/{id}). */
export async function fetchPlaceDetails(options: { apiKey: string; placeId: string; language: string; fetchImpl?: typeof fetch; apiBase?: string }): Promise<PlaceDetails | null> {
  if (!PLACE_ID_PATTERN.test(options.placeId)) return null;
  const url = `${options.apiBase ?? PLACES_API_BASE}/v1/places/${options.placeId}?languageCode=${encodeURIComponent(options.language)}`;
  return normalizePlaceDetails(await googleGet(url, options.apiKey, PLACE_DETAIL_FIELDS.join(','), options.fetchImpl));
}

/**
 * Fotoğraf için kısa ömürlü, anahtarsız bir görsel adresi. skipHttpRedirect ile Google
 * görselin kendisi yerine adresini döndürür; böylece API anahtarı istemciye hiç gitmez.
 */
export async function fetchPhotoUri(options: { apiKey: string; photoName: string; maxWidthPx?: number; fetchImpl?: typeof fetch; apiBase?: string }): Promise<string | null> {
  if (!PHOTO_NAME_PATTERN.test(options.photoName)) return null;
  const url = `${options.apiBase ?? PLACES_API_BASE}/v1/${options.photoName}/media?maxWidthPx=${options.maxWidthPx ?? PHOTO_WIDTH_PX}&skipHttpRedirect=true`;
  const data = (await googleGet(url, options.apiKey, null, options.fetchImpl)) as { photoUri?: unknown };
  return httpsUrl(data?.photoUri);
}
