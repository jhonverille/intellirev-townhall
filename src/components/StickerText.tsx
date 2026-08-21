"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import type { Perk } from "@/types";

/** Matches :shortcode: — letters, digits and underscores only, same charset slugify_shortcode emits. */
const SHORTCODE_RE = /:([a-z0-9_]+):/gi;

/**
 * Renders user text with :shortcode: tokens replaced by their sticker art.
 *
 * Post and comment content is stored and rendered as plain text (no markdown, no HTML, no
 * dangerouslySetInnerHTML anywhere in this codebase), so this deliberately keeps that property:
 * it splits the string and returns React nodes. An unknown shortcode is left as literal text,
 * so a colon-heavy sentence never silently loses characters.
 */
export function StickerText({ text, className = "", size = "md" }: {
  text?: string | null;
  className?: string;
  size?: "sm" | "md";
}) {
  const { stickerCatalog } = useDashboard();

  if (!text) return null;

  // Shortcode -> sticker, built from the catalog already in context. No extra fetch.
  const bySlug = new Map<string, Perk>();
  for (const s of stickerCatalog) {
    if (s.shortcode) bySlug.set(s.shortcode.toLowerCase(), s);
  }

  const dim = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  SHORTCODE_RE.lastIndex = 0;

  while ((m = SHORTCODE_RE.exec(text)) !== null) {
    const sticker = bySlug.get(m[1].toLowerCase());
    if (!sticker) continue;                       // unknown -> leave as plain text
    if (m.index > last) nodes.push(text.slice(last, m.index));
    nodes.push(
      sticker.thumbnail_url ? (
        <img
          key={`${m.index}-${sticker.id}`}
          src={sticker.thumbnail_url}
          alt={`:${sticker.shortcode}:`}
          title={`:${sticker.shortcode}:`}
          className={`${dim} inline-block align-text-bottom mx-0.5`}
        />
      ) : (
        <span key={`${m.index}-${sticker.id}`} title={`:${sticker.shortcode}:`} className="mx-0.5">✨</span>
      )
    );
    last = m.index + m[0].length;
  }

  if (last === 0) return <span className={className}>{text}</span>;
  if (last < text.length) nodes.push(text.slice(last));

  return <span className={className}>{nodes}</span>;
}

/**
 * Inserts a :shortcode: into a controlled text input's value.
 * Appends with sensible spacing rather than tracking caret position — these are single-line
 * comment boxes, and caret restoration across a controlled re-render isn't worth the complexity.
 */
export function appendShortcode(current: string, shortcode: string): string {
  const token = `:${shortcode}:`;
  if (!current) return `${token} `;
  return `${current}${current.endsWith(" ") ? "" : " "}${token} `;
}
