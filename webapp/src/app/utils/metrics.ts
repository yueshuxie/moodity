export function formatPlayCount(playCount?: number | null): string {
  const value = Number(playCount ?? 0);

  if (!Number.isFinite(value) || value <= 0) {
    return "0";
  }

  if (value >= 10000) {
    return formatCompactMetric(value / 10000, "w");
  }

  if (value >= 1000) {
    return formatCompactMetric(value / 1000, "k");
  }

  return `${Math.round(value)}`;
}

function formatCompactMetric(value: number, suffix: string): string {
  const rounded = Math.round(value * 10) / 10;
  const normalized = Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1);
  return `${normalized}${suffix}`;
}
