import type { Metadata } from "next";
import { WizardForm } from "@/components/wizard/WizardForm";

export const metadata: Metadata = {
  title: "Plan a new event",
  description: "Describe your celebration and GatherWise builds a budget, timeline, vendor checklist and ideas.",
};

export default function NewPlanPage() {
  return (
    <div className="min-h-screen">
      <main id="main-content" className="grain min-h-screen">
        <WizardForm />
      </main>
    </div>
  );
}
