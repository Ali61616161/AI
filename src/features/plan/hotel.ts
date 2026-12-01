// "Otele dön": planındaki konaklama (otel girişi) bugüne göre seçilir; planda yoksa elle yazılan otel adı/adresi
// kullanılır. Saf mantık (testlenebilir).

type HotelItem = { kind: string; category: string | null; title: string; place_name: string | null; address: string | null; lat: number | null; lng: number | null };
type HotelDay = { date: string; plan_items: readonly HotelItem[] };

export type HotelTarget = { name: string; lat: number | null; lng: number | null; address: string | null };

const isStay = (i: HotelItem) => i.kind === 'accommodation' && i.category !== 'check_out';
const usable = (i: HotelItem) => (i.lat !== null && i.lng !== null) || Boolean(i.address?.trim());

/**
 * Bugün kalınan otel: bugün ya da daha önce giriş yapılan son konaklama; yoksa ilk konaklama. Konumu ya da
 * adresi olmayan kalemler atlanır. Hiçbiri yoksa elle girilen otel metni (adres olarak aranır) ya da null.
 */
export function hotelFor(days: readonly HotelDay[], today: string, fallback?: string | null): HotelTarget | null {
  const stays = [...days]
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((d) => d.plan_items.filter((i) => isStay(i) && usable(i)).map((i) => ({ date: d.date, i })));
  const pick = [...stays].reverse().find((s) => s.date <= today) ?? stays[0];
  if (pick) return { name: pick.i.place_name || pick.i.title, lat: pick.i.lat, lng: pick.i.lng, address: pick.i.address };
  const text = fallback?.trim();
  return text ? { name: text, lat: null, lng: null, address: text } : null;
}

/** Rota ekranının parametreleri: konum varsa koordinat, yoksa adres. Başlangıç her zaman bulunduğun yer. */
export function hotelRouteParams(h: HotelTarget): Record<string, string> {
  if (h.lat !== null && h.lng !== null) return { toLat: String(h.lat), toLng: String(h.lng), toName: h.name };
  return { toAddress: h.address ?? h.name, toName: h.name };
}
