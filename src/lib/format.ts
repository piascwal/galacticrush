const UNITS = ['', ' k', ' M', ' Md', ' Bn', ' Bd', ' Tn'];
const NBSP = '\u202f';

/** Nombre court à la française : 12,4 k · 1,25 M · 340 Md. */
export function fmt(n: number): string {
  if (n < 1000) return n >= 100 || Number.isInteger(n) ? String(Math.floor(n)) : n.toFixed(1).replace('.', ',');
  const tier = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3 + 1e-9));
  const value = n / Math.pow(1000, tier);
  const decimals = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  const factor = Math.pow(10, decimals);
  return (Math.floor(value * factor + 1e-6) / factor).toFixed(decimals).replace('.', ',') + UNITS[tier]!.replace(' ', NBSP);
}

export function formatDurationTenths(ms: number): string {
  const totalTenths = Math.max(0, Math.floor(ms / 100));
  const totalSec = Math.floor(totalTenths / 10);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${h > 0 ? h + ':' : ''}${pad(m)}:${pad(totalSec % 60)}.${totalTenths % 10}`;
}

/** Durée lisible : « 2 h 05 », « 12 min ». */
export function formatDurationWords(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}
