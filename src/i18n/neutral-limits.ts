// Ücretli plan (Pro) arayüzü kapalıyken "Pro'ya geç / ücretsiz planda" geçen metinler nötr karşılıklarıyla değiştirilir.
// Saf işlev: dil kaynaklarını yerinde günceller (testlenebilir).

type Tree = { [key: string]: string | Tree };

/** Hedef anahtar → `limits.*` içindeki nötr metin. Sonu `_*` olanlar tüm çoğul biçimlerini kapsar. */
export const NEUTRAL_LIMIT_KEYS: Record<string, string> = {
  'social.inviteErrors.quota_exceeded': 'daily',
  'ticket.errors.quota_exceeded': 'weekly',
  'plan.truncated_*': 'truncated',
  'nearby.errors.quota_exceeded': 'daily',
  'place.quotaReached': 'daily',
  'translate.errors.quota_exceeded': 'daily',
  'translate.quotaLeft_*': 'translationsLeft',
  'translate.quotaVoice': 'voiceLeft',
  'visa.errors.quota_exceeded': 'daily',
  'city.errors.quota_exceeded': 'weekly',
  'spin.limit': 'daily',
  'route.errors.quota_exceeded': 'daily',
  'share.proOnly': 'shareUnavailable',
  'faq.a2': 'faq',
};

function parentOf(tree: Tree, path: string[]): Tree | null {
  let node: string | Tree = tree;
  for (const part of path) {
    if (typeof node !== 'object' || node === null || !(part in node)) return null;
    node = node[part];
  }
  return typeof node === 'object' ? node : null;
}

/** Bir dilin metin ağacında eşlenen anahtarları nötr metinle değiştirir. `limits` yoksa dokunmaz. */
export function neutralizeLimitTexts(tree: Tree): void {
  const limits = tree.limits;
  if (typeof limits !== 'object') return;
  for (const [target, source] of Object.entries(NEUTRAL_LIMIT_KEYS)) {
    const text = limits[source];
    if (typeof text !== 'string') continue;
    const parts = target.split('.');
    const leaf = parts.pop()!;
    const parent = parentOf(tree, parts);
    if (!parent) continue;
    if (leaf.endsWith('_*')) {
      const prefix = leaf.slice(0, -1);
      for (const key of Object.keys(parent)) if (key.startsWith(prefix) && typeof parent[key] === 'string') parent[key] = text;
    } else if (typeof parent[leaf] === 'string') {
      parent[leaf] = text;
    }
  }
}
