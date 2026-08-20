"use client";

import React, { useState } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { X, Package } from "lucide-react";
import { contentTypeIcon } from "@/lib/contentType";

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
    if (!contentId) { alert("Please choose an item to list."); return; }
    if (isNaN(priceNum) || priceNum < 0) { alert("Please enter a valid price."); return; }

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
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Package className="w-5 h-5 text-slate-700" /> Sell From Your Collection
          </h3>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {listable.length === 0 ? (
          <div className="p-8 text-center">
            <Package className="w-10 h-10 mx-auto mb-3 text-slate-200" />
            <p className="text-sm font-bold text-slate-600">Nothing available to sell</p>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Unlock something from Office Perks first, or you may already have your
              items listed. Recognition badges can&apos;t be traded.
            </p>
            <button
              onClick={handleClose}
              className="mt-5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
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
                          : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                        {item.content?.thumbnail_url ? (
                          <img src={item.content.thumbnail_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          contentTypeIcon(item.content?.content_type, "w-5 h-5")
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-800 truncate">{item.content?.title}</p>
                        <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">
                          {item.content?.content_type}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">
                Your price (HR Coins) *
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold font-mono">¢</span>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value === "" ? "" : Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 text-slate-800"
                />
              </div>
              {typeof price === "number" && price > 0 && (
                <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                  A 10% exchange fee is deducted on sale — you&apos;ll receive{" "}
                  <span className="font-bold text-slate-600">¢{price - Math.floor(price * 0.1)}</span>.
                </p>
              )}
              {selected?.content?.price != null && (
                <p className="text-[10px] text-slate-400 mt-1">
                  Originally listed in Office Perks at ¢{selected.content.price}.
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl text-sm font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !contentId}
                className="flex-1 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2.5 rounded-xl text-sm font-bold transition-colors"
              >
                {isSubmitting ? "Listing…" : "List for Sale"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
