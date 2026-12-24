"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

interface ModalProps {
  onClose: () => void;
  children: ReactNode;
  /** Accessible name. Pass a visible heading's id via `labelledBy` instead when there is one. */
  label?: string;
  labelledBy?: string;
  /** Panel width. */
  size?: "sm" | "md" | "lg" | "xl";
  /** Extra classes for the panel. */
  className?: string;
  /** Render a close button in the top-right corner. */
  showClose?: boolean;
}

// Dialogs can open on top of each other (sharing from an open post); Escape closes only the top one.
const openModals: symbol[] = [];

const sizes = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-2xl", xl: "max-w-4xl" };

/**
 * Centered dialog: one backdrop style, one z-index, Escape to close, click
 * outside to close, body scroll lock, and focus moved into the dialog.
 */
export function Modal({ onClose, children, label, labelledBy, size = "md", className, showClose = true }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Callers usually pass an inline arrow, so keep the latest one in a ref and
  // run the setup effect once; otherwise every parent re-render (each keystroke
  // in a form) would re-run it and steal focus back to the first field.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const id = Symbol();
    openModals.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openModals[openModals.length - 1] === id) onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Move focus into the dialog so keyboard and screen-reader users land in it.
    const first = panelRef.current?.querySelector<HTMLElement>(
      'input, textarea, select, button:not([data-modal-close]), [href], [tabindex]:not([tabindex="-1"])'
    );
    (first ?? panelRef.current)?.focus();
    return () => {
      openModals.splice(openModals.indexOf(id), 1);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-overlay p-0 backdrop-blur-sm animate-in fade-in duration-200 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : label}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cn(
          "relative max-h-[100dvh] w-full overflow-y-auto rounded-t-2xl border border-edge bg-surface shadow-2xl outline-none animate-in fade-in slide-in-from-bottom-4 duration-300 ease-out sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:zoom-in-95 sm:slide-in-from-bottom-0",
          sizes[size],
          className
        )}
      >
        {showClose && (
          <button
            type="button"
            data-modal-close
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute right-3 top-3 z-10 rounded-lg p-2 text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
