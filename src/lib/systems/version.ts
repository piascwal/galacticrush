// Détection d'une nouvelle version publiée. Hors ligne ou en échec : silence.
const CHECK_TIMEOUT_MS = 4000;

export function isNewer(candidate: string, current: string): boolean {
  const parse = (v: string) => v.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const [a, b] = [parse(candidate), parse(current)];
  for (let i = 0; i < 3; i++) {
    const gap = (a[i] ?? 0) - (b[i] ?? 0);
    if (gap !== 0) return gap > 0;
  }
  return false;
}

export async function newerVersionAvailable(current: string): Promise<boolean> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store', signal: abort.signal });
    const data: unknown = await response.json();
    const published = typeof data === 'object' && data !== null && 'version' in data ? data.version : null;
    return typeof published === 'string' && isNewer(published, current);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
