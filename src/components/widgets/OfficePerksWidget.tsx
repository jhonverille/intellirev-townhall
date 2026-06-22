"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import {
  Wallet, History, Send, ShoppingBag,
  Tv, Gamepad2, ShieldCheck
} from "lucide-react";
import { Perk } from "@/types";

export function OfficePerksWidget() {
  const { perks, purchases, isPurchasing, handlePurchase, balance, transactions } = useDashboard();

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
        <div>
          <h3 className="font-bold text-slate-800">Office Perks</h3>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Internal Movies &amp; Games</p>
        </div>
        <span className="text-primary-600 text-xs font-bold cursor-pointer hover:underline">Explore All</span>
      </div>
      <div className="p-4 space-y-4">
        {perks.length === 0 && <p className="text-center text-xs text-slate-400 py-4 italic">Loading perks...</p>}
        {perks.map((perk: Perk) => (
          <div
            key={perk.id}
            onClick={() => !purchases.includes(perk.id) && handlePurchase(perk)}
            className={`flex gap-4 p-3 rounded-xl transition-colors cursor-pointer group border ${
              purchases.includes(perk.id) ? "bg-primary-50/50 border-primary-100" : "hover:bg-slate-50 border-transparent hover:border-slate-100"
            }`}
          >
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center border border-slate-200 shadow-sm group-hover:scale-105 transition-transform overflow-hidden relative">
              {perk.thumbnail_url ? (
                <img src={perk.thumbnail_url} alt="" className="w-full h-full object-cover" />
              ) : (
                perk.content_type === "movie" ? <Tv className="w-6 h-6 text-red-500" /> : <Gamepad2 className="w-6 h-6 text-blue-500" />
              )}
              {purchases.includes(perk.id) && (
                <div className="absolute inset-0 bg-primary-600/10 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-primary-600" />
                </div>
              )}
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-slate-800">{perk.title}</p>
              <div className="flex items-center gap-2 mt-0.5">
                {purchases.includes(perk.id) ? (
                  <span className="text-[10px] font-black text-emerald-600 uppercase tracking-tighter">UNLOCKED</span>
                ) : (
                  <span className="text-[10px] font-black text-primary-600 uppercase tracking-tighter">{perk.price} ¢</span>
                )}
                <span className="text-slate-300">•</span>
                <span className="text-[8px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded font-bold uppercase">{perk.content_type}</span>
              </div>
            </div>
            {purchases.includes(perk.id) && (
              <button className="bg-primary-600 text-white px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest h-fit mt-2">
                {perk.content_type === "movie" ? "Watch" : "Play"}
              </button>
            )}
            {isPurchasing === perk.id && (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600 self-center" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
