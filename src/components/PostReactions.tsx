"use client";

import React, { useState } from "react";
import { Smile, ShoppingBag, Sticker as StickerIcon } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import type { Perk } from "@/types";

/**
 * Aggregated reaction chips for a post — up to 4 distinct stickers plus a "+N" overflow chip.
 * Renders nothing when the post has no reactions, so existing posts look unchanged.
 */
export function PostReactionBar({ postId }: { postId: string }) {
  const { postReactions } = useDashboard();
  const summary = postReactions[postId];
  if (!summary || summary.length === 0) return null;

  const shown = summary.slice(0, 4);
  const overflow = summary.length - shown.length;
  const total = summary.reduce((sum, s) => sum + s.reaction_count, 0);

  return (
    <span className="flex items-center gap-1">
      {shown.map((r) => (
        <span
          key={r.sticker_title}
          title={`${r.sticker_title} · ${r.reaction_count}`}
          className="w-5 h-5 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center overflow-hidden text-[10px]"
        >
          {r.sticker_url ? <img src={r.sticker_url} alt="" className="w-full h-full object-cover" /> : "✨"}
        </span>
      ))}
      {overflow > 0 && (
        <span className="text-[10px] font-bold text-slate-400">+{overflow}</span>
      )}
      <span className="text-[11px] text-slate-400 ml-0.5">{total}</span>
    </span>
  );
}

/**
 * The "React" button plus its popover. Two tabs: stickers you own (tap to react, tap your active
 * one again to remove it), and a Shop tab to buy more — buying lands the sticker in your inventory
 * immediately and it becomes usable without closing the popover.
 */
export function StickerPicker({ postId, compact = false, onInsert, align = "center" }: {
  /** Reaction target. Omit when using `onInsert` (text-insert mode). */
  postId?: string;
  compact?: boolean;
  /** When provided, picking a sticker inserts its :shortcode: instead of reacting. */
  onInsert?: (shortcode: string) => void;
  align?: "center" | "left" | "right";
}) {
  const {
    myInventory, stickerCatalog, myReactions, isReacting,
    handleReact, handleRemoveReaction, handlePurchase, isPurchasing, balance,
  } = useDashboard();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"mine" | "shop">("mine");
  const insertMode = typeof onInsert === "function";

  const ownedStickers = myInventory.filter((i: any) => i.content?.content_type === "sticker");
  const ownedIds = new Set(ownedStickers.map((i: any) => i.content_id));
  const shopStickers = stickerCatalog.filter((s) => !ownedIds.has(s.id));
  const activeContentId = postId ? myReactions[postId] : undefined;

  /** Hover text teaches the shortcode, so people learn they can type it too. */
  const stickerTitle = (p?: Perk) =>
    p?.shortcode ? `:${p.shortcode}:  —  ${p.title}` : (p?.title ?? "");

  const togglePicker = () => {
    if (!open) setTab(ownedStickers.length > 0 ? "mine" : "shop");
    setOpen((v) => !v);
  };

  return (
    <div className={`relative ${compact ? "" : "flex-1"}`}>
      {compact ? (
        <button
          type="button"
          onClick={togglePicker}
          title={insertMode ? "Add a sticker" : "React with a sticker"}
          className={`flex items-center gap-1.5 text-sm font-semibold transition-colors ${
            activeContentId ? "text-primary-600" : "text-slate-700 hover:text-primary-600"
          }`}
        >
          <Smile className={`w-5 h-5 ${activeContentId ? "fill-primary-100" : ""}`} />
        </button>
      ) : (
        <button
          onClick={togglePicker}
          className={`w-full flex items-center justify-center gap-2 py-3 text-sm font-semibold transition-colors hover:bg-slate-50 ${
            activeContentId ? "text-primary-600" : "text-slate-500 hover:text-primary-600"
          }`}
        >
          <Smile className="w-4 h-4" /> <span className="hidden sm:inline">React</span>
        </button>
      )}

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          {/* Always opens upward: both call sites sit in a bottom action bar, so a downward
              popover runs off the viewport with nothing scrollable to recover it. */}
          <div className={`absolute z-20 w-72 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-100 ${
            align === "right" ? "right-0 bottom-9"
              : align === "left" ? "left-0 bottom-9"
              : compact ? "left-0 bottom-8" : "left-1/2 -translate-x-1/2 bottom-12"
          }`}>
            <div className="flex border-b border-slate-100">
              <button
                onClick={() => setTab("mine")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold transition-colors ${
                  tab === "mine" ? "text-primary-600 border-b-2 border-primary-600" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <StickerIcon className="w-3.5 h-3.5" /> My Stickers
              </button>
              <button
                onClick={() => setTab("shop")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold transition-colors ${
                  tab === "shop" ? "text-primary-600 border-b-2 border-primary-600" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" /> Shop
              </button>
            </div>

            <div className="p-3 max-h-56 overflow-y-auto">
              {tab === "mine" ? (
                ownedStickers.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-xs text-slate-400 font-medium mb-2">You don&apos;t own any stickers yet.</p>
                    <button onClick={() => setTab("shop")} className="text-xs font-bold text-primary-600 hover:underline">
                      Grab some in the Shop tab →
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-2">
                    {ownedStickers.map((item: any) => {
                      const isActive = activeContentId === item.content_id;
                      return (
                        <button
                          key={item.content_id}
                          disabled={!insertMode && isReacting === postId}
                          title={stickerTitle(item.content)}
                          onClick={() => {
                            if (insertMode) {
                              if (item.content?.shortcode) onInsert!(item.content.shortcode);
                              setOpen(false);
                              return;
                            }
                            isActive ? handleRemoveReaction(postId!) : handleReact(postId!, item.content as Perk);
                          }}
                          className={`w-10 h-10 rounded-lg border flex items-center justify-center overflow-hidden transition-all disabled:opacity-50 ${
                            isActive ? "border-primary-500 ring-2 ring-primary-200" : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          {item.content?.thumbnail_url ? (
                            <img src={item.content.thumbnail_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-lg">✨</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )
              ) : shopStickers.length === 0 ? (
                <p className="text-xs text-slate-400 font-medium text-center py-4">
                  {stickerCatalog.length === 0 ? "No stickers in the shop yet." : "You already own every sticker in the shop."}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {shopStickers.map((sticker) => (
                    <div key={sticker.id} className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-50">
                      <div className="w-8 h-8 rounded-lg border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center bg-white">
                        {sticker.thumbnail_url ? (
                          <img src={sticker.thumbnail_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-sm">✨</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-700 truncate">{sticker.title}</p>
                        {sticker.shortcode && (
                          <p className="text-[10px] text-slate-400 font-mono truncate">:{sticker.shortcode}:</p>
                        )}
                      </div>
                      <button
                        onClick={() => handlePurchase(sticker)}
                        disabled={isPurchasing === sticker.id || balance < sticker.price}
                        className="text-[10px] font-black text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-40 px-2 py-1 rounded-lg uppercase tracking-widest shrink-0 transition-colors"
                      >
                        {isPurchasing === sticker.id ? "…" : `${sticker.price}¢`}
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
