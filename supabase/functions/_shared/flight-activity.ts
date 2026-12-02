// Uçuş Canlı Etkinliği (kilit ekranı / Dynamic Island) içeriği: telefon başlatırken ve sunucu APNs ile güncellerken
// aynı aşama mantığını kullanır (saf). Aşamalar: bagaj teslimi kapanışı → biniş → kalkış → iniş → bagaj bandı.
import { localToUtcIso } from './documents.ts';

/** Kartın etiketleri (telefonda kullanıcının dilinde hazırlanır, sunucu güncellemede aynısını kullanır). */
export type FlightActivityLabels = {
  bagDrop: string;
  boarding: string;
  departure: string;
  landing: string;
  /** Saat satırı için: "Kalkış 14:35", "Biniş 14:05", "İniş 17:10". */
  departAt: string;
  boardAt: string;
  landAt: string;
  gate: string;
  terminal: string;
  belt: string;
  estimated: string;
  /** "{min} dk rötar" */
  delayed: string;
  canceled: string;
  onTime: string;
  landed: string;
  /** "Check-in" (banko satırı) */
  checkIn: string;
  /** Veri yoksa: "Bankoyu ekranlardan kontrol et", "Kapı henüz açıklanmadı", "Bant ekranlarda yazar". */
  deskUnknown: string;
  gatePending: string;
  beltPending: string;
};

export type FlightActivityInput = {
  number: string;
  route: string;
  scheduledDepart: string;
  revisedDepart: string | null;
  scheduledArrive: string | null;
  revisedArrive: string | null;
  state: string;
  delayMin: number;
  terminal: string | null;
  gate: string | null;
  /** Check-in bankosu (yalnızca bazı havalimanlarında gelir). */
  checkInDesk?: string | null;
  belt: string | null;
  /** Biniş kartından okunan biniş saati (kesin); yoksa kalkıştan BOARDING_BEFORE_MIN önce tahmin edilir. */
  boarding: string | null;
  nowMs: number;
  labels: FlightActivityLabels;
  /** Saatleri yerel biçimde yazar ("14:35"). */
  clock: (iso: string) => string;
};

export type FlightActivityProps = {
  title: string;
  status: string;
  /** ok: zamanında · warn: rötar · bad: iptal */
  tone: 'ok' | 'warn' | 'bad';
  countLabel: string;
  targetMs: number;
  fromMs: number;
  /** Kapı · terminal ya da bagaj bandı satırı. */
  line: string;
  /** Saatler ("Kalkış 14:35 · Biniş 14:05"). */
  detail: string;
  icon: 'suitcase.fill' | 'figure.walk' | 'airplane.departure' | 'airplane.arrival' | 'xmark.octagon.fill';
};

/** Bagaj teslimi kalkıştan bu kadar önce kapanır (dk, havayollarının yaygın kuralı; tahmini). */
export const BAG_DROP_BEFORE_MIN = 60;
/** Biniş, kalkıştan bu kadar önce başlar (dk; biniş kartı yoksa tahmin). */
export const BOARDING_BEFORE_MIN = 30;
/** Kart kalkıştan bu kadar önce açılır ve inişten bu kadar sonra kapanır (dk). */
export const SHOW_BEFORE_MIN = 240;
export const SHOW_AFTER_LANDING_MIN = 45;

const ms = (iso: string | null) => (iso ? Date.parse(iso) : NaN);

/** Kart şu an gösterilmeli mi (kalkıştan 4 sa önce ile inişten 45 dk sonra arası; iptalde kalkış saatine kadar)? */
export function flightActivityWindow(scheduledDepart: string, scheduledArrive: string | null, nowMs: number): boolean {
  const dep = ms(scheduledDepart);
  if (!Number.isFinite(dep)) return false;
  const arr = Number.isFinite(ms(scheduledArrive)) ? ms(scheduledArrive) : dep + 3 * 3_600_000;
  return nowMs >= dep - SHOW_BEFORE_MIN * 60_000 && nowMs <= arr + SHOW_AFTER_LANDING_MIN * 60_000;
}

