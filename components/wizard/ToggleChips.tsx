"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Toggleable chip group with custom-value entry, keyboard accessible. */
export function ToggleChips({
  legend,
  options,
  selected,
  onChange,
  allowCustom = true,
  max = 12,
  customPlaceholder,
}: {
  legend: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  allowCustom?: boolean;
  max?: number;
  customPlaceholder?: string;
}) {
  const [custom, setCustom] = useState("");

  const toggle = (value: string) => {
    if (selected.includes(value)) onChange(selected.filter((v) => v !== value));
    else if (selected.length < max) onChange([...selected, value]);
  };

  const addCustom = () => {
    const value = custom.trim();
    if (value && !selected.includes(value) && selected.length < max) {
      onChange([...selected, value]);
    }
    setCustom("");
  };

  const fieldId = `chips-${legend.replace(/\s+/g, "-").toLowerCase()}`;

  return (
    <fieldset>
      <legend className="block text-sm font-medium text-plum-900">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(option)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors",
                active
                  ? "border-plum-800 bg-plum-900 text-ivory-50"
                  : "border-ivory-300 bg-white text-plum-700 hover:border-plum-300",
              )}
            >
              {option}
            </button>
          );
        })}
        {selected
          .filter((v) => !options.includes(v))
          .map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed="true"
              onClick={() => toggle(value)}
              className="inline-flex items-center gap-1 rounded-full border border-plum-800 bg-plum-900 px-3 py-1.5 text-sm text-ivory-50"
            >
              {value}
              <X aria-hidden className="h-3 w-3" />
              <span className="sr-only">Remove {value}</span>
            </button>
          ))}
      </div>
      {allowCustom && (
        <div className="mt-2 flex max-w-sm items-center gap-2">
          <label htmlFor={fieldId} className="sr-only">
            Add your own
          </label>
          <input
            id={fieldId}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder={customPlaceholder ?? "Add your own…"}
            maxLength={60}
            className="w-full rounded-lg border border-ivory-300 bg-white px-3 py-1.5 text-sm placeholder:text-plum-300 focus:border-plum-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={addCustom}
            aria-label="Add"
            className="rounded-lg border border-ivory-300 p-2 text-plum-700 hover:bg-ivory-100"
          >
            <Plus aria-hidden className="h-4 w-4" />
          </button>
        </div>
      )}
    </fieldset>
  );
}
