const mmkFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

export function formatMMK(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${mmkFormatter.format(safe)} MMK`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return mmkFormatter.format(safe);
}

export function formatCompactMMK(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2)}M MMK`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}K MMK`;
  }
  return `${sign}${Math.round(abs)} MMK`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(year, month, day);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}${rand}`;
}

export function generateDocNumber(prefix: string, existingCount: number): string {
  const seq = String(existingCount + 1).padStart(4, '0');
  const yr = new Date().getFullYear().toString().slice(-2);
  return `${prefix}-${yr}${seq}`;
}
