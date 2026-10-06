"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { ShieldCheck } from "lucide-react";
import { Perk } from "@/types";
import { contentTypeIcon, contentTypeAction, contentTypeLabel } from "@/lib/contentType";
import { ListSkeleton } from "@/components/ui/Skeleton";

export function OfficePerksWidget() {
  const { perks, purchases, isPurchasing, handlePurchase, hasMorePerks, isLoadingMorePerks, loadMorePerks, isDataLoading } = useDashboard();

  return (
    <div className="bg-surface rounded-2xl border border-edge overflow-hidden shadow-sm">
      <div className="p-5 border-b border-edge-soft flex justify-between items-center bg-canvas/50">
        <div>
          <h3 className="font-semibold text-fg">Office Perks</h3>
          <p className="text-2xs text-muted font-semibold uppercase tracking-widest">Internal Movies &amp; Games</p>
        </div>
        {hasMorePerks && (
          <button
            onClick={loadMorePerks}
            disabled={isLoadingMorePerks}
            className="text-primary-600 text-xs font-semibold cursor-pointer hover:underline disabled:opacity-50"
          >
            {isLoadingMorePerks ? "Loading…" : "Explore All"}
          </button>
        )}
      </div>
      <div className="p-4 space-y-4">
        {perks.length === 0 && isDataLoading && <ListSkeleton rows={2} />}
        {perks.length === 0 && !isDataLoading && (
          <p className="py-6 text-center text-xs text-muted">No perks available yet.</p>
        )}
        {perks.map((perk: Perk) => (
          <div
            key={perk.id}
            onClick={() => !purchases.includes(perk.id) && handlePurchase(perk)}
            className={`flex gap-4 p-3 rounded-xl transition-colors cursor-pointer group border ${
              purchases.includes(perk.id) ? "bg-primary-50/50 border-primary-100" : "hover:bg-surface-2 border-transparent hover:border-edge-soft"
            }`}
          >
            <div className="w-16 h-16 bg-surface rounded-xl flex items-center justify-center border border-edge shadow-sm group-hover:scale-105 transition-transform overflow-hidden relative shrink-0">
              {perk.thumbnail_url ? (
                <img src={perk.thumbnail_url} alt="" className="w-full h-full object-cover" />
              ) : (
                contentTypeIcon(perk.content_type, "w-7 h-7")
              )}
              {purchases.includes(perk.id) && (
                <div className="absolute inset-0 bg-primary-600/10 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-primary-600" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-fg leading-snug">{perk.title}</p>
              <div className="flex items-center gap-2 mt-0.5">
                {purchases.includes(perk.id) ? (
                  <span className="text-2xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-tighter">UNLOCKED</span>
                ) : (
                  <span className="text-2xs font-bold text-primary-600 uppercase tracking-tighter">{perk.price} ¢</span>
                )}
                <span className="text-faint">•</span>
                <span className="text-2xs bg-surface-2 text-muted px-1.5 py-0.5 rounded font-semibold uppercase">{perk.content_type}</span>
              </div>
              {purchases.includes(perk.id) && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (perk.content_url) {
                      window.open(perk.content_url, "_blank", "noopener,noreferrer");
                    }
                  }}
                  title={perk.content_url ? `Open ${contentTypeLabel(perk.content_type).toLowerCase()}` : "Content URL not set — contact admin"}
                  className={`mt-2 px-3 py-1 rounded-lg text-2xs font-bold uppercase tracking-widest transition-colors ${
                    perk.content_url
                      ? "bg-primary-600 hover:bg-primary-700 text-white cursor-pointer"
                      : "bg-surface-3 text-muted cursor-not-allowed"
                  }`}
                >
                  {contentTypeAction(perk.content_type)}
                </button>
              )}
            </div>
            {isPurchasing === perk.id && (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600 self-center shrink-0" />
            )}
          </div>
        ))}
        {hasMorePerks && (
          <button
            onClick={loadMorePerks}
            disabled={isLoadingMorePerks}
            className="w-full mt-2 py-2 rounded-xl border border-dashed border-edge text-xs font-semibold text-muted hover:border-primary-400 hover:text-primary-600 hover:bg-primary-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isLoadingMorePerks ? (
              <>
                <span className="animate-spin rounded-full h-3 w-3 border-b-2 border-primary-600" />
                Loading…
              </>
            ) : (
              "Load More Perks"
            )}
          </button>
        )}
      </div>
    </div>
  );
}
