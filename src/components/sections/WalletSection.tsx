"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { ArrowUpRight, ArrowDownLeft, Coins, Calendar } from "lucide-react";

export function WalletSection() {
  const {
    balance,
    transactions,
    setIsSendCoinsModalOpen,
  } = useDashboard();

  // Calculate statistics
  const totalCredits = transactions
    .filter((t) => t.amount > 0)
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalDebits = transactions
    .filter((t) => t.amount < 0)
    .reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);

  return (
    <div className="space-y-6">
      {/* Welcome & Balance Overview */}
      <div className="border-b border-edge pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="space-y-1">
          <h2 className="text-5xl text-fg xl:text-6xl">Wallet</h2>
          <p className="text-muted text-sm">Send coins to colleagues and see where yours came from.</p>
        </div>
        <button
          onClick={() => setIsSendCoinsModalOpen(true)}
          className="bg-ink hover:bg-primary-600 text-ink-fg px-6 py-3 rounded-xl text-sm font-medium uppercase tracking-wider transition-all active:scale-95 flex items-center justify-center gap-2"
        >
          <Coins className="w-4 h-4" /> Send Coins
        </button>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Balance Card */}
        <div className="bg-[#a24132] rounded p-6 text-white">
          <p className="font-mono text-2xs uppercase tracking-wider">Available Balance</p>
          <h3 className="mt-2 text-5xl">{balance.toLocaleString()}¢</h3>
        </div>

        {/* Total Earned Card */}
        <div className="bg-surface rounded-2xl border border-edge p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-500/15 rounded-xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <ArrowDownLeft className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="eyebrow">Total Received</p>
            <h4 className="display text-3xl text-fg mt-1.5">{totalCredits.toLocaleString()}¢</h4>
          </div>
        </div>

        {/* Total Spent Card */}
        <div className="bg-surface rounded-2xl border border-edge p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-rose-50 dark:bg-rose-500/15 rounded-xl flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
            <ArrowUpRight className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="eyebrow">Total Spent</p>
            <h4 className="display text-3xl text-fg mt-1.5">{totalDebits.toLocaleString()}¢</h4>
          </div>
        </div>
      </div>

      {/* Transaction History Ledger */}
      <div className="bg-surface rounded-2xl border border-edge shadow-sm overflow-hidden">
        <div className="p-5 border-b border-edge-soft ">
          <h3 className="text-2xl text-fg">Transaction history</h3>
        </div>
        <div className="overflow-x-auto">
          {transactions.length === 0 ? (
            <div className="p-12 text-center text-muted">
              <Coins className="w-10 h-10 mx-auto mb-3 opacity-20" />
              <p className="text-xs font-medium">No transactions yet.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="eyebrow bg-canvas">
                  <th className="p-4 border-b border-edge font-normal">Description</th>
                  <th className="p-4 border-b border-edge font-normal">Type</th>
                  <th className="p-4 border-b border-edge font-normal">Date & Time</th>
                  <th className="p-4 border-b border-edge font-normal text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-soft">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-surface-2/50 transition-colors">
                    <td className="p-4">
                      <p className="text-sm font-semibold text-fg">{tx.description}</p>
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
                        tx.amount > 0 
                          ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/30" 
                          : "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-400 border-red-100 dark:border-red-500/30"
                      }`}>
                        <span className="capitalize">{tx.transaction_type.replace(/_/g, " ")}</span>
                      </span>
                    </td>
                    <td className="p-4 text-xs text-muted font-medium">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-muted" />
                        {new Date(tx.created_at).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums">
                      <span className={tx.amount > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                        {tx.amount > 0 ? "+" : ""}{tx.amount}¢
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
