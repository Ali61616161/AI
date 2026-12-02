// Sosyal bildirim metinleri (sunucu, alıcının dilinde). Mesaj içeriği kilit ekranında gösterilmez (gizlilik).

type Lang = 'tr' | 'en' | 'es' | 'fr' | 'de' | 'it' | 'ru' | 'ar' | 'zh' | 'pt' | 'ja' | 'ko' | 'nl' | 'pl' | 'hi' | 'id';
type Texts = { inviteTitle: string; inviteBody: string; messageBody: string; someone: string };

const T: Record<Lang, Texts> = {
  tr: { inviteTitle: '{name} seni buluşmaya davet etti', inviteBody: '{place} · Yanıtlamak için dokun.', messageBody: 'Sana yeni bir mesaj gönderdi.', someone: 'Bir gezgin' },
  en: { inviteTitle: '{name} invited you to meet', inviteBody: '{place} · Tap to reply.', messageBody: 'Sent you a new message.', someone: 'A traveler' },
  es: { inviteTitle: '{name} te invitó a quedar', inviteBody: '{place} · Toca para responder.', messageBody: 'Te envió un mensaje nuevo.', someone: 'Un viajero' },
  fr: { inviteTitle: '{name} t’invite à te retrouver', inviteBody: '{place} · Touche pour répondre.', messageBody: 'T’a envoyé un nouveau message.', someone: 'Un voyageur' },
  de: { inviteTitle: '{name} hat dich zu einem Treffen eingeladen', inviteBody: '{place} · Tippe zum Antworten.', messageBody: 'Hat dir eine neue Nachricht geschickt.', someone: 'Ein Reisender' },
  it: { inviteTitle: '{name} ti ha invitato a incontrarvi', inviteBody: '{place} · Tocca per rispondere.', messageBody: 'Ti ha inviato un nuovo messaggio.', someone: 'Un viaggiatore' },
  ru: { inviteTitle: '{name} приглашает тебя на встречу', inviteBody: '{place} · Нажми, чтобы ответить.', messageBody: 'Отправил(а) тебе новое сообщение.', someone: 'Путешественник' },
  ar: { inviteTitle: '{name} دعاك للقاء', inviteBody: '{place} · اضغط للرد.', messageBody: 'أرسل إليك رسالة جديدة.', someone: 'مسافر' },
  zh: { inviteTitle: '{name} 邀请你见面', inviteBody: '{place} · 点按回复。', messageBody: '给你发来一条新消息。', someone: '一位旅行者' },
  pt: { inviteTitle: '{name} convidou você para um encontro', inviteBody: '{place} · Toque para responder.', messageBody: 'Enviou uma nova mensagem.', someone: 'Um viajante' },
  ja: { inviteTitle: '{name}さんから会う誘いが届きました', inviteBody: '{place} · タップして返信。', messageBody: '新しいメッセージが届きました。', someone: '旅行者' },
  ko: { inviteTitle: '{name}님이 만남을 제안했어요', inviteBody: '{place} · 눌러서 답장하세요.', messageBody: '새 메시지를 보냈어요.', someone: '한 여행자' },
  nl: { inviteTitle: '{name} nodigt je uit om af te spreken', inviteBody: '{place} · Tik om te reageren.', messageBody: 'Heeft je een nieuw bericht gestuurd.', someone: 'Een reiziger' },
  pl: { inviteTitle: '{name} zaprasza cię na spotkanie', inviteBody: '{place} · Dotknij, aby odpowiedzieć.', messageBody: 'Wysłał(a) ci nową wiadomość.', someone: 'Podróżnik' },
  hi: { inviteTitle: '{name} ने आपको मिलने बुलाया है', inviteBody: '{place} · जवाब देने के लिए टैप करें।', messageBody: 'ने आपको नया संदेश भेजा।', someone: 'एक यात्री' },
  id: { inviteTitle: '{name} mengajakmu bertemu', inviteBody: '{place} · Ketuk untuk membalas.', messageBody: 'Mengirimimu pesan baru.', someone: 'Seorang pelancong' },
};

// deno-lint-ignore no-control-regex
const clean = (s: string | null | undefined, max: number) => (s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export function socialMessage(language: string, kind: 'invite' | 'message', vars: { name: string | null; place?: string | null }): { title: string; body: string } {
  const t = T[language as Lang] ?? T.en;
  const name = clean(vars.name, 40) || t.someone;
  if (kind === 'invite') return { title: t.inviteTitle.replace('{name}', name), body: t.inviteBody.replace('{place}', clean(vars.place, 80)) };
  return { title: name, body: t.messageBody };
}

/** Mesaj bildirimi kısıtı (dk): aynı sohbetten aynı gönderenden bu süre içinde ikinci bildirim gitmez. */
export const MESSAGE_PUSH_GAP_MIN = 3;
