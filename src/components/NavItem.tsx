import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** One entry in the left sidebar. */
export function NavItem({ icon: Icon, label, active, onClick }: { icon: LucideIcon; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-150",
        active ? "bg-primary-50 text-primary-700" : "text-fg-2 hover:bg-surface-2 hover:text-fg"
      )}
    >
      <Icon className={cn("h-5 w-5 shrink-0 transition-colors", active ? "text-primary-600" : "text-muted group-hover:text-fg-2")} aria-hidden />
      <span className="truncate">{label}</span>
    </button>
  );
}
