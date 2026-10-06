"use client";

import React, { useState } from "react";
import { Plus, ShoppingBag, SmilePlus, ThumbsUp } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import type { Perk } from "@/types";
import { cn } from "@/lib/cn";

/**
 * One reaction row per post: the 👍 like comes first, then every sticker that has at least
 * one reaction, then a "+" that opens the picker. Every chip toggles. Stickers are free to use;
 * the Shop tab only appears when the `sticker_shop` feature flag is on.
 */
export function ReactionRow({ postId, size = "md", align = "left" }: { postId: string; size?: "sm" | "md"; align?: "left" | "right" }) {
  const { postReactions, myReactions, likedPostIds, handleLike, handleReact, isReacting, stickerCatalog, posts } = useDashboard();
  const summary = postReactions[postId] ?? [];
  const mine = new Set(myReactions[postId] ?? []);
  const liked = likedPostIds.has(postId);
  const likes = posts.find((p) => p.id === postId)?.likes_count ?? 0;
  const byId = new Map(stickerCatalog.map((s) => [s.id, s]));
  const busy = isReacting === postId;

  const chip = (active: boolean) =>
    cn(
      "flex items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium tabular-nums transition-all duration-150 active:scale-95 disabled:opacity-50",
      size === "sm" ? "h-7" : "h-8",
      active ? "border-primary-200 bg-primary-50 text-primary-700" : "border-edge bg-surface text-fg-2 hover:border-edge-strong hover:bg-surface-2"
    );

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", align === "right" && "justify-end")}>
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
            disabled={busy || !sticker}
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
  const { stickerCatalog, myReactions, isReacting, handleReact, appFeatures, myInventory, handlePurchase, isPurchasing, balance } = useDashboard();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "shop">("all");
  const insertMode = typeof onInsert === "function";
  const shopEnabled = appFeatures["sticker_shop"] === true;
  const mine = new Set(postId ? myReactions[postId] ?? [] : []);
  const ownedIds = new Set(myInventory.filter((i: any) => i.content?.content_type === "sticker").map((i: any) => i.content_id));
  const shopStickers = stickerCatalog.filter((s) => !ownedIds.has(s.id));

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
              "absolute bottom-full z-20 mb-2 w-72 overflow-hidden rounded-xl border border-edge bg-surface shadow-lg animate-in fade-in zoom-in-95 duration-150",
              align === "right" ? "right-0" : "left-0"
            )}
          >
            {shopEnabled && (
              <div className="flex border-b border-edge-soft">
                {(["all", "shop"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors",
                      tab === t ? "border-b-2 border-primary-600 text-primary-700" : "text-muted hover:text-fg"
                    )}
                  >
                    {t === "shop" && <ShoppingBag className="h-3.5 w-3.5" aria-hidden />}
                    {t === "all" ? "Stickers" : "Shop"}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-56 overflow-y-auto p-3 scrollbar-thin">
              {tab === "all" ? (
                stickerCatalog.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted">No stickers yet. An admin can add some in the admin panel.</p>
                ) : (
                  <div className="grid grid-cols-5 gap-2">
                    {stickerCatalog.map((s) => {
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
                )
              ) : shopStickers.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted">You already own every sticker in the shop.</p>
              ) : (
                <div className="space-y-1.5">
                  {shopStickers.map((s) => (
                    <div key={s.id} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-surface-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-edge bg-surface">
                        {s.thumbnail_url ? <img src={s.thumbnail_url} alt="" className="h-full w-full object-cover" /> : <span className="text-sm">✨</span>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-fg-2">{s.title}</p>
                        {s.shortcode && <p className="truncate text-xs text-muted">:{s.shortcode}:</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePurchase(s)}
                        disabled={isPurchasing === s.id || balance < s.price}
                        className="shrink-0 rounded-lg bg-primary-600 px-2 py-1 text-xs font-medium text-white transition-colors hover:bg-primary-700 disabled:opacity-40"
                      >
                        {isPurchasing === s.id ? "…" : `${s.price}¢`}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
