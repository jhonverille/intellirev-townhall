"use client";

import React, { useState } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { Package } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { contentTypeIcon } from "@/lib/contentType";

import { notify } from "@/lib/notify";

export function ListExchangeItemModal() {
  const {
    isListExchangeItemModalOpen,
    setIsListExchangeItemModalOpen,
    handleListInventoryItem,
    myInventory,
    exchangeItems,
    user,
  } = useDashboard();

  const [contentId, setContentId] = useState("");
  const [price, setPrice] = useState<number | "">("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isListExchangeItemModalOpen) return null;

  // You can only list something you currently own, that is tradeable, and that
  // you don't already have up for sale.
  const alreadyListed = new Set(
    exchangeItems.filter((i: any) => i.seller_id === user?.id).map((i: any) => i.content_id)
  );
  const listable = myInventory.filter(
    (item: any) => item.content?.transferable !== false && !alreadyListed.has(item.content_id)
  );

  const selected = listable.find((i: any) => i.content_id === contentId);

  const handleClose = () => {
    setContentId("");
    setPrice("");
    setIsListExchangeItemModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(price);
    if (!contentId) { notify("Please choose an item to list."); return; }
    if (isNaN(priceNum) || priceNum < 0) { notify("Please enter a valid price."); return; }

    setIsSubmitting(true);
    try {
      await handleListInventoryItem(contentId, priceNum);
      setContentId("");
      setPrice("");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal onClose={handleClose} labelledBy="list-item-title" size="md" className="overflow-hidden">
        {/* Header */}
        <div className="flex items-center px-6 py-4 pr-14 border-b border-edge-soft">
          <h3 id="list-item-title" className="text-lg font-semibold text-fg flex items-center gap-2">
            <Package className="w-5 h-5 text-primary-600" aria-hidden /> Sell From Your Collection
          </h3>
        </div>

        {listable.length === 0 ? (
          <div className="p-8 text-center">
            <Package className="w-10 h-10 mx-auto mb-3 text-faint" />
            <p className="text-sm font-semibold text-fg-2">Nothing available to sell</p>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Unlock something from Office Perks first, or you may already have your
              items listed. Recognition badges can&apos;t be traded.
            </p>
            <button
              onClick={handleClose}
              className="mt-5 bg-surface-2 hover:bg-surface-3 text-fg-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-widest mb-2">
                Item to sell *
              </label>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {listable.map((item: any) => {
                  const isSelected = contentId === item.content_id;
                  return (
                    <button
                      type="button"
                      key={item.content_id}
                      onClick={() => setContentId(item.content_id)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                        isSelected
                          ? "border-primary-500 bg-primary-50 ring-2 ring-primary-100"
                          : "border-edge hover:border-edge-strong hover:bg-surface-2"
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-surface border border-edge flex items-center justify-center overflow-hidden shrink-0">
                        {item.content?.thumbnail_url ? (
                          <img src={item.content.thumbnail_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          contentTypeIcon(item.content?.content_type, "w-5 h-5")
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-fg truncate">{item.content?.title}</p>
                        <p className="text-2xs text-muted uppercase font-semibold tracking-widest">
                          {item.content?.content_type}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-widest mb-1.5">
                Your price (HR Coins) *
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted font-semibold font-mono">¢</span>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value === "" ? "" : Number(e.target.value))}
                  className="w-full bg-canvas border border-edge rounded-xl pl-9 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 text-fg"
                />
              </div>
              {typeof price === "number" && price > 0 && (
                <p className="text-2xs text-muted mt-1.5 leading-relaxed">
                  A 10% exchange fee is deducted on sale — you&apos;ll receive{" "}
                  <span className="font-semibold text-fg-2">¢{price - Math.floor(price * 0.1)}</span>.
                </p>
              )}
              {selected?.content?.price != null && (
                <p className="text-2xs text-muted mt-1">
                  Originally listed in Office Perks at ¢{selected.content.price}.
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-edge-soft flex gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 bg-surface-2 hover:bg-surface-3 text-fg-2 py-2.5 rounded-xl text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !contentId}
                className="flex-1 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2.5 rounded-xl text-sm font-semibold transition-colors"
              >
                {isSubmitting ? "Listing…" : "List for Sale"}
              </button>
            </div>
          </form>
        )}
    </Modal>
  );
}
