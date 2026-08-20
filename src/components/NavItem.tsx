"use client";

import React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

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
  // A stub item has no click handler and is not an expandable parent.
  // We render it dimmed so users know it is not yet available.
  const isStub = !onClick && !expandable;

  const handleClick = (e: React.MouseEvent) => {
    if (isStub) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (expandable && !onClick) {
      onToggleExpand?.(e);
    } else {
      onClick?.();
    }
  };

  return (
    <div
      onClick={handleClick}
      title={isStub ? "Coming Soon" : undefined}
      className={`
        flex items-center justify-between px-3 py-2 rounded-lg transition-all
        ${isStub
          ? "opacity-40 cursor-not-allowed text-slate-500 font-medium"
          : active
            ? "bg-slate-200/60 text-indigo-600 font-medium cursor-pointer"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-800 font-medium cursor-pointer"}
        ${isChild ? "" : "mb-0.5"}
      `}
    >
      <div className="flex items-center gap-3">
        <div className={`flex items-center justify-center ${active ? "text-indigo-600" : "text-indigo-400"}`}>
          {icon}
        </div>
        <span className={`text-[13px] ${isChild ? "text-slate-600 font-normal" : "font-medium"}`}>
          {label}
          {isStub && (
            <span className="ml-2 text-[9px] font-black uppercase tracking-widest text-slate-400 align-middle">
              Soon
            </span>
          )}
        </span>
      </div>
      {expandable && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleExpand) onToggleExpand(e);
          }}
          className="p-1 hover:bg-slate-200/50 rounded-md text-slate-400"
        >
          {expanded ? <ChevronUp className="w-4 h-4 text-indigo-700" /> : <ChevronDown className="w-4 h-4 text-indigo-400" />}
        </div>
      )}
    </div>
  );
}
