import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { JournalEntry } from '@/features/journal/logic';
import type { PlanDayRow } from '@/features/trips/queries';
import { formatDayShort, formatTime } from '@/lib/format';
import { getSupabase } from '@/lib/supabase';

import { reportPdfHtml, type PdfLabels } from './report-pdf-html';

/** PDF'e en çok bu kadar günlük fotoğrafı eklenir (dosya boyutu ve hız için). */
const MAX_PDF_PHOTOS = 12;

/** Günlük fotoğrafını indirip küçültür ve gömülebilir (data URI) JPEG yapar; başarısızsa atlanır. */
async function photoDataUri(url: string, dir: Directory): Promise<string | null> {
  try {
    const file = await File.downloadFileAsync(url, dir);
    const image = await ImageManipulator.manipulate(file.uri).resize({ width: 900 }).renderAsync();
    const saved = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
    file.delete();
    return saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : null;
  } catch {
    return null;
  }
}

export type ReportPdfData = {
  title: string;
  dates: string;
  summary: string | null;
  highlights: string[];
  days: PlanDayRow[];
  /** Yalnızca program (kilitli) kalemleri mi? Okul gezisinde evet; diğerlerinde tüm plan. */
  programOnly: boolean;
  journal: JournalEntry[];
  labels: PdfLabels;
  lang: string;
};

/** Gezi/okul raporunu PDF yapar ve paylaşım ekranını açar (öğretmene e-posta, WhatsApp, Dosyalar...). */
export async function shareReportPdf(data: ReportPdfData): Promise<void> {
  const program = data.days.map((d) => ({
    day: formatDayShort(d.date),
    items: d.plan_items
      .filter((i) => (data.programOnly ? i.is_locked : true) && i.kind !== 'transport' && i.category !== 'check_in' && i.category !== 'check_out' && i.status !== 'skipped')
      .map((i) => ({ time: i.starts_at ? formatTime(i.starts_at, i.timezone) : '', title: i.place_name || i.title })),
  }));

  // Fotoğraflar: özel kovadan geçici bağlantıyla indirilip gömülür.
  const paths = data.journal.flatMap((j) => j.photos).slice(0, MAX_PDF_PHOTOS);
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await getSupabase().storage.from('journal').createSignedUrls(paths, 600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  const dir = new Directory(Paths.cache, 'report-pdf');
  if (!dir.exists) dir.create({ intermediates: true });
  const embedded = new Map<string, string>();
  for (const p of paths) {
    const url = urls.get(p);
    const uri = url ? await photoDataUri(url, dir) : null;
    if (uri) embedded.set(p, uri);
  }

  const html = reportPdfHtml({
    title: data.title,
    dates: data.dates,
    summary: data.summary,
    highlights: data.highlights,
    program,
    journal: data.journal.map((j) => ({ day: formatDayShort(j.entry_date), note: j.note, places: j.places, photos: j.photos.flatMap((p) => (embedded.has(p) ? [embedded.get(p)!] : [])) })),
    labels: data.labels,
    lang: data.lang,
  });
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: data.title });
}
