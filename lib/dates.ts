/**
 * Deterministic, timezone-safe date-only helpers.
 *
 * All event dates are ISO date-only strings ("YYYY-MM-DD"). Arithmetic is done
 * on UTC milliseconds of the civil date so results never shift by a day due to
 * timezones or daylight saving — on either server or client.
 */

import { format } from "date-fns";

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateStr(value: string): boolean {
  if (typeof value !== "string" || !DATE_ONLY_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (m < 1 || m > 12) return false;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d >= 1 && d <= daysInMonth;
}

function toUtcMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Add (or subtract, for negative values) whole days from a date-only string. */
export function addDays(iso: string, days: number): string {
  if (!isValidDateStr(iso)) throw new Error(`Invalid date: "${iso}"`);
  if (!Number.isInteger(days)) throw new Error(`Days must be an integer, got ${days}`);
  return fromUtcMs(toUtcMs(iso) + days * 86_400_000);
}

/** Whole days from `a` to `b` (positive when b is after a). */
export function diffInDays(a: string, b: string): number {
  if (!isValidDateStr(a)) throw new Error(`Invalid date: "${a}"`);
  if (!isValidDateStr(b)) throw new Error(`Invalid date: "${b}"`);
  return Math.round((toUtcMs(b) - toUtcMs(a)) / 86_400_000);
}

/**
 * Today as a date-only string in the *local* timezone. Only valid in the
 * browser; tests and the server should pass an explicit "today" instead.
 */
export function localTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Compute the calendar due date for a task that is `dueDaysBefore` days
 * before the event. Negative values are rejected — a task cannot be due
 * after the event.
 */
export function computeDueDate(eventDate: string, dueDaysBefore: number): string {
  if (!Number.isFinite(dueDaysBefore) || !Number.isInteger(dueDaysBefore)) {
    throw new Error(`dueDaysBefore must be an integer, got ${dueDaysBefore}`);
  }
  if (dueDaysBefore < 0) {
    throw new Error(`dueDaysBefore must be >= 0, got ${dueDaysBefore}`);
  }
  return addDays(eventDate, -dueDaysBefore);
}

export function isPast(iso: string, today: string): boolean {
  return diffInDays(today, iso) < 0;
}

/** Human-readable long date, e.g. "Sat, 14 Feb 2026". Uses date-fns for formatting only. */
export function formatDisplayDate(iso: string): string {
  if (!isValidDateStr(iso)) return iso;
  // Parse as local midnight; the string is the source of truth, formatting only.
  const [y, m, d] = iso.split("-").map(Number);
  return format(new Date(y, m - 1, d), "EEE, d MMM yyyy");
}

/** Human-readable short date, e.g. "14 Feb". */
export function formatShortDate(iso: string): string {
  if (!isValidDateStr(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  return format(new Date(y, m - 1, d), "d MMM");
}
