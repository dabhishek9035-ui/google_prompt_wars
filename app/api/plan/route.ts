/**
 * POST /api/plan — generate a structured event plan from a validated brief.
 *
 * With GEMINI_API_KEY: the brief goes to Gemini with a strict JSON schema;
 * the model draft is Zod-validated and assembled deterministically.
 * Without a key (or on any AI failure): a clearly-labeled template plan is
 * returned instead, so the product always works. The response `source` field
 * tells the UI which happened — fallback content is never presented as AI.
 */

import { NextResponse } from "next/server";
import { callGeminiJson, getGeminiApiKey } from "@/lib/ai/client";
import { isAiError } from "@/lib/ai/errors";
import { PLAN_RESPONSE_SCHEMA, PLAN_SYSTEM_INSTRUCTION, buildPlanUserPrompt } from "@/lib/ai/prompts";
import { checkRateLimit } from "@/lib/api/rate-limit";
import { clientIp, jsonError, parseJsonBody, readBody } from "@/lib/api/http";
import { assemblePlan } from "@/lib/planner/assemble";
import { buildTemplateDraft } from "@/lib/planner/template";
import { localTodayStr } from "@/lib/dates";
import { fieldErrorsFromZod, planDraftSchema, planRequestSchema } from "@/lib/validation";
import type { EventBrief, PlanApiResponse } from "@/lib/types";

export const runtime = "nodejs";

const TEMPLATE_SOURCE_NOTE =
  "Template plan (demo mode) — generated from GatherWise's built-in planning templates, not live AI. Configure GEMINI_API_KEY for AI-generated plans.";

export async function POST(req: Request): Promise<NextResponse> {
  const limit = checkRateLimit(`plan:${clientIp(req)}`, 6, 60_000);
  if (!limit.allowed) {
    return jsonError(429, "Too many plan requests. Please wait a moment and try again.", {
      retryAfterSeconds: limit.retryAfterSeconds,
    });
  }

  const body = await readBody(req);
  if (!body.ok) return body.response;
  const parsedBody = parseJsonBody(body.text);
  if (!parsedBody.ok) return jsonError(400, "Request body must be valid JSON.");

  const briefResult = planRequestSchema.safeParse(parsedBody.data);
  if (!briefResult.success) {
    return jsonError(400, "Invalid event brief.", {
      fieldErrors: fieldErrorsFromZod(briefResult.error),
    });
  }
  const brief = briefResult.data.brief;
  const today = localTodayStr();

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const draft = buildTemplateDraft(brief, today);
    const { plan } = assemblePlan(brief, draft, {
      source: "template",
      sourceNote: TEMPLATE_SOURCE_NOTE,
      generatedAt: new Date().toISOString(),
    });
    const response: PlanApiResponse = { source: "template", plan, sourceNote: TEMPLATE_SOURCE_NOTE };
    return NextResponse.json(response);
  }

  try {
    const raw = await callGeminiJson({
      systemInstruction: PLAN_SYSTEM_INSTRUCTION,
      userPrompt: buildPlanUserPrompt(brief),
      schema: PLAN_RESPONSE_SCHEMA as unknown as Record<string, unknown>,
    });
    const draftResult = planDraftSchema.safeParse(raw);
    if (!draftResult.success) {
      // A schema-shaped response can still carry bad planning data; reject and
      // fall back rather than rendering an unusable plan.
      console.error("[api/plan] model output failed validation", draftResult.error.issues.slice(0, 5));
      return templateFallback(brief, today, "The AI returned an unusable plan, so a template plan is shown instead. You can retry generation.");
    }
    const { plan, unresolvedDependencies, dependencyProblems } = assemblePlan(brief, draftResult.data, {
      source: "ai",
      sourceNote: "AI-generated plan via Google Gemini. All amounts and dates were computed by GatherWise's own logic from the AI's suggested structure. Estimates only — confirm real quotes.",
      generatedAt: new Date().toISOString(),
    });
    if (unresolvedDependencies.length > 0) {
      plan.assumptions.push(
        `Some suggested task dependencies (${unresolvedDependencies.slice(0, 3).map((d) => `“${d}”`).join(", ")}${unresolvedDependencies.length > 3 ? "…" : ""}) referenced unknown tasks and were simplified.`,
      );
    }
    if (dependencyProblems.length > 0) {
      plan.assumptions.push(
        `Timeline issues were simplified during assembly: ${dependencyProblems[0]}${dependencyProblems.length > 1 ? ` (+${dependencyProblems.length - 1} more)` : ""}`,
      );
    }
    const response: PlanApiResponse = {
      source: "ai",
      plan,
      sourceNote: plan.meta.sourceNote,
    };
    return NextResponse.json(response);
  } catch (err) {
    const reason = isAiError(err)
      ? err.userMessage
      : "The AI service is unavailable right now, so a template plan is shown instead. You can retry generation.";
    if (!isAiError(err)) console.error("[api/plan] unexpected error", err);
    return templateFallback(brief, today, reason);
  }
}

function templateFallback(brief: EventBrief, today: string, fallbackReason: string): NextResponse {
  const draft = buildTemplateDraft(brief, today);
  const { plan } = assemblePlan(brief, draft, {
    source: "template",
    sourceNote: TEMPLATE_SOURCE_NOTE,
    generatedAt: new Date().toISOString(),
    fallbackReason,
  });
  const response: PlanApiResponse = {
    source: "template",
    plan,
    sourceNote: plan.meta.sourceNote,
    fallbackReason,
  };
  return NextResponse.json(response);
}
