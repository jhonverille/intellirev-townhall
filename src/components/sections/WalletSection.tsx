"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { Wallet, ArrowUpRight, ArrowDownLeft, Coins, Calendar, ChevronRight } from "lucide-react";

export function WalletSection() {
  const {
    balance,
    allTransactions,
    setIsSendCoinsModalOpen,
  } = useDashboard();

  // Calculate statistics
  const totalCredits = allTransactions
    .filter((t) => t.amount > 0)
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalDebits = allTransactions
    .filter((t) => t.amount < 0)
    .reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);

  return (
    <div className="space-y-6">
      {/* Welcome & Balance Overview */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <Wallet className="w-6 h-6 text-primary-600" /> Townhall Wallet
          </h2>
          <p className="text-slate-500 text-sm">Manage your HR Coins, send tokens to colleagues, and view transactions.</p>
        </div>
        <button
          onClick={() => setIsSendCoinsModalOpen(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-xl text-sm font-bold transition-all active:scale-95 flex items-center justify-center gap-2 shadow-md shadow-primary-200"
        >
          <Coins className="w-4 h-4" /> Send Coins
        </button>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Balance Card */}
        <div className="bg-gradient-to-br from-primary-600 to-indigo-700 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
          <div className="relative z-10 space-y-1">
            <p className="text-primary-100 text-xs uppercase font-bold tracking-widest opacity-85">Available Balance</p>
            <h3 className="text-4xl font-black font-mono">¢{balance.toLocaleString()}</h3>
            <p className="text-primary-200 text-[10px] pt-4">Earned from HR activities & engagement</p>
          </div>
          <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-4 translate-y-4">
            <Wallet className="w-32 h-32" />
          </div>
        </div>

        {/* Total Earned Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 shrink-0">
            <ArrowDownLeft className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest">Total Received</p>
            <h4 className="text-2xl font-black text-slate-800 font-mono mt-0.5">¢{totalCredits.toLocaleString()}</h4>
          </div>
        </div>

        {/* Total Spent Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600 shrink-0">
            <ArrowUpRight className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest">Total Spent</p>
            <h4 className="text-2xl font-black text-slate-800 font-mono mt-0.5">¢{totalDebits.toLocaleString()}</h4>
          </div>
        </div>
      </div>

      {/* Transaction History Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-slate-50/30">
          <h3 className="font-bold text-slate-800 text-sm">Full Transaction Ledger</h3>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Audit log of your earnings & transfers</p>
        </div>
        <div className="overflow-x-auto">
          {allTransactions.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Coins className="w-10 h-10 mx-auto mb-3 opacity-20" />
              <p className="text-xs font-bold uppercase tracking-widest">No transactions logged yet.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider font-bold">
                  <th className="p-4 border-b border-slate-200">Description</th>
                  <th className="p-4 border-b border-slate-200">Type</th>
                  <th className="p-4 border-b border-slate-200">Date & Time</th>
                  <th className="p-4 border-b border-slate-200 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-4">
                      <p className="text-sm font-bold text-slate-800">{tx.description}</p>
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border ${
                        tx.amount > 0 
                          ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                          : "bg-red-50 text-red-700 border-red-100"
                      }`}>
                        {tx.transaction_type}
                      </span>
                    </td>
                    <td className="p-4 text-xs text-slate-500 font-medium">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {new Date(tx.created_at).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </td>
                    <td className="p-4 text-right font-black font-mono">
                      <span className={tx.amount > 0 ? "text-emerald-600" : "text-red-600"}>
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
