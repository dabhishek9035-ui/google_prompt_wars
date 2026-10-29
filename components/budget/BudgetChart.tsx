"use client";

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { formatMoney } from "@/lib/currencies";
import type { BudgetCategory } from "@/lib/types";

const PALETTE = [
  "#583551",
  "#7c8f6f",
  "#c9a227",
  "#8a5f7b",
  "#a63a56",
  "#64775a",
  "#c396ad",
  "#a9871f",
  "#4f6047",
  "#cbd8c2",
];

interface Datum {
  name: string;
  value: number;
  display: string;
}

export default function BudgetChart({
  categories,
  currency,
}: {
  categories: BudgetCategory[];
  currency: string;
}) {
  const data: Datum[] = categories
    .filter((c) => c.plannedAmountMinor > 0)
    .map((c) => ({
      name: c.name,
      value: c.plannedAmountMinor,
      display: formatMoney(c.plannedAmountMinor, currency),
    }));

  if (data.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-plum-500">
        Assign an allocation to at least one category to see the breakdown.
      </p>
    );
  }

  return (
    <div className="h-72 w-full px-2 py-4" role="img" aria-label="Planned budget allocation by category">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="80%" paddingAngle={2} isAnimationActive={false}>
            {data.map((entry, i) => (
              <Cell key={entry.name} fill={PALETTE[i % PALETTE.length]} stroke="#fdfbf7" strokeWidth={2} />
            ))}
          </Pie>
          <Tooltip
            formatter={(_value: number | string, _name: string, item) => {
              const d = item?.payload as Datum | undefined;
              return [d?.display ?? "", d?.name ?? ""];
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
