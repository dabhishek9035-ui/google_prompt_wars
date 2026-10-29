"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buildSamplePlan, SAMPLE_PLAN_ID } from "@/lib/sample-plan";
import { loadPlan, savePlan } from "@/lib/storage";

export function SamplePlanButton({ size = "lg" }: { size?: "md" | "lg" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const open = () => {
    setBusy(true);
    try {
      // Reuse the existing sample if the user already has it; never overwrite
      // their edits to it.
      if (!loadPlan(SAMPLE_PLAN_ID)) {
        savePlan(buildSamplePlan());
      }
      router.push(`/dashboard/${SAMPLE_PLAN_ID}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="secondary" size={size} onClick={open} loading={busy}>
      <PartyPopper aria-hidden className="h-4 w-4 text-gold-600" />
      See a sample plan
    </Button>
  );
}
