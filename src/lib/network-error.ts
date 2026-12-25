/** Hata sunucuya hiç ulaşılamadığı için mi oluştu (iOS, Android ve web farklı metin verir). */
export function isNetworkError(error: unknown): boolean {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' && /network request failed|failed to fetch|network connection was lost|internet connection appears to be offline/i.test(message);
}
