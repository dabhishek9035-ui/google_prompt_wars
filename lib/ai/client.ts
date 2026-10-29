/**
 * Server-only Gemini transport.
 *
 * Thin wrapper around the official `@google/genai` SDK. Prefers the current
 * Interactions API (`client.interactions.create`) documented at
 * https://ai.google.dev/gemini-api/docs/structured-output and falls back to
 * `models.generateContent` (structured output via responseMimeType) when the
 * installed SDK build does not expose `interactions`.
 *
 * The client is transport-only: it returns parsed JSON and does no validation.
 * Schema validation of model output happens in the API service layer.
 * The API key never leaves the server.
 */

import { GoogleGenAI } from "@google/genai";
import { AiError } from "./errors";

interface InteractionResult {
  output_text?: string;
  text?: string;
}
interface GenerateContentResult {
  text?: string;
}

interface GeminiClient {
  interactions?: { create: (args: Record<string, unknown>) => Promise<InteractionResult> };
  models?: { generateContent: (args: Record<string, unknown>) => Promise<GenerateContentResult> };
}

export function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY;
  return key && key !== "replace_me_with_a_real_key" ? key : undefined;
}

function getModel(): string {
  return process.env.GEMINI_MODEL || "gemini-3.8-flash";
}

function getTimeoutMs(): number {
  const raw = Number(process.env.GEMINI_TIMEOUT_MS);
  return Number.isFinite(raw) && raw >= 5_000 && raw <= 120_000 ? raw : 60_000;
}

let cachedClient: GeminiClient | null = null;

function getClient(): GeminiClient {
  if (!cachedClient) {
    const key = getGeminiApiKey();
    cachedClient = new GoogleGenAI(
      key ? { apiKey: key } : {},
    ) as unknown as GeminiClient;
  }
  return cachedClient;
}

function extractText(result: unknown): string {
  const r = result as { output_text?: string; text?: string };
  const text = r.output_text ?? r.text;
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new AiError("invalid_output", "The AI service returned an empty response.", 502);
  }
  return text;
}

function parseJsonPayload(text: string): unknown {
  // Tolerate models that wrap JSON in a fenced code block despite instructions.
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new AiError(
      "invalid_output",
      "The AI service returned a response that could not be parsed as JSON.",
      502,
    );
  }
}

function classifyError(err: unknown): AiError {
  if (err instanceof AiError) return err;
  const e = err as { name?: string; message?: string; status?: number | string };
  const message = e?.message ?? "";
  const status = typeof e?.status === "number" ? e.status : undefined;
  if (e?.name === "AbortError" || e?.name === "TimeoutError") {
    return new AiError("timeout", "The AI service took too long to respond. Please try again.", 504, err);
  }
  if (status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(message)) {
    return new AiError(
      "rate_limited",
      "The AI service is rate-limited right now. Please wait a moment and try again.",
      429,
      err,
    );
  }
  if (/fetch failed|network|ECONN|ENOTFOUND|ETIMEDOUT/i.test(message)) {
    return new AiError("network", "Could not reach the AI service. Check the network and try again.", 503, err);
  }
  if (/API key|API_KEY|permission|UNAUTHENTICATED|401|403/i.test(message)) {
    return new AiError(
      "provider_error",
      "The AI service rejected the configured credentials. Check GEMINI_API_KEY.",
      502,
      err,
    );
  }
  return new AiError(
    "provider_error",
    "The AI service reported an unexpected error. Please try again.",
    502,
    err,
  );
}

/** Call Gemini and return parsed JSON of any shape. Validation is the caller's job. */
export async function callGeminiJson(options: {
  systemInstruction: string;
  userPrompt: string;
  schema: Record<string, unknown>;
}): Promise<unknown> {
  const key = getGeminiApiKey();
  if (!key) {
    throw new AiError("missing_key", "No AI key configured.", 501);
  }
  const client = getClient();
  const model = getModel();
  const timeoutMs = getTimeoutMs();
  const timer = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new AiError("timeout", "The AI service took too long to respond. Please try again.", 504)), timeoutMs);
  });

  try {
    const attempt = (async () => {
      if (client.interactions && typeof client.interactions.create === "function") {
        // Current documented API: interactions.create with a JSON response_format.
        const result = await client.interactions.create({
          model,
          input: options.userPrompt,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: options.schema,
          },
          // system goes through the same input for maximal compatibility.
          ...(options.systemInstruction
            ? { system_instruction: options.systemInstruction }
            : {}),
        });
        return extractText(result);
      }
      if (client.models && typeof client.models.generateContent === "function") {
        // Legacy-but-supported path: generateContent with structured output.
        const result = await client.models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ text: options.userPrompt }] }],
          config: {
            ...(options.systemInstruction ? { systemInstruction: options.systemInstruction } : {}),
            responseMimeType: "application/json",
            responseSchema: options.schema,
          },
        });
        return extractText(result);
      }
      throw new AiError(
        "provider_error",
        "The installed AI SDK does not expose a supported generation API.",
        500,
      );
    })();

    const text = await Promise.race([attempt, timer]);
    return parseJsonPayload(text);
  } catch (err) {
    throw classifyError(err);
  }
}
