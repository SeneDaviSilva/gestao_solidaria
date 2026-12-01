export function formatCentsToBRL(cents: number | null | undefined): string {
  const safeCents = Math.max(0, Math.round(Number(cents) || 0));
  return (safeCents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatCurrencyInput(rawValue: string): string {
  const digits = rawValue.replace(/\D/g, "");
  if (!digits) return "";
  const cents = Number.parseInt(digits, 10);
  if (!Number.isFinite(cents) || cents <= 0) return "";
  return formatCentsToBRL(cents);
}

export function parseCurrencyInputToCents(formattedValue: string): number {
  const digits = formattedValue.replace(/\D/g, "");
  if (!digits) return 0;
  const cents = Number.parseInt(digits, 10);
  return Number.isFinite(cents) && cents > 0 ? cents : 0;
}

export function parseFlexibleAmountToCents(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  const cleaned = trimmed.replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  const match = cleaned.match(
    /^(\d{1,3}(?:\.\d{3})*|\d+)(?:[.,](\d{1,2}))?$/,
  );

  if (!match) {
    return null;
  }

  const integerPart = match[1].replace(/\./g, "");
  const decimalPart = (match[2] ?? "").padEnd(2, "0");
  const cents = Number.parseInt(`${integerPart}${decimalPart}`, 10);

  if (!Number.isFinite(cents) || cents < 0) {
    return null;
  }

  return cents;
}