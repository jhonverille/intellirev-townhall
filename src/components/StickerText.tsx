"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";

/** A web address, or a :shortcode: (letters, digits and underscores). */
const TOKEN_RE = /(https?:\/\/[^\s<>"]+)|:([a-z0-9_]+):/gi;

/** Leaves out punctuation that ends the sentence, and a closing bracket the address did not open. */
function trimAddress(url: string) {
  let extra = url.split(")").length - url.split("(").length;
  let end = url.length;
  while (end > 0 && (".,;:!?'”’".includes(url[end - 1]) || (url[end - 1] === ")" && extra > 0))) {
    if (url[end - 1] === ")") extra--;
    end--;
  }
  return url.slice(0, end);
}

/**
 * Shows user text with web addresses as links and :shortcode: tokens as stickers.
 *
 * Content is stored as plain text and never becomes HTML: this splits the string and returns
 * React nodes. An unknown shortcode stays as it was typed.
 */
export function StickerText({ text, className = "", size = "md" }: {
  text?: string | null;
  className?: string;
  size?: "sm" | "md";
}) {
  const { stickerCatalog } = useDashboard();
  if (!text) return null;

  const bySlug = new Map(stickerCatalog.flatMap((s) => (s.shortcode ? [[s.shortcode.toLowerCase(), s] as const] : [])));
  const dim = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  const nodes: React.ReactNode[] = [];
  const re = new RegExp(TOKEN_RE);
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(text)) !== null) {
    const sticker = m[2] && bySlug.get(m[2].toLowerCase());
    // The colon that ends an unknown code may start a real one, as in "10:30:clap:".
    if (m[2] && !sticker) { re.lastIndex = m.index + m[0].length - 1; continue; }
    if (m.index > last) nodes.push(text.slice(last, m.index));
    if (sticker) {
      nodes.push(sticker.thumbnail_url
        ? <img key={m.index} src={sticker.thumbnail_url} alt={`:${sticker.shortcode}:`} title={`:${sticker.shortcode}:`} className={`${dim} inline-block align-text-bottom mx-0.5`} />
        : <span key={m.index} title={`:${sticker.shortcode}:`} className="mx-0.5">✨</span>);
      last = m.index + m[0].length;
    } else {
      const url = trimAddress(m[1]);
      nodes.push(<a key={m.index} href={url} target="_blank" rel="noopener noreferrer" className="text-primary-600 underline underline-offset-2 hover:text-primary-700">{url}</a>);
      last = m.index + url.length;
    }
    re.lastIndex = last;
  }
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
