"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Accessible modal built on the native <dialog> element: Escape handling,
 * focus trapping and inert background come free. Focus is restored to the
 * opener (or a sensible fallback) on close.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const lastFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      lastFocused.current = document.activeElement as HTMLElement | null;
      if (!dialog.open) dialog.showModal();
      const first = dialog.querySelector<HTMLElement>(
        "input, select, textarea, button:not([data-close])",
      );
      (first ?? dialog.querySelector<HTMLElement>("button"))?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
    return () => {
      lastFocused.current?.focus?.();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        // Close when the backdrop (the dialog element itself) is clicked.
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto w-[min(92vw,32rem)] rounded-xl border border-ivory-300 bg-white p-0 shadow-xl backdrop:bg-plum-950/40",
        wide && "w-[min(94vw,44rem)]",
      )}
    >
      <div className="flex items-center justify-between border-b border-ivory-200 px-5 py-3.5">
        <h2 id={titleId} className="font-serif text-lg font-semibold text-plum-900">
          {title}
        </h2>
        <button
          type="button"
          data-close
          aria-label="Close dialog"
          onClick={onClose}
          className="rounded-md p-1.5 text-plum-500 hover:bg-ivory-100 hover:text-plum-900"
        >
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
      {footer && (
        <div className="flex justify-end gap-2 border-t border-ivory-200 px-5 py-3.5">{footer}</div>
      )}
    </dialog>
  );
}
