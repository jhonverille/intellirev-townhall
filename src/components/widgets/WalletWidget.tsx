"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { Wallet, History, Send, ShoppingBag } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";

export function WalletWidget() {
  const { balance, transactions, setIsSendCoinsModalOpen, setActiveTab, isDataLoading } = useDashboard();

  return (
    <div className="bg-surface rounded-2xl border border-edge overflow-hidden shadow-sm">
      <div className="p-5 border-b border-edge-soft flex justify-between items-center">
        <h3 className="font-semibold text-fg flex items-center gap-2">
          <Wallet className="w-4 h-4 text-primary-600" />
          Townhall Wallet
        </h3>
        <button
          type="button"
          onClick={() => setActiveTab("wallet")}
          aria-label="Open wallet history"
          className="-m-1.5 rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <History className="w-4 h-4" aria-hidden />
        </button>
      </div>
      <div className="p-6 text-center">
        <div className="bg-primary-50 w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-4 border-4 border-surface shadow-inner">
          <span className="text-2xl font-semibold text-primary-600">¢</span>
        </div>
        <p className="text-muted text-xs uppercase font-semibold tracking-widest mb-1">Available Coins</p>
        <h4 className="text-3xl font-bold text-fg mb-6 font-mono">{balance.toLocaleString()}</h4>

        <div className="space-y-3 mb-6 text-left">
          <p className="text-2xs font-bold text-muted uppercase tracking-widest px-1">Recent Activity</p>
          {transactions.length === 0 && isDataLoading && (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full rounded-lg" />
              <Skeleton className="h-8 w-full rounded-lg" />
            </div>
          )}
          {transactions.length === 0 && !isDataLoading && (
            <p className="px-1 text-xs text-muted">No transactions yet.</p>
          )}
          {transactions.map((t) => (
            <div key={t.id} className="flex justify-between items-center bg-canvas p-2 rounded-lg border border-edge-soft">
              <span className="text-2xs font-medium text-fg-2 truncate max-w-[100px]">{t.description}</span>
              <span className={`text-2xs font-bold ${t.amount < 0 ? "text-red-500" : "text-emerald-500"}`}>
                {t.amount > 0 ? "+" : ""}{t.amount}¢
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => setIsSendCoinsModalOpen(true)}
            className="flex flex-col items-center justify-center p-3 bg-canvas hover:bg-surface-3 rounded-xl transition-all border border-edge-soft group"
          >
            <Send className="w-4 h-4 text-primary-500 mb-1 group-hover:scale-110 transition-transform" />
            <span className="text-2xs font-semibold text-muted">SEND</span>
          </button>
          <button 
            onClick={() => setActiveTab("wallet")}
            className="flex flex-col items-center justify-center p-3 bg-canvas hover:bg-surface-3 rounded-xl transition-all border border-edge-soft group"
          >
            <ShoppingBag className="w-4 h-4 text-primary-500 mb-1 group-hover:scale-110 transition-transform" />
            <span className="text-2xs font-semibold text-muted">HISTORY</span>
          </button>
        </div>
      </div>
    </div>
  );
}
