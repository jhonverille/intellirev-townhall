"use client";

import React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  isChild?: boolean;
  expandable?: boolean;
  expanded?: boolean;
  onToggleExpand?: (e: React.MouseEvent) => void;
}

export function NavItem({
  icon,
  label,
  active = false,
  onClick,
  isChild = false,
  expandable = false,
  expanded = false,
  onToggleExpand,
}: NavItemProps) {
  // A stub item has no click handler and is not an expandable parent: it is
  // rendered dimmed, non-interactive, and marked "Soon".
  const isStub = !onClick && !expandable;

  const handleClick = (e: React.MouseEvent) => {
    if (isStub) return;
    if (expandable && !onClick) onToggleExpand?.(e);
    else onClick?.();
  };

  return (
    <div className={cn("flex items-center", !isChild && "mb-0.5")}>
      <button
        type="button"
        onClick={handleClick}
        disabled={isStub}
        aria-current={active ? "page" : undefined}
        title={isStub ? "Coming soon" : undefined}
        className={cn(
          "group flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors duration-150",
          isChild ? "py-1.5" : "py-2",
          isStub && "cursor-not-allowed text-faint",
          !isStub && active && "bg-primary-50 text-primary-700",
          !isStub && !active && "text-fg-2 hover:bg-surface-2 hover:text-fg"
        )}
      >
        <span
          className={cn(
            "flex shrink-0 items-center justify-center transition-colors",
            isStub ? "text-faint" : active ? "text-primary-600" : "text-muted group-hover:text-fg-2"
          )}
          aria-hidden
        >
          {icon}
        </span>
        <span className="truncate">{label}</span>
        {isStub && <span className="ml-auto text-2xs font-semibold uppercase tracking-widest text-faint">Soon</span>}
      </button>
      {expandable && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand?.(e);
          }}
          aria-label={expanded ? `Collapse ${label}` : `Expand ${label}`}
          aria-expanded={expanded}
          className="ml-1 rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <ChevronDown
            className={cn("h-4 w-4 transition-transform duration-200 ease-out", expanded && "rotate-180")}
            aria-hidden
          />
        </button>
      )}
    </div>
  );
}
