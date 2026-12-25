"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { subscribe, type Toast, type ToastVariant } from "@/lib/notify";
import { cn } from "@/lib/cn";

const DURATION_MS = 4500;

const styles: Record<ToastVariant, { icon: typeof Info; accent: string }> = {
  success: { icon: CircleCheck, accent: "text-emerald-600 dark:text-emerald-400" },
  error: { icon: CircleAlert, accent: "text-rose-600 dark:text-rose-400" },
  info: { icon: Info, accent: "text-primary-600" },
};

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    return subscribe((toast) => {
      setToasts((prev) => [...prev, toast]);
      window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== toast.id)), DURATION_MS);
    });
  }, []);

  const dismiss = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    // Below `lg` this sits above the menu bar at the bottom of the screen.
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[200] flex flex-col items-center gap-2 px-4 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] sm:items-end sm:px-6 lg:pb-6"
    >
      {toasts.map((t) => {
        const { icon: Icon, accent } = styles[t.variant];
        return (
          <div
            key={t.id}
            role={t.variant === "error" ? "alert" : "status"}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-edge bg-surface p-3.5 pr-2.5 text-sm text-fg shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-300 ease-out"
          >
            <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", accent)} aria-hidden />
            <p className="flex-1 leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="-m-1 rounded-md p-1 text-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
