/** Small shared utilities. */

/** Join class strings, skipping falsy values (tiny clsx replacement). */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/**
 * Generate a reasonably unique id. Uses crypto.randomUUID when available and
 * falls back to a random string in environments (like jsdom) that lack it.
 */
export function newId(prefix = "id"): string {
  const g = globalThis.crypto;
  if (g && typeof g.randomUUID === "function") {
    return `${prefix}_${g.randomUUID().replace(/-/g, "").slice(0, 14)}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}${Date.now().toString(36).slice(-4)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : plural ?? `${singular}s`;
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}
