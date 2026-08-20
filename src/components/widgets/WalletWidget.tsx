"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { Wallet, History, Send, ShoppingBag } from "lucide-react";

export function WalletWidget() {
  const { balance, transactions, setIsSendCoinsModalOpen, setActiveTab } = useDashboard();

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="p-5 border-b border-slate-100 flex justify-between items-center">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-primary-600" />
          Townhall Wallet
        </h3>
        <History 
          className="w-4 h-4 text-slate-400 cursor-pointer hover:text-slate-600" 
          onClick={() => setActiveTab("wallet")}
        />
      </div>
      <div className="p-6 text-center">
        <div className="bg-primary-50 w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-4 border-4 border-white shadow-inner">
          <span className="text-2xl font-bold text-primary-600">¢</span>
        </div>
        <p className="text-slate-400 text-xs uppercase font-bold tracking-widest mb-1">Available Coins</p>
        <h4 className="text-3xl font-black text-slate-900 mb-6 font-mono">{balance.toLocaleString()}</h4>

        <div className="space-y-3 mb-6 text-left">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Recent Activity</p>
          {transactions.length === 0 && (
            <p className="text-[10px] text-slate-300 italic px-1">No transactions yet.</p>
          )}
          {transactions.map((t) => (
            <div key={t.id} className="flex justify-between items-center bg-slate-50 p-2 rounded-lg border border-slate-100">
              <span className="text-[10px] font-medium text-slate-600 truncate max-w-[100px]">{t.description}</span>
              <span className={`text-[10px] font-black ${t.amount < 0 ? "text-red-500" : "text-emerald-500"}`}>
                {t.amount > 0 ? "+" : ""}{t.amount}¢
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => setIsSendCoinsModalOpen(true)}
            className="flex flex-col items-center justify-center p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all border border-slate-100 group"
          >
            <Send className="w-4 h-4 text-primary-500 mb-1 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold text-slate-500">SEND</span>
          </button>
          <button 
            onClick={() => setActiveTab("wallet")}
            className="flex flex-col items-center justify-center p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all border border-slate-100 group"
          >
            <ShoppingBag className="w-4 h-4 text-indigo-500 mb-1 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold text-slate-500">HISTORY</span>
          </button>
        </div>
      </div>
    </div>
  );
}
