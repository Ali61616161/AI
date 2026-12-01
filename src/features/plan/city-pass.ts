// Şehir kartı önerisi (saf mantık): planda bir şehirde çok sayıda müze/gezi yeri varsa o şehrin resmi kartı önerilir.
// Fiyat yazılmaz (değişiyor ve uydurulmamalı); kullanıcı resmi sitede karşılaştırır.

export type CityPass = { name: string; url: string; transport: boolean };

/** Resmi şehir kartları (anahtar: şehrin sade adı ve yerel adları). Bağlantılar resmi sitelerdir. */
const PASSES: { names: string[]; pass: CityPass }[] = [
  { names: ['salzburg'], pass: { name: 'Salzburg Card', url: 'https://www.salzburg.info/en/hotels-offers/salzburg-card', transport: true } },
  { names: ['vienna', 'wien', 'viyana', 'vienne', 'viena'], pass: { name: 'Vienna City Card', url: 'https://www.viennacitycard.at', transport: true } },
  { names: ['innsbruck'], pass: { name: 'Innsbruck Card', url: 'https://www.innsbruck.info', transport: true } },
  { names: ['berlin'], pass: { name: 'Berlin WelcomeCard', url: 'https://www.berlin-welcomecard.de', transport: true } },
  { names: ['paris'], pass: { name: 'Paris Museum Pass', url: 'https://www.parismuseumpass.fr', transport: false } },
  { names: ['rome', 'roma'], pass: { name: 'Roma Pass', url: 'https://www.romapass.it', transport: true } },
  { names: ['budapest', 'budapeşte'], pass: { name: 'Budapest Card', url: 'https://www.budapestinfo.hu/budapest-card', transport: true } },
  { names: ['prague', 'praha', 'prag'], pass: { name: 'Prague Visitor Pass', url: 'https://www.praguevisitorpass.eu', transport: true } },
  { names: ['copenhagen', 'kobenhavn', 'københavn', 'kopenhag'], pass: { name: 'Copenhagen Card', url: 'https://copenhagencard.com', transport: true } },
  { names: ['istanbul', 'İstanbul'], pass: { name: 'Müzekart', url: 'https://muze.gov.tr/muzekart', transport: false } },
];

const norm = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').trim();
const INDEX = new Map(PASSES.flatMap((p) => p.names.map((n) => [norm(n), p.pass] as const)));

export function cityPassFor(city: string | null | undefined): CityPass | null {
  return city ? (INDEX.get(norm(city)) ?? null) : null;
}

/** Müze, saray, kale, katedral, galeri gibi girişli yerler (çok dilli kaba eşleşme). */
const SIGHT = /museum|museo|mus[eé]e|museu|müze|muzeum|galer|palace|palast|palais|palazzo|schloss|castle|festung|burg|castell|kale|sarayı|cathedral|dom\b|kirche|basilica|tower|turm|zoo|aquarium/i;

type PassItem = { kind: string; title: string; place_name: string | null; category: string | null; estimated_cost: number | null; status: string };
type PassDay = { city: string | null; plan_items: readonly PassItem[] };

/** Kartın önerileceği en az gezi yeri sayısı (bir şehirde, tüm seyahat boyunca). */
export const PASS_MIN_SIGHTS = 3;

/** Planında kartı olan bir şehirde en az PASS_MIN_SIGHTS gezi yeri varsa öneriler (şehir başına bir). */
export function cityPassSuggestions(days: readonly PassDay[]): { city: string; pass: CityPass; sights: number }[] {
  const counts = new Map<string, { city: string; pass: CityPass; sights: number }>();
  for (const d of days) {
    const pass = cityPassFor(d.city);
    if (!pass || !d.city) continue;
    const sights = d.plan_items.filter(
      (i) => i.kind === 'activity' && i.status !== 'skipped' && (SIGHT.test(`${i.title} ${i.place_name ?? ''} ${i.category ?? ''}`) || (i.estimated_cost ?? 0) > 0),
    ).length;
    const prev = counts.get(pass.name);
    counts.set(pass.name, { city: prev?.city ?? d.city, pass, sights: (prev?.sights ?? 0) + sights });
  }
  return [...counts.values()].filter((c) => c.sights >= PASS_MIN_SIGHTS);
}
