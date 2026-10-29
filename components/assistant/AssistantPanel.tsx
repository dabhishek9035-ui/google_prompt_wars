"use client";

import { useMemo, useRef, useState } from "react";
import { CircleCheck, Info, SendHorizonal, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Field";
import { usePlan } from "@/components/providers/PlanProvider";
import { buildChatContext } from "@/lib/chat-context";
import { formatMoney } from "@/lib/currencies";
import { cn } from "@/lib/utils";
import type { AssistantProposal, BudgetProposal, ChatResponse, TaskProposal } from "@/lib/types";

const QUICK_PROMPTS = [
  "What should I organize first?",
  "How can I reduce the budget by 15%?",
  "What happens if 30 more guests attend?",
  "Suggest a rain backup plan.",
];

export function AssistantPanel() {
  const { plan, today, addMessage, applyBudgetProposal, applyTaskProposal, markProposalApplied } = usePlan();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    setError(null);
    setBusy(true);
    addMessage("user", text);
    setInput("");

    try {
      const context = buildChatContext(plan, today ?? plan.brief.eventDate);
      const history = plan.messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ context, messages: [...history, { role: "user", content: text }] }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(data?.error?.message ?? `The assistant is unavailable (HTTP ${res.status}).`);
      }
      const data = (await res.json()) as ChatResponse;
      addMessage("assistant", data.reply, data.proposal);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(message);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => {
        try {
          listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
        } catch {
          // jsdom and some browsers don't implement element scrolling.
        }
      });
    }
  };

  return (
    <Card>
      <CardHeader
        title="Planning assistant"
        subtitle="Answers use your current plan. Suggested changes always appear as previews before anything is saved."
        icon={<Sparkles aria-hidden className="h-5 w-5" />}
        actions={plan.meta.source === "template" ? <Badge tone="neutral">Demo mode — rule-based</Badge> : <Badge tone="info">AI-powered</Badge>}
      />

      <div
        ref={listRef}
        className="max-h-[26rem] space-y-4 overflow-y-auto px-5 py-4"
        aria-live="polite"
        aria-label="Assistant conversation"
      >
        {plan.messages.length === 0 && (
          <div className="rounded-xl border border-dashed border-ivory-300 bg-ivory-50 p-4 text-sm text-plum-600">
            <p className="font-medium text-plum-800">Ask anything about this plan.</p>
            <p className="mt-1">
              Try a quick prompt below — for example a budget cut, a guest-count change, or what to do
              first. Numbers come straight from your plan; costs are estimates.
            </p>
          </div>
        )}
        {plan.messages.map((message) =>
          message.role === "user" ? (
            <div key={message.id} className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-plum-900 px-4 py-2.5 text-sm text-ivory-50">
                {message.content}
              </p>
            </div>
          ) : (
            <div key={message.id} className="flex justify-start">
              <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-ivory-200 bg-white px-4 py-3 text-sm leading-relaxed text-plum-800">
                <Markdownish text={message.content} />
                {message.proposal && !message.proposalApplied && (
                  <ProposalCard
                    proposal={message.proposal}
                    onApply={() => {
                      if (message.proposal?.type === "budget_reallocation") {
                        applyBudgetProposal(message.proposal.weights);
                      } else if (message.proposal) {
                        applyTaskProposal(message.proposal as TaskProposal);
                      }
                      markProposalApplied(message.id);
                    }}
                  />
                )}
                {message.proposal && message.proposalApplied && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-sage-700">
                    <CircleCheck aria-hidden className="h-4 w-4" />
                    Applied — you can adjust further in the Budget or Timeline tabs.
                  </p>
                )}
              </div>
            </div>
          ),
        )}
        {busy && (
          <p className="flex items-center gap-2 text-sm text-plum-500">
            <Sparkles aria-hidden className="h-4 w-4 animate-pulse text-gold-600" />
            Thinking through your plan…
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mx-5 mb-3 rounded-lg border border-wine-100 bg-wine-100/50 px-3 py-2 text-sm text-wine-700">
          {error}
        </p>
      )}

      <div className="border-t border-ivory-200 px-5 py-4 no-print">
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={busy}
              onClick={() => send(prompt)}
              className="rounded-full border border-ivory-300 bg-white px-3 py-1.5 text-xs text-plum-700 hover:border-plum-300 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <label className="sr-only" htmlFor="assistant-input">
            Ask the planning assistant
          </label>
          <Input
            id="assistant-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about budget, guests, tasks…"
            maxLength={2000}
            disabled={busy}
          />
          <Button type="submit" loading={busy} disabled={!input.trim()}>
            {!busy && <SendHorizonal aria-hidden className="h-4 w-4" />}
            <span className="sr-only sm:not-sr-only">Send</span>
          </Button>
        </form>
        <p className="mt-2.5 flex items-start gap-1.5 text-xs text-plum-400">
          <Info aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {plan.meta.source === "template"
            ? "Demo assistant: answers are computed from your plan data with built-in rules. Set GEMINI_API_KEY to enable open-ended AI answers."
            : "Answers are AI-generated from your plan snapshot and sent to the configured AI provider. Costs are estimates — verify with real quotes. Nothing is booked or changed without your confirmation."}
        </p>
      </div>
    </Card>
  );
}

