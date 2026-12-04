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

/** Kodun geçerlilik süresi (dakika); Supabase ayarı (mailer_otp_exp) da buradan uygulanır. */
const OTP_MINUTES = 15;

const COMMON = {
  expires: [`Kod ${OTP_MINUTES} dakika geçerlidir.`, `The code is valid for ${OTP_MINUTES} minutes.`],
  ignore: ['Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; kod olmadan kimse hesabına giremez.', "If you didn't request this, you can ignore this email; no one can sign in without the code."],
  tagline: ['Yapay zekâ destekli seyahat asistanın', 'Your AI travel companion'],
  sentTo: ['Bu e-posta {{ .Email }} adresine gönderildi.', 'This email was sent to {{ .Email }}.'],
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** Uygulamanın koyu teması: gece mavisi zemin, mercan vurgu (src/theme/tokens.ts ile aynı renkler). */
const C = { bg: '#070B16', card: '#0C1222', line: '#1B2238', text: '#F3F5FF', soft: '#B4BAD0', muted: '#737B95', coral: '#FF6B4A', codeBg: '#141B2E' };
const LOGO = 'https://ali61616161.github.io/AI/email/logo.png';

function body(type) {
  const t = TYPES[type];
  const s = (pair) => pick(pair[0], pair[1]);
  return `<!doctype html>
<html lang="${pick('tr', 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${s(t.title)}</title>
<style>:root{color-scheme:dark;supported-color-schemes:dark;}</style>
</head>
<body style="margin:0;padding:0;background:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${s(t.lead)} {{ .Token }}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" style="max-width:480px;background:${C.card};border:1px solid ${C.line};border-radius:22px;overflow:hidden;">
    <tr><td style="height:4px;line-height:4px;font-size:0;background:${C.coral};background-image:linear-gradient(90deg,#FF7A45,#FF3D7F);">&nbsp;</td></tr>
    <tr><td style="padding:28px 32px 0 32px;font-family:${FONT};">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="padding-right:12px;"><img src="${LOGO}" width="44" height="44" alt="Yola" style="display:block;width:44px;height:44px;border-radius:11px;border:0;"></td>
        <td style="font-family:${FONT};font-size:22px;font-weight:800;letter-spacing:-0.4px;color:${C.text};">Yola</td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:24px 32px 0 32px;font-family:${FONT};">
      <h1 style="margin:0 0 8px 0;font-size:22px;line-height:28px;font-weight:700;color:${C.text};">${s(t.title)}</h1>
      <p style="margin:0;font-size:15px;line-height:22px;color:${C.soft};">${s(t.lead)}</p>
    </td></tr>
    <tr><td style="padding:20px 32px 0 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" bgcolor="${C.codeBg}" style="background:${C.codeBg};border:1px solid ${C.coral};border-radius:16px;padding:18px 8px;font-family:'SF Mono',Menlo,Consolas,'Courier New',monospace;font-size:34px;line-height:40px;font-weight:700;letter-spacing:10px;color:${C.text};">{{ .Token }}</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:12px 32px 0 32px;font-family:${FONT};font-size:13px;line-height:18px;color:${C.muted};" align="center">${s(COMMON.expires)}</td></tr>
    <tr><td style="padding:24px 32px 28px 32px;font-family:${FONT};">
      <div style="border-top:1px solid ${C.line};padding-top:16px;font-size:13px;line-height:19px;color:${C.muted};">🔒 ${s(COMMON.ignore)}</div>
    </td></tr>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td align="center" style="padding:16px 24px 0 24px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted};">
      <strong style="color:${C.soft};">Yola</strong> · ${s(COMMON.tagline)}<br>${s(COMMON.sentTo)}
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
  const payload = { mailer_otp_exp: OTP_MINUTES * 60 };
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
