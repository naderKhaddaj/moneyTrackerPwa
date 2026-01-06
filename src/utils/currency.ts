export function formatCurrency(value: number, currency = "USD") {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(value);
  } catch (error) {
    return `$${value.toFixed(0)}`;
  }
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat().format(value);
}

export function trendLabel(current: number, previous: number) {
  const diff = current - previous;
  if (diff === 0) return "No change";
  const direction = diff > 0 ? "more" : "less";
  return `${Math.abs(diff).toFixed(0)} ${direction}`;
}