/** Render **bold** and line breaks as React nodes (no raw HTML injection). */
export function Markdownish({ text, className }: { text: string; className?: string }) {
  const nodes = useMemo(() => {
    const out: React.ReactNode[] = [];
    const lines = text.split("\n");
    lines.forEach((line, lineIdx) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      const lineNodes = parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        return <span key={i}>{part}</span>;
      });
      out.push(
        <span key={`l-${lineIdx}`}>
          {lineNodes}
          {lineIdx < lines.length - 1 && <br />}
        </span>,
      );
    });
    return out;
  }, [text]);
  return <div className={className}>{nodes}</div>;
}

function ProposalCard({
  proposal,
  onApply,
}: {
  proposal: AssistantProposal;
  onApply: () => void;
}) {
  const { plan } = usePlan();

  if (proposal.type === "budget_reallocation") {
    return (
      <BudgetProposalPreview proposal={proposal} planCurrency={plan.brief.currency} onApply={onApply} />
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-plum-100 bg-plum-50 p-3">
      <p className="text-sm font-medium text-plum-900">Suggested new task</p>
      <p className="mt-1 text-sm text-plum-700">
        <strong>{proposal.title}</strong>
        {proposal.description ? ` — ${proposal.description}` : ""}
      </p>
      <p className="mt-0.5 text-xs text-plum-500">
        {proposal.category} · {proposal.priority} priority · due {proposal.dueDaysBefore} day
        {proposal.dueDaysBefore === 1 ? "" : "s"} before the event
      </p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={onApply}>
          Add this task
        </Button>
        <span className="self-center text-xs text-plum-400">Nothing is added until you confirm.</span>
      </div>
    </div>
  );
}

function BudgetProposalPreview({
  proposal,
  planCurrency,
  onApply,
}: {
  proposal: BudgetProposal;
  planCurrency: string;
  onApply: () => void;
}) {
  const { plan } = usePlan();
  const totalBudget = plan.brief.totalBudgetMinor;

  const rows = proposal.weights.map((w) => {
    const current = plan.categories.find(
      (c) => c.name.toLowerCase() === w.categoryName.toLowerCase(),
    );
    const plannedAfter = Math.round((totalBudget * w.percent) / 100);
    return {
      name: w.categoryName,
      currentPercent: current?.allocationPercent,
      currentPlanned: current?.plannedAmountMinor,
      newPercent: w.percent,
      plannedAfter,
      known: Boolean(current),
    };
  });
  const newSum = rows.reduce((a, r) => a + r.newPercent, 0);

  return (
    <div className="mt-3 rounded-lg border border-gold-100 bg-gold-50 p-3">
      <p className="text-sm font-medium text-gold-700">Proposed budget reallocation</p>
      <p className="mt-0.5 text-sm text-plum-700">{proposal.summary}</p>
      <table className="mt-2 w-full text-sm">
        <caption className="sr-only">Current versus proposed allocation per category</caption>
        <thead>
          <tr className="text-left text-xs text-plum-500">
            <th scope="col" className="py-1 font-medium">Category</th>
            <th scope="col" className="py-1 font-medium">Now</th>
            <th scope="col" className="py-1 font-medium">Proposed</th>
            <th scope="col" className="py-1 font-medium">New plan</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gold-100">
          {rows.map((r) => (
            <tr key={r.name} className={cn(!r.known && "text-plum-400")}>
              <td className="py-1.5 pr-2 text-plum-900">{r.name}</td>
              <td className="py-1.5 pr-2">{r.currentPercent != null ? `${r.currentPercent}%` : "—"}</td>
              <td className="py-1.5 pr-2 font-medium">{r.newPercent}%</td>
              <td className="py-1.5">{formatMoney(r.plannedAfter, planCurrency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {newSum > 100 && (
        <p className="mt-1.5 text-xs text-wine-700">
          Proposed percentages sum to {Math.round(newSum)}% — they&apos;ll be scaled down to fit 100% when applied.
        </p>
      )}
      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" onClick={onApply}>
          Apply reallocation
        </Button>
        <span className="text-xs text-plum-400">
          Recorded spending stays untouched; you can undo by re-editing percentages.
        </span>
      </div>
    </div>
  );
}
