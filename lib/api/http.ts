/** Shared helpers for API route handlers. */

import { NextResponse } from "next/server";

export const MAX_BODY_BYTES = 200_000;

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export function jsonError(
  status: number,
  message: string,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json({ error: { message, ...extra } }, { status });
}

/** Read and size-cap the request body. Returns null (and sets a 413 response) when oversized. */
export async function readBody(req: Request): Promise<{ ok: true; text: string } | { ok: false; response: NextResponse }> {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: jsonError(413, "Request body too large."),
    };
  }
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) {
    return { ok: false, response: jsonError(413, "Request body too large.") };
  }
  return { ok: true, text };
}

export function parseJsonBody(text: string): { ok: true; data: unknown } | { ok: false } {
  try {
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}
