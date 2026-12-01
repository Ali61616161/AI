// Kameradan "Bu ne?": fotoğraftaki bina, anıt, heykel, tablo ya da manzarayı tanır; kısa açıklama ve tarihçe verir.
// Konum (varsa) yalnızca ipucudur; emin değilse model bunu söyler, uydurmaz.

export const LANDMARK_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    recognized: { type: 'BOOLEAN', description: 'true only if the specific landmark, artwork or place is identified with reasonable certainty' },
    kind: { type: 'STRING', enum: ['building', 'monument', 'statue', 'artwork', 'museum_object', 'nature', 'street', 'other'] },
    name: { type: 'STRING', description: 'Name in the target language (keep the local official name in parentheses if different)' },
    summary: { type: 'STRING', description: 'What it is, 1-2 sentences' },
    history: { type: 'STRING', description: '3-5 sentences of history and why it matters; only well-established facts' },
    facts: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Up to 3 short interesting facts (dates, architect, artist)' },
    tip: { type: 'STRING', description: 'One practical visitor tip, or empty' },
    confidence: { type: 'STRING', enum: ['high', 'medium', 'low'] },
  },
  required: ['recognized', 'kind', 'name', 'summary', 'confidence'],
};

export function buildLandmarkPrompt(targetLanguage: string, near: { lat: number; lng: number; city?: string | null } | null): string {
  const where = near
    ? `The photo was taken near latitude ${near.lat.toFixed(4)}, longitude ${near.lng.toFixed(4)}${near.city ? ` (${near.city})` : ''}. Use this only as a hint.`
    : 'The location is unknown.';
  return `You are a knowledgeable, friendly local guide. Identify what is shown in the photo: a building, monument, statue, painting or sculpture, a museum object, a landscape or a street.

${where}

- If you recognize the specific place or artwork, set recognized true and give its name, what it is, a short history and up to 3 interesting facts (dates, architect, artist, style).
- If you cannot identify the specific thing, set recognized false and confidence "low", describe what is visible (style, era, likely type) in the summary, and do not invent a name, dates or facts. Leave history empty.
- Never make up facts. Prefer fewer, correct sentences. Suitable for a student's school trip report.
- Write everything in ${targetLanguage}.`;
}

export type Landmark = {
  recognized: boolean;
  kind: string;
  name: string | null;
  summary: string;
  history: string | null;
  facts: string[];
  tip: string | null;
  confidence: 'high' | 'medium' | 'low';
};

const KINDS = ['building', 'monument', 'statue', 'artwork', 'museum_object', 'nature', 'street', 'other'];
const clean = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** Model çıktısını güvenli biçime getirir; tanınmadıysa ad ve tarihçe gösterilmez (uydurma önlenir). */
export function normalizeLandmark(raw: unknown): Landmark {
  // deno-lint-ignore no-explicit-any
  const r = (raw && typeof raw === 'object' ? raw : {}) as any;
  const confidence = r.confidence === 'high' || r.confidence === 'medium' ? r.confidence : 'low';
  const recognized = r.recognized === true && confidence !== 'low' && Boolean(clean(r.name, 160));
  return {
    recognized,
    kind: KINDS.includes(r.kind) ? r.kind : 'other',
    name: recognized ? clean(r.name, 160) : null,
    summary: clean(r.summary, 600) ?? '',
    history: recognized ? clean(r.history, 1500) : null,
    facts: recognized ? (Array.isArray(r.facts) ? r.facts : []).map((f: unknown) => clean(f, 240)).filter((f: string | null): f is string => f !== null).slice(0, 3) : [],
    tip: clean(r.tip, 300),
    confidence,
  };
}
