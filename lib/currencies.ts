/** Currency metadata and deterministic money formatting helpers. */

export interface CurrencyInfo {
  code: string;
  symbol: string;
  /** Number of minor units per major unit, as a power of ten (2 → paise/cents). */
  decimals: number;
  /** Digit grouping style used when formatting amounts. */
  grouping: "indian" | "western";
  label: string;
}

export const CURRENCIES: Record<string, CurrencyInfo> = {
  INR: { code: "INR", symbol: "₹", decimals: 2, grouping: "indian", label: "Indian Rupee (₹)" },
  USD: { code: "USD", symbol: "$", decimals: 2, grouping: "western", label: "US Dollar ($)" },
  EUR: { code: "EUR", symbol: "€", decimals: 2, grouping: "western", label: "Euro (€)" },
  GBP: { code: "GBP", symbol: "£", decimals: 2, grouping: "western", label: "British Pound (£)" },
  AED: { code: "AED", symbol: "AED ", decimals: 2, grouping: "western", label: "UAE Dirham (AED)" },
  AUD: { code: "AUD", symbol: "A$", decimals: 2, grouping: "western", label: "Australian Dollar (A$)" },
  CAD: { code: "CAD", symbol: "C$", decimals: 2, grouping: "western", label: "Canadian Dollar (C$)" },
  SGD: { code: "SGD", symbol: "S$", decimals: 2, grouping: "western", label: "Singapore Dollar (S$)" },
  NPR: { code: "NPR", symbol: "Rs ", decimals: 2, grouping: "indian", label: "Nepalese Rupee (Rs)" },
  JPY: { code: "JPY", symbol: "¥", decimals: 0, grouping: "western", label: "Japanese Yen (¥)" },
};

export const DEFAULT_CURRENCY = "INR";

export function getCurrency(code: string): CurrencyInfo {
  return CURRENCIES[code] ?? { ...CURRENCIES.USD, code, symbol: `${code} `, label: code };
}

export function isSupportedCurrency(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(CURRENCIES, code);
}

/** Convert a major-unit amount (user input) to integer minor units. */
export function majorToMinor(major: number, currency: string): number {
  if (!Number.isFinite(major)) return 0;
  const { decimals } = getCurrency(currency);
  return Math.round(major * 10 ** decimals);
}

/** Convert integer minor units to a (possibly fractional) major-unit number. */
export function minorToMajor(minor: number, currency: string): number {
  const { decimals } = getCurrency(currency);
  return minor / 10 ** decimals;
}

function groupIndian(intPart: string): string {
  if (intPart.length <= 3) return intPart;
  const last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  return rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3;
}

function groupWestern(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Format an integer minor-unit amount for display.
 * Deterministic on both server and client (no Intl), so React hydration
 * never mismatches.
 */
export function formatMoney(minor: number, currency: string): string {
  const info = getCurrency(currency);
  const negative = minor < 0;
  const abs = Math.abs(Math.round(minor));
  const scale = 10 ** info.decimals;
  const intPart = Math.floor(abs / scale).toString();
  const fracPart = info.decimals > 0 ? (abs % scale).toString().padStart(info.decimals, "0") : "";
  const grouped =
    info.grouping === "indian" ? groupIndian(intPart) : groupWestern(intPart);
  const frac = fracPart && fracPart !== "0".repeat(info.decimals) ? `.${fracPart}` : "";
  const sign = negative ? "-" : "";
  return `${sign}${info.symbol}${grouped}${frac}`;
}

/** Compact display for large numbers, e.g. "₹1.2L" (lakh) for INR. */
export function formatMoneyCompact(minor: number, currency: string): string {
  const info = getCurrency(currency);
  const abs = Math.abs(Math.round(minor));
  const sign = minor < 0 ? "-" : "";
  const major = abs / 10 ** info.decimals;
  const format = (n: number, suffix: string) =>
    `${sign}${info.symbol}${n.toLocaleString("en-IN", { maximumFractionDigits: 1 })}${suffix}`;
  if (info.grouping === "indian") {
    if (major >= 1_00_00_000) return format(major / 1_00_00_000, "Cr");
    if (major >= 1_00_000) return format(major / 1_00_000, "L");
    if (major >= 1_000) return format(major / 1_000, "k");
  } else {
    if (major >= 1_000_000) return format(major / 1_000_000, "M");
    if (major >= 1_000) return format(major / 1_000, "k");
  }
  return formatMoney(minor, currency);
}

export function formatPercent(percent: number): string {
  const rounded = Math.round(percent * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}%`;
}
