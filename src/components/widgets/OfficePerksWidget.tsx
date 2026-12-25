"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { Picture } from "@/components/ui/Picture";
import { contentTypeIcon, contentTypeLabel } from "@/lib/contentType";
import { cn } from "@/lib/cn";

export function OfficePerksWidget() {
  const { perks: allPerks, myInventory, setSelectedPerk, hasMorePerks, isLoadingMorePerks, loadMorePerks, isDataLoading } = useDashboard();
  const owned = new Set(myInventory.map((i) => i.content_id));
  // Admins and owners also receive perks that are off sale.
  const perks = allPerks.filter((p) => p.is_active !== false);

  return (
    <section className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-sm">
      <div className="border-b border-edge-soft bg-canvas/50 p-5">
        <h3 className="font-semibold text-fg">Office Perks</h3>
        <p className="text-xs font-medium text-muted">Movies and games you can unlock with coins</p>
      </div>
      <div className="space-y-2 p-4">
        {perks.length === 0 && isDataLoading && <ListSkeleton rows={2} />}
        {perks.length === 0 && !isDataLoading && !hasMorePerks && <p className="py-6 text-center text-xs text-muted">No perks available yet.</p>}
        {perks.map((perk) => (
          <button
            key={perk.id}
            type="button"
            onClick={() => setSelectedPerk(perk)}
            className={cn("group flex w-full gap-4 rounded-xl border p-3 text-left transition-colors", owned.has(perk.id) ? "border-primary-100 bg-primary-50/50" : "border-transparent hover:border-edge-soft hover:bg-surface-2")}
          >
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-edge bg-surface shadow-sm transition-transform group-hover:scale-105">
              <Picture src={perk.thumbnail_url} className="h-full w-full object-cover" fallback={contentTypeIcon(perk.content_type, "w-7 h-7")} />
            </span>
            <span className="min-w-0 flex-1 self-center">
              <span className="block text-sm font-semibold leading-snug text-fg">{perk.title}</span>
              <span className="mt-0.5 flex items-center gap-2 text-xs font-medium">
                {owned.has(perk.id)
                  ? <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Unlocked</span>
                  : <span className="text-primary-600">{perk.price}¢</span>}
                <span className="rounded bg-surface-2 px-1.5 py-0.5 text-muted">{contentTypeLabel(perk.content_type)}</span>
              </span>
            </span>
          </button>
        ))}
        {hasMorePerks && (
          <button type="button" onClick={loadMorePerks} disabled={isLoadingMorePerks} className="w-full rounded-xl border border-dashed border-edge py-2 text-xs font-semibold text-muted transition-all hover:border-primary-400 hover:bg-primary-50 hover:text-primary-600 disabled:opacity-50">
            {isLoadingMorePerks ? "Loading…" : "Load more perks"}
          </button>
        )}
      </div>
    </section>
  );
}
