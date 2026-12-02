// Sosyal bildirim: buluşma daveti ya da sohbet mesajı gönderildikten sonra gönderen çağırır; alıcının telefonlarına
// push gider. Gönderen o sohbetin tarafı olmalı ve mesaj/davet yeni olmalı; aynı sohbetten 3 dakikada en çok bir mesaj
// bildirimi, davet için bir kez. Alıcının tercihleri ve sessiz saatleri dikkate alınır; mesaj içeriği gönderilmez.
//   POST { invite_id, kind: 'invite' | 'message' } → { sent }
import { adminClient } from '../_shared/admin.ts';
import { userClient } from '../_shared/auth.ts';
import { corsHeaders, error, json } from '../_shared/http.ts';
import { allowsNotification, normalizePrefs } from '../_shared/notify-prefs.ts';
import { sendPush, type PushMessage } from '../_shared/push.ts';
import { MESSAGE_PUSH_GAP_MIN, socialMessage } from '../_shared/social-push.ts';

const UUID = /^[0-9a-f-]{36}$/i;
const FRESH_MS = 2 * 60_000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return error('bad_request', 405, 'POST only');
  const auth = await userClient(req);
  if (!auth) return error('unauthorized', 401);
  const admin = adminClient();
  if (!admin) return error('not_configured', 503);
  // deno-lint-ignore no-explicit-any
  const body: any = await req.json().catch(() => ({}));
  const kind = body.kind === 'invite' ? 'invite' : body.kind === 'message' ? 'message' : null;
  if (!kind || typeof body.invite_id !== 'string' || !UUID.test(body.invite_id)) return error('bad_request', 400);
  const me = auth.user.id;

  // Kullanıcının kendi yetkisiyle okunur: yalnızca tarafı olduğu ve engellenmemiş sohbetler görünür.
  const { data: invite } = await auth.supabase.from('match_invites').select('id, from_user, to_user, place_name, created_at').eq('id', body.invite_id).maybeSingle();
  if (!invite) return error('not_found', 404);
  const recipient = invite.from_user === me ? invite.to_user : invite.to_user === me ? invite.from_user : null;
  if (!recipient) return error('not_found', 404);
  const now = Date.now();

  if (kind === 'invite') {
    if (invite.from_user !== me || now - Date.parse(invite.created_at) > FRESH_MS) return json({ sent: 0 });
  } else {
    const { data: last } = await auth.supabase.from('messages').select('created_at').eq('invite_id', invite.id).eq('sender_id', me).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!last || now - Date.parse(last.created_at) > FRESH_MS) return json({ sent: 0 });
  }
  const { data: previous } = await admin.from('social_push_sent').select('sent_at').eq('invite_id', invite.id).eq('sender_id', me).eq('kind', kind).maybeSingle();
  if (previous && (kind === 'invite' || now - Date.parse(previous.sent_at) < MESSAGE_PUSH_GAP_MIN * 60_000)) return json({ sent: 0 });
  await admin.from('social_push_sent').upsert({ invite_id: invite.id, sender_id: me, kind, sent_at: new Date(now).toISOString() });

  const [{ data: profile }, { data: sender }, { data: tokens }] = await Promise.all([
    admin.from('profiles').select('preferred_language, notification_prefs').eq('id', recipient).maybeSingle(),
    admin.from('profiles').select('display_name').eq('id', me).maybeSingle(),
    admin.from('push_tokens').select('token').eq('user_id', recipient),
  ]);
  if (!allowsNotification(normalizePrefs(profile?.notification_prefs), 'social', new Date(now))) return json({ sent: 0 });
  const { title, body: text } = socialMessage((profile?.preferred_language as string) ?? 'en', kind, { name: sender?.display_name as string | null, place: invite.place_name });
  const messages: PushMessage[] = (tokens ?? []).map((t) => ({ to: t.token as string, title, body: text, data: { url: `/chat/${invite.id}` }, sound: 'default', priority: 'high' }));
  const dead = messages.length ? await sendPush(messages, 'notify-message') : [];
  if (dead.length) await admin.from('push_tokens').delete().in('token', dead);
  return json({ sent: messages.length });
});
