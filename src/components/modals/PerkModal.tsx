"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { Modal } from "@/components/ui/Modal";
import { Picture } from "@/components/ui/Picture";
import { contentTypeAction, contentTypeIcon, contentTypeLabel } from "@/lib/contentType";

/** Shows a perk and asks before spending coins on it. */
export function PerkModal() {
  const { selectedPerk: perk, setSelectedPerk, myInventory, perkLinks, balance, isPurchasing, handlePurchase, isOn } = useDashboard();
  if (!perk) return null;
  const owned = myInventory.some((i) => i.content_id === perk.id);
  const link = owned ? perkLinks[perk.id] : undefined;
  const isForSale = perk.is_active !== false && isOn("wallet");
  const missing = perk.price - balance;
  const main = "flex-1 rounded-xl bg-ink py-2.5 text-center text-sm font-medium uppercase tracking-wider text-ink-fg transition-colors hover:bg-primary-600 disabled:opacity-50";

  return (
    <Modal onClose={() => setSelectedPerk(null)} labelledBy="perk-title" size="sm">
      <div className="p-6 text-center">
        <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border border-edge bg-canvas">
          <Picture src={perk.thumbnail_url} className="h-full w-full object-cover" fallback={contentTypeIcon(perk.content_type, "w-10 h-10")} />
        </div>
        <h3 id="perk-title" className="mt-4 text-3xl text-fg">{perk.title}</h3>
        <p className="text-xs text-muted">{contentTypeLabel(perk.content_type)}</p>
        {perk.description && <p className="mt-3 text-sm text-fg-2">{perk.description}</p>}
        <p className="mt-4 rounded-xl bg-canvas px-4 py-3 text-sm text-fg-2">
          {owned ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400"><ShieldCheck className="h-4 w-4" aria-hidden /> You own this</span>
          ) : !isForSale ? (
            "This perk is no longer available."
          ) : missing > 0 ? (
            <>This costs <strong>{perk.price}¢</strong>. You need {missing.toLocaleString()}¢ more.</>
          ) : (
            <>Unlock this for <strong>{perk.price}¢</strong>? You will have {(balance - perk.price).toLocaleString()}¢ left.</>
          )}
        </p>
        <div className="mt-5 flex gap-3">
          <button type="button" onClick={() => setSelectedPerk(null)} className="flex-1 rounded-xl bg-surface-2 py-2.5 text-sm font-medium uppercase tracking-wider text-fg-2 transition-colors hover:bg-surface-3">{owned ? "Close" : "Cancel"}</button>
          {!owned && isForSale && <button type="button" onClick={() => handlePurchase(perk)} disabled={isPurchasing || missing > 0} className={main}>{isPurchasing ? "Unlocking…" : `Unlock for ${perk.price}¢`}</button>}
          {link && <a href={link} target="_blank" rel="noopener noreferrer" className={main}>{contentTypeAction(perk.content_type)}</a>}
        </div>
        {owned && !link && <p className="mt-3 text-xs text-muted">The link isn’t set yet. Ask an admin to add it.</p>}
      </div>
    </Modal>
  );
}
