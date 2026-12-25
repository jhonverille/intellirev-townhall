"use client";

import React, { useState } from "react";
import { Plus, SmilePlus, ThumbsUp } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import type { Perk, Post } from "@/types";
import { cn } from "@/lib/cn";

/**
 * One reaction row per post: the 👍 like comes first, then every sticker that has at least
 * one reaction, then a "+" that opens the picker. Every chip toggles. Stickers are free to use.
 */
export function ReactionRow({ post, size = "md" }: { post: Post; size?: "sm" | "md" }) {
  const { postReactions, myReactions, likedPostIds, handleLike, handleReact, isReacting, stickerCatalog } = useDashboard();
  const postId = post.id;
  const summary = postReactions[postId] ?? [];
  const mine = new Set(myReactions[postId] ?? []);
  const liked = likedPostIds.has(postId);
  const likes = post.likes_count ?? 0;
  const byId = new Map(stickerCatalog.map((s) => [s.id, s]));
  const busy = isReacting === postId;

  const chip = (active: boolean) =>
    cn(
      "flex items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium tabular-nums transition-all duration-150 active:scale-95 disabled:opacity-50",
      size === "sm" ? "h-7" : "h-8",
      active ? "border-primary-200 bg-primary-50 text-primary-700" : "border-edge bg-surface text-fg-2 hover:border-edge-strong hover:bg-surface-2"
    );

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" onClick={() => handleLike(postId)} aria-pressed={liked} aria-label={liked ? "Remove like" : "Like"} className={chip(liked)}>
        <ThumbsUp className={cn("h-3.5 w-3.5", liked && "fill-current")} aria-hidden />
        {likes > 0 && <span>{likes}</span>}
      </button>

      {summary.map((r) => {
        const sticker = r.content_id ? byId.get(r.content_id) : undefined;
        const active = !!r.content_id && mine.has(r.content_id);
        return (
          <button
            key={r.content_id ?? r.sticker_title}
            type="button"
            disabled={busy || !sticker || (sticker.is_active === false && !active)}
            onClick={() => sticker && handleReact(postId, sticker)}
            aria-pressed={active}
            title={r.sticker_title}
            className={chip(active)}
          >
            <span className={cn("flex items-center justify-center overflow-hidden rounded-full", size === "sm" ? "h-4 w-4" : "h-5 w-5")}>
              {r.sticker_url ? <img src={r.sticker_url} alt={r.sticker_title} className="h-full w-full object-cover" /> : "✨"}
            </span>
            <span>{r.reaction_count}</span>
          </button>
        );
      })}

      <StickerPicker postId={postId} size={size} />
    </div>
  );
}

/**
 * Picker popover. In reaction mode (postId) every sticker is shown and tapping toggles it on the
 * post. In insert mode (onInsert) tapping inserts the :shortcode: into the text being written.
 */
export function StickerPicker({
  postId,
  onInsert,
  size = "md",
  align = "left",
}: {
  postId?: string;
  onInsert?: (shortcode: string) => void;
  size?: "sm" | "md";
  align?: "left" | "right";
}) {
  const { stickerCatalog, myReactions, isReacting, handleReact } = useDashboard();
  const stickers = stickerCatalog.filter((s) => s.is_active !== false);
  const [open, setOpen] = useState(false);
  const insertMode = typeof onInsert === "function";
  const mine = new Set(postId ? myReactions[postId] ?? [] : []);

  const title = (p: Perk) => (p.shortcode ? `:${p.shortcode}:  —  ${p.title}` : p.title);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={insertMode ? "Add a sticker" : "Add a reaction"}
        title={insertMode ? "Add a sticker" : "Add a reaction"}
        className={cn(
          "flex items-center justify-center rounded-full border border-dashed border-edge-strong text-muted transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-600",
          insertMode ? "h-8 w-8 border-solid border-transparent hover:border-primary-300" : size === "sm" ? "h-7 w-7" : "h-8 w-8"
        )}
      >
        {insertMode ? <SmilePlus className="h-5 w-5" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden />
          <div
            role="dialog"
            aria-label="Choose a sticker"
            className={cn(
              // On phones it is placed on the screen, above the menu bar, because there is no room beside the button.
              "fixed inset-x-4 bottom-20 z-20 overflow-hidden rounded-xl border border-edge bg-surface shadow-lg animate-in fade-in duration-150 sm:absolute sm:bottom-full sm:mb-2 sm:w-72",
              align === "right" ? "sm:left-auto sm:right-0" : "sm:left-0 sm:right-auto"
            )}
          >
            <div className="max-h-56 overflow-y-auto p-3 scrollbar-thin">
              {stickers.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted">No stickers yet. An admin can add some in the admin panel.</p>
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  {stickers.map((s) => {
                    const active = mine.has(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={!insertMode && isReacting === postId}
                        title={title(s)}
                        aria-pressed={!insertMode ? active : undefined}
                        onClick={() => {
                          if (insertMode) {
                            if (s.shortcode) onInsert!(s.shortcode);
                            setOpen(false);
                            return;
                          }
                          handleReact(postId!, s);
                        }}
                        className={cn(
                          "flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border transition-all hover:scale-105 disabled:opacity-50",
                          active ? "border-primary-500 ring-2 ring-primary-200" : "border-edge hover:border-edge-strong"
                        )}
                      >
                        {s.thumbnail_url ? <img src={s.thumbnail_url} alt={s.title} className="h-full w-full object-cover" /> : <span className="text-lg">✨</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
