/**
 * POST /api/chat — event-aware planning assistant.
 *
 * The client sends a compact, size-capped snapshot of the current plan plus
 * recent conversation. With GEMINI_API_KEY the question is answered by Gemini
 * (optionally proposing a reviewable budget/task change). Without a key, a
 * deterministic rule-based assistant answers from the same data — labeled as
 * demo by the `source` field.
 */

import { NextResponse } from "next/server";
import { callGeminiJson, getGeminiApiKey } from "@/lib/ai/client";
import { isAiError } from "@/lib/ai/errors";
import {
  CHAT_RESPONSE_SCHEMA,
  buildChatSystemPrompt,
  buildChatUserMessage,
} from "@/lib/ai/prompts";
import { buildDemoReply, DEMO_ASSISTANT_NOTE } from "@/lib/ai/demo-assistant";
import { checkRateLimit } from "@/lib/api/rate-limit";
import { clientIp, jsonError, parseJsonBody, readBody } from "@/lib/api/http";
import { chatRequestSchema, chatResponseSchema, fieldErrorsFromZod } from "@/lib/validation";
import type { ChatResponse } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<NextResponse> {
  const limit = checkRateLimit(`chat:${clientIp(req)}`, 20, 60_000);
  if (!limit.allowed) {
    return jsonError(429, "Too many assistant requests. Please wait a moment and try again.", {
      retryAfterSeconds: limit.retryAfterSeconds,
    });
  }

  const body = await readBody(req);
  if (!body.ok) return body.response;
  const parsedBody = parseJsonBody(body.text);
  if (!parsedBody.ok) return jsonError(400, "Request body must be valid JSON.");

  const result = chatRequestSchema.safeParse(parsedBody.data);
  if (!result.success) {
    return jsonError(400, "Invalid chat request.", {
      fieldErrors: fieldErrorsFromZod(result.error),
    });
  }

  const { context, messages } = result.data;
  const question = messages[messages.length - 1]?.content ?? "";

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const demo = buildDemoReply(question, context);
    const response: ChatResponse = {
      source: "template",
      reply: demo.reply,
      proposal: demo.proposal,
      sourceNote: DEMO_ASSISTANT_NOTE,
    };
    return NextResponse.json(response);
  }

  try {
    const raw = await callGeminiJson({
      systemInstruction: buildChatSystemPrompt(context),
      userPrompt: buildChatUserMessage(question, messages),
      schema: CHAT_RESPONSE_SCHEMA as unknown as Record<string, unknown>,
    });
    const replyResult = chatResponseSchema.safeParse(raw);
    if (!replyResult.success) {
      console.error("[api/chat] model output failed validation", replyResult.error.issues.slice(0, 5));
      return jsonError(502, "The AI returned an unusable answer. Please rephrase and try again.");
    }
    const response: ChatResponse = {
      source: "ai",
      reply: replyResult.data.reply,
      proposal: replyResult.data.proposal ?? undefined,
      sourceNote: "AI-generated answer via Google Gemini, grounded in your plan data. Verify costs with real quotes.",
    };
    return NextResponse.json(response);
  } catch (err) {
    if (isAiError(err)) {
      return jsonError(err.status, err.userMessage, { code: err.code });
    }
    console.error("[api/chat] unexpected error", err);
    return jsonError(502, "The AI service reported an unexpected error. Please try again.");
  }
}
