export function formatAmount(value: string | number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "Unknown";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 }).format(n);
}
