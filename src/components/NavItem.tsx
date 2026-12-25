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
        "group flex w-full items-center gap-3 border-l-2 px-3 py-2.5 text-left text-sm uppercase tracking-wide transition-colors duration-150",
        active ? "border-primary-600 font-medium text-fg" : "border-transparent text-fg-2 hover:border-edge-strong hover:text-fg"
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0 transition-colors", active ? "text-primary-600" : "text-muted group-hover:text-fg-2")} aria-hidden />
      <span className="truncate">{label}</span>
    </button>
  );
}
