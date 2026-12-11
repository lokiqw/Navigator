export interface ResolvedSource {
  href: string;
  label: string;
}

export function resolveSource(sourceUrl?: string | null, website?: string | null): ResolvedSource | null {
  const raw = sourceUrl || website || '';
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const label = url.hostname.replace(/^www\./, '');
    return { href: url.toString(), label };
  } catch {
    return null;
  }
}
