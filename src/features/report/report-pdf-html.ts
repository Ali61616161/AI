// Gezi / okul raporunun PDF'i için HTML (saf mantık; yazdırma telefonda expo-print ile yapılır).

export type PdfLabels = {
  dates: string;
  program: string;
  report: string;
  highlights: string;
  journal: string;
  footer: string;
};

export type PdfInput = {
  title: string;
  dates: string;
  summary: string | null;
  highlights: string[];
  program: { day: string; items: { time: string; title: string }[] }[];
  journal: { day: string; note: string; places: string[]; photos: string[] }[];
  labels: PdfLabels;
  lang: string;
};

/** HTML içine güvenle yazılacak metin (kullanıcının notları dahil). */
export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const para = (s: string) => esc(s).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
/** Yalnızca gömülü JPEG/PNG (data URI) kabul edilir; dış adres yüklenmez. */
const safeImg = (src: string) => /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(src);

export function reportPdfHtml(input: PdfInput): string {
  const { labels } = input;
  const program = input.program.filter((d) => d.items.length);
  const journal = input.journal.filter((j) => j.note.trim() || j.photos.length || j.places.length);
  return `<!doctype html><html lang="${esc(input.lang)}"><head><meta charset="utf-8">
<style>
  @page { margin: 18mm 16mm; }
  body { font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; color: #141824; font-size: 12pt; line-height: 1.5; }
  h1 { font-size: 22pt; margin: 0 0 4px; }
  h2 { font-size: 14pt; margin: 22px 0 8px; color: #E8462A; border-bottom: 1px solid #eee; padding-bottom: 4px; }
  h3 { font-size: 12pt; margin: 14px 0 4px; }
  .muted { color: #6B7285; font-size: 10pt; }
  ul { margin: 4px 0 0 18px; padding: 0; }
  .photos { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .photos img { width: 48%; border-radius: 6px; page-break-inside: avoid; }
  .day { page-break-inside: avoid; }
  footer { margin-top: 28px; }
</style></head><body>
<h1>${esc(input.title)}</h1>
<div class="muted">${esc(labels.dates)}: ${esc(input.dates)}</div>
${input.summary ? `<h2>${esc(labels.report)}</h2><p>${para(input.summary)}</p>` : ''}
${input.highlights.length ? `<h2>${esc(labels.highlights)}</h2><ul>${input.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
${program.length ? `<h2>${esc(labels.program)}</h2>${program.map((d) => `<div class="day"><h3>${esc(d.day)}</h3><ul>${d.items.map((i) => `<li>${i.time ? `<b>${esc(i.time)}</b> ` : ''}${esc(i.title)}</li>`).join('')}</ul></div>`).join('')}` : ''}
${journal.length ? `<h2>${esc(labels.journal)}</h2>${journal.map((j) => `<div class="day"><h3>${esc(j.day)}</h3>${j.places.length ? `<div class="muted">📍 ${esc(j.places.join(' · '))}</div>` : ''}${j.note.trim() ? `<p>${para(j.note.trim())}</p>` : ''}${j.photos.filter(safeImg).length ? `<div class="photos">${j.photos.filter(safeImg).map((p) => `<img src="${p}">`).join('')}</div>` : ''}</div>`).join('')}` : ''}
<footer class="muted">${esc(labels.footer)}</footer>
</body></html>`;
}
