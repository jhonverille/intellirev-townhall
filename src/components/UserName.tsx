"use client";

import React from "react";
import type { Badge, Profile } from "@/types";

/**
 * A user's name with their featured badge beside it.
 *
 * The badge data rides along on PROFILE_FIELDS (src/lib/queries.ts), so anywhere that selects an
 * embedded profile through the shared query constants already has it — no extra fetch per render
 * site, and no per-page N+1.
 */
export function UserName({
  profile,
  className = "",
  badgeSize = "sm",
}: {
  profile?: { full_name?: string; featured_badge?: Badge | null } | Profile | null;
  className?: string;
  badgeSize?: "xs" | "sm" | "md";
}) {
  if (!profile) return null;
  const badge = (profile as any).featured_badge as Badge | null | undefined;

  return (
    <span className={`inline-flex max-w-full items-center gap-1 min-w-0 align-bottom ${className}`}>
      <span className="truncate">{profile.full_name}</span>
      {badge && <BadgeChip badge={badge} size={badgeSize} iconOnly />}
    </span>
  );
}

const SIZES = {
  xs: { text: "text-2xs", pad: "px-1 py-0", icon: "text-2xs" },
  sm: { text: "text-2xs", pad: "px-1.5 py-0.5", icon: "text-2xs" },
  md: { text: "text-2xs", pad: "px-2 py-0.5", icon: "text-sm" },
};

/**
 * A single badge chip. `iconOnly` renders just the emoji (for inline use next to a name);
 * otherwise the badge name is shown too (for the profile badge shelf).
 */
export function BadgeChip({
  badge,
  size = "sm",
  iconOnly = false,
  reason,
  onClick,
  isFeatured = false,
}: {
  badge: Badge;
  size?: "xs" | "sm" | "md";
  iconOnly?: boolean;
  reason?: string;
  onClick?: () => void;
  isFeatured?: boolean;
}) {
  const s = SIZES[size];
  const title = [badge.name, badge.description, reason && `— ${reason}`].filter(Boolean).join(" · ");

  const style: React.CSSProperties = {
    color: badge.color,
    backgroundColor: `${badge.color}14`,
    borderColor: isFeatured ? badge.color : `${badge.color}33`,
  };

  const Tag = onClick ? "button" : "span";

  return (
    <Tag
      {...(onClick ? { onClick, type: "button" as const } : {})}
      title={title}
      style={style}
      className={`inline-flex items-center gap-1 rounded border font-bold uppercase tracking-widest shrink-0 ${s.pad} ${s.text} ${
        isFeatured ? "ring-2 ring-offset-1" : ""
      } ${onClick ? "cursor-pointer hover:brightness-95 transition-all" : ""}`}
    >
      <span className={`${s.icon} leading-none`}>{badge.icon}</span>
      {!iconOnly && <span>{badge.name}</span>}
    </Tag>
  );
}
