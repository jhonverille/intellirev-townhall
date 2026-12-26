"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { History, Send } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";

export function WalletWidget() {
  const { balance, transactions, setIsSendCoinsModalOpen, setActiveTab, isDataLoading } = useDashboard();

  return (
    <div className="bg-surface rounded-2xl border border-edge overflow-hidden shadow-sm">
      <div className="p-5 border-b border-edge-soft flex justify-between items-center">
        <h3 className="text-2xl text-fg">Townhall Wallet</h3>
      </div>
      <div className="p-5">
        <p className="eyebrow text-primary-600">Available Coins</p>
        <h4 className="display mb-6 mt-2 text-6xl text-fg">{balance.toLocaleString()}</h4>

        <div className="space-y-3 mb-6 text-left">
          <p className="eyebrow">Recent Activity</p>
          {transactions.length === 0 && isDataLoading && (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full rounded-lg" />
              <Skeleton className="h-8 w-full rounded-lg" />
            </div>
          )}
          {transactions.length === 0 && !isDataLoading && (
            <p className="text-xs text-muted">No transactions yet.</p>
          )}
          {transactions.slice(0, 5).map((t) => (
            <div key={t.id} className="flex justify-between items-center border-t border-edge-soft pt-2.5">
              <span className="text-xs text-fg-2 truncate min-w-0 flex-1 pr-2" title={t.description}>{t.description}</span>
              <span className={`font-mono text-xs ${t.amount < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>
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
            <span className="text-2xs font-semibold text-muted">Send</span>
          </button>
          <button 
            onClick={() => setActiveTab("wallet")}
            className="flex flex-col items-center justify-center p-3 bg-canvas hover:bg-surface-3 rounded-xl transition-all border border-edge-soft group"
          >
            <History className="w-4 h-4 text-primary-500 mb-1 group-hover:scale-110 transition-transform" />
            <span className="text-2xs font-semibold text-muted">History</span>
          </button>
        </div>
      </div>
    </div>
  );
}