export function flightActivityProps(i: FlightActivityInput): FlightActivityProps {
  const L = i.labels;
  const depart = Number.isFinite(ms(i.revisedDepart)) ? ms(i.revisedDepart) : ms(i.scheduledDepart);
  const arrive = Number.isFinite(ms(i.revisedArrive)) ? ms(i.revisedArrive) : Number.isFinite(ms(i.scheduledArrive)) ? ms(i.scheduledArrive) : depart + 3 * 3_600_000;
  const exactBoarding = Number.isFinite(ms(i.boarding));
  const boarding = exactBoarding ? ms(i.boarding) : depart - BOARDING_BEFORE_MIN * 60_000;
  const bagDrop = depart - BAG_DROP_BEFORE_MIN * 60_000;
  const departIso = new Date(depart).toISOString();
  const base = { title: `${i.number} · ${i.route}`, fromMs: i.nowMs };
  // Bilinmeyen bilgi uydurulmaz: yerine "ekranlardan kontrol et / henüz açıklanmadı" yazılır.
  const terminal = i.terminal ? `${L.terminal} ${i.terminal}` : null;
  const gateLine = [i.gate ? `${L.gate} ${i.gate}` : L.gatePending, terminal].filter(Boolean).join(' · ');
  const deskLine = [i.checkInDesk ? `${L.checkIn} ${i.checkInDesk}` : L.deskUnknown, terminal].filter(Boolean).join(' · ');
  const delayed = i.delayMin >= 15;
  const status = delayed ? L.delayed.replace('{min}', String(i.delayMin)) : L.onTime;
  const tone = delayed ? ('warn' as const) : ('ok' as const);

  if (i.state === 'canceled') {
    return { ...base, status: L.canceled, tone: 'bad', countLabel: '', targetMs: depart, line: '', detail: `${L.departAt} ${i.clock(departIso)}`, icon: 'xmark.octagon.fill' };
  }
  if (i.state === 'arrived' || i.nowMs >= arrive) {
    return { ...base, status: L.landed, tone: 'ok', countLabel: '', targetMs: arrive, line: i.belt ? `${L.belt} ${i.belt}` : L.beltPending, detail: `${L.landAt} ${i.clock(new Date(arrive).toISOString())}`, icon: 'airplane.arrival' };
  }
  if (i.state === 'departed' || i.nowMs >= depart) {
    return { ...base, status, tone, countLabel: L.landing, targetMs: arrive, line: '', detail: `${L.landAt} ${i.clock(new Date(arrive).toISOString())}`, icon: 'airplane.departure' };
  }
  const detail = [`${L.departAt} ${i.clock(departIso)}`, `${L.boardAt} ${i.clock(new Date(boarding).toISOString())}${exactBoarding ? '' : '*'}`].join(' · ');
  if (i.nowMs < bagDrop) {
    return { ...base, status, tone, countLabel: `${L.bagDrop} (${L.estimated})`, targetMs: bagDrop, line: deskLine, detail, icon: 'suitcase.fill' };
  }
  if (i.nowMs < boarding) {
    return { ...base, status, tone, countLabel: exactBoarding ? L.boarding : `${L.boarding} (${L.estimated})`, targetMs: boarding, line: gateLine, detail, icon: 'figure.walk' };
  }
  return { ...base, status, tone, countLabel: L.departure, targetMs: depart, line: gateLine, detail, icon: 'airplane.departure' };
}

/**
 * Biniş kartındaki saatten ("12:25", kalkış yerinin yerel saati) ISO an: kalkışın yerel gününde; kalkıştan sonraya
 * düşerse (gece yarısını geçen uçuş) bir gün öncesi. Geçersizse null.
 */
export function boardingIso(hhmm: string | null, departIso: string, tz: string | null): string | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  let day: string;
  try {
    day = new Intl.DateTimeFormat('en-CA', { timeZone: tz ?? 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(departIso));
  } catch {
    day = departIso.slice(0, 10);
  }
  const iso = localToUtcIso(`${day}T${hhmm.trim().padStart(5, '0')}`, tz);
  return Date.parse(iso) > Date.parse(departIso) ? new Date(Date.parse(iso) - 86_400_000).toISOString() : iso;
}

/** Uygulama içi uçuş adımları: her adımda gerçek veri, tahmin ya da "bilinmiyor" (null) ayrı gösterilir. */
export type FlightStep = { key: 'checkIn' | 'bagDrop' | 'gate' | 'boarding' | 'belt'; value: string | null; estimated: boolean; done: boolean };

export function flightSteps(i: Omit<FlightActivityInput, 'labels' | 'number' | 'route'>): FlightStep[] {
  const depart = Number.isFinite(ms(i.revisedDepart)) ? ms(i.revisedDepart) : ms(i.scheduledDepart);
  const exactBoarding = Number.isFinite(ms(i.boarding));
  const boarding = exactBoarding ? ms(i.boarding) : depart - BOARDING_BEFORE_MIN * 60_000;
  const bagDrop = depart - BAG_DROP_BEFORE_MIN * 60_000;
  const departed = i.state === 'departed' || i.state === 'arrived' || i.nowMs >= depart;
  const clock = (t: number) => i.clock(new Date(t).toISOString());
  return [
    { key: 'checkIn', value: i.checkInDesk ?? null, estimated: false, done: i.nowMs >= bagDrop },
    { key: 'bagDrop', value: clock(bagDrop), estimated: true, done: i.nowMs >= bagDrop },
    { key: 'gate', value: i.gate, estimated: false, done: departed },
    { key: 'boarding', value: clock(boarding), estimated: !exactBoarding, done: i.nowMs >= boarding },
    { key: 'belt', value: i.belt, estimated: false, done: false },
  ];
}
