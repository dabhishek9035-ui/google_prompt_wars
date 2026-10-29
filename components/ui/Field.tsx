"use client";

import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Label, FieldError, Hint                                             */
/* ------------------------------------------------------------------ */

export function Label({
  htmlFor,
  children,
  optional,
  className,
}: {
  htmlFor: string;
  children: React.ReactNode;
  optional?: boolean;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn("block text-sm font-medium text-plum-900", className)}>
      {children}
      {optional && <span className="ml-1.5 text-xs font-normal text-plum-500">(optional)</span>}
    </label>
  );
}

export function FieldError({ id, message }: { id?: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs font-medium text-wine-700">
      {message}
    </p>
  );
}

export function Hint({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1 text-xs text-plum-500">
      {children}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

const controlClasses =
  "w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-sm text-plum-900 placeholder:text-plum-300 " +
  "focus:border-plum-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-plum-700 " +
  "aria-[invalid=true]:border-wine-600 aria-[invalid=true]:bg-wine-100/40";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn(controlClasses, className)} {...rest} />;
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={cn(controlClasses, className)} {...rest} />;
});

export const Select = forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn(controlClasses, "appearance-none pr-8", className)} {...rest}>
      {children}
    </select>
  );
});

/* ------------------------------------------------------------------ */
/* Field — label + control + error/hint wiring                         */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  optional,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  optional?: boolean;
  error?: string | null;
  hint?: React.ReactNode;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => React.ReactNode;
  className?: string;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");
  return (
    <div className={cn("min-w-0", className)}>
      <Label htmlFor={id} optional={optional}>
        {label}
      </Label>
      <div className="mt-1.5">
        {children({ id, describedBy: describedBy || undefined, invalid: Boolean(error) })}
      </div>
      {hint ? <Hint id={hintId}>{hint}</Hint> : null}
      <FieldError id={errorId} message={error} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Checkbox                                                            */
/* ------------------------------------------------------------------ */

export function Checkbox({
  label,
  className,
  ...rest
}: { label: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <input
        id={id}
        type="checkbox"
        className="h-4 w-4 rounded border-ivory-300 text-plum-900 accent-plum-800"
        {...rest}
      />
      <label htmlFor={id} className="text-sm text-plum-900">
        {label}
      </label>
    </span>
  );
}
