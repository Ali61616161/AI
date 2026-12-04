#!/usr/bin/env node
// Supabase giriş e-postalarının (doğrulama kodu) şablonlarını üretir: sade, markalı, tek kart.
// Kullanıcının dili user_metadata.language'tan okunur: Türkçe ise Türkçe, değilse İngilizce.
//   node scripts/email-templates.mjs           → supabase/templates/*.html (yerel yığın için)
//   node scripts/email-templates.mjs --payload → Supabase Management API için JSON (iş akışı kullanır)
//   node scripts/email-templates.mjs --preview <dizin> [tr|en] → örnek verilerle doldurulmuş HTML'ler
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const TR = '{{ if and .Data (eq (printf "%v" .Data.language) "tr") }}';
const pick = (tr, en) => `${TR}${tr}{{ else }}${en}{{ end }}`;

/** Her e-posta türü: konu ve metinler (tr, en). Kod ({{ .Token }}) her zaman büyük kutuda gösterilir. */
const TYPES = {
  confirmation: {
    subject: ['Yola doğrulama kodun: {{ .Token }}', 'Your Yola verification code: {{ .Token }}'],
    title: ["Yola'ya hoş geldin 👋", 'Welcome to Yola 👋'],
    lead: ['Hesabını oluşturmak için bu kodu uygulamaya gir:', 'Enter this code in the app to create your account:'],
  },
  magic_link: {
    subject: ['Yola giriş kodun: {{ .Token }}', 'Your Yola sign-in code: {{ .Token }}'],
    title: ['Giriş kodun', 'Your sign-in code'],
    lead: ["Yola'ya giriş yapmak için bu kodu uygulamaya gir:", 'Enter this code in the app to sign in to Yola:'],
  },
  email_change: {
    subject: ['Yola e-posta değişikliği kodun: {{ .Token }}', 'Your Yola email change code: {{ .Token }}'],
    title: ['E-posta adresini onayla', 'Confirm your email'],
    lead: ['Yeni adresini ({{ .NewEmail }}) onaylamak için bu kodu uygulamaya gir:', 'Enter this code in the app to confirm your new address ({{ .NewEmail }}):'],
  },
  reauthentication: {
    subject: ['Yola doğrulama kodun: {{ .Token }}', 'Your Yola verification code: {{ .Token }}'],
    title: ['Doğrulama kodun', 'Your verification code'],
    lead: ['İşlemi onaylamak için bu kodu uygulamaya gir:', 'Enter this code in the app to confirm:'],
  },
};

const COMMON = {
  expires: ['Kod 1 saat geçerlidir.', 'The code is valid for 1 hour.'],
  ignore: ['Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; kod olmadan kimse hesabına giremez.', "If you didn't request this, you can ignore this email; no one can sign in without the code."],
  tagline: ['Yapay zekâ destekli seyahat asistanın', 'Your AI travel companion'],
  sentTo: ['Bu e-posta {{ .Email }} adresine gönderildi.', 'This email was sent to {{ .Email }}.'],
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function body(type) {
  const t = TYPES[type];
  const s = (pair) => pick(pair[0], pair[1]);
  return `<!doctype html>
<html lang="${pick('tr', 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${s(t.title)}</title>
</head>
<body style="margin:0;padding:0;background:#F4F6FB;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${s(t.lead)} {{ .Token }}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F6FB;">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background:#FFFFFF;border:1px solid #E7EAF3;border-radius:20px;overflow:hidden;">
    <tr><td style="height:6px;line-height:6px;font-size:0;background:#FF5A60;background-image:linear-gradient(90deg,#FF7A45,#FF3D7F);">&nbsp;</td></tr>
    <tr><td style="padding:28px 32px 0 32px;font-family:${FONT};">
      <span style="font-size:24px;font-weight:800;letter-spacing:-0.5px;color:#0C1222;">Yola</span><span style="font-size:24px;font-weight:800;color:#FF3D7F;">.</span>
    </td></tr>
    <tr><td style="padding:20px 32px 0 32px;font-family:${FONT};">
      <h1 style="margin:0 0 8px 0;font-size:22px;line-height:28px;font-weight:700;color:#0C1222;">${s(t.title)}</h1>
      <p style="margin:0;font-size:15px;line-height:22px;color:#5B6478;">${s(t.lead)}</p>
    </td></tr>
    <tr><td style="padding:20px 32px 0 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" style="background:#FFF4EF;border:1px solid #FFDCCB;border-radius:14px;padding:18px 8px;font-family:'SF Mono',Menlo,Consolas,'Courier New',monospace;font-size:34px;line-height:40px;font-weight:700;letter-spacing:10px;color:#0C1222;">{{ .Token }}</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:12px 32px 0 32px;font-family:${FONT};font-size:13px;line-height:18px;color:#8A93A6;" align="center">${s(COMMON.expires)}</td></tr>
    <tr><td style="padding:24px 32px 28px 32px;font-family:${FONT};">
      <div style="border-top:1px solid #E7EAF3;padding-top:16px;font-size:13px;line-height:19px;color:#8A93A6;">🔒 ${s(COMMON.ignore)}</div>
    </td></tr>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td align="center" style="padding:16px 24px 0 24px;font-family:${FONT};font-size:12px;line-height:18px;color:#8A93A6;">
      <strong style="color:#5B6478;">Yola</strong> · ${s(COMMON.tagline)}<br>${s(COMMON.sentTo)}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
`;
}

const subject = (type) => pick(TYPES[type].subject[0], TYPES[type].subject[1]);

/** Önizleme: Go şablonunu örnek verilerle basitçe doldurur (yalnızca bu dosyadaki kalıplar için). */
function fill(tpl, lang) {
  return tpl
    .replace(/\{\{ if and \.Data \(eq \(printf "%v" \.Data\.language\) "tr"\) \}\}([\s\S]*?)\{\{ else \}\}([\s\S]*?)\{\{ end \}\}/g, (_m, tr, en) => (lang === 'tr' ? tr : en))
    .replaceAll('{{ .Token }}', '482913')
    .replaceAll('{{ .Email }}', 'ornek@eposta.com')
    .replaceAll('{{ .NewEmail }}', 'yeni@eposta.com');
}

const args = process.argv.slice(2);
if (args[0] === '--payload') {
  const payload = {};
  for (const type of Object.keys(TYPES)) {
    payload[`mailer_subjects_${type}`] = subject(type);
    payload[`mailer_templates_${type}_content`] = body(type);
  }
  process.stdout.write(JSON.stringify(payload));
} else if (args[0] === '--preview') {
  const dir = args[1];
  const lang = args[2] ?? 'tr';
  mkdirSync(dir, { recursive: true });
  for (const type of Object.keys(TYPES)) {
    writeFileSync(join(dir, `${type}.html`), fill(body(type), lang));
    writeFileSync(join(dir, `${type}.subject.txt`), fill(subject(type), lang));
  }
} else {
  const dir = join(import.meta.dirname, '..', 'supabase', 'templates');
  mkdirSync(dir, { recursive: true });
  for (const type of Object.keys(TYPES)) writeFileSync(join(dir, `${type}.html`), body(type));
  writeFileSync(join(dir, 'subjects.json'), JSON.stringify(Object.fromEntries(Object.keys(TYPES).map((k) => [k, subject(k)])), null, 2) + '\n');
}
