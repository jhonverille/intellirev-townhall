"use client";

import React, { useState } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { X, Send, Coins, ArrowRight, ShieldAlert } from "lucide-react";

export function SendCoinsModal() {
  const {
    balance,
    allUsers,
    isSendCoinsModalOpen,
    setIsSendCoinsModalOpen,
    handleSendCoins,
  } = useDashboard();

  const [recipientId, setRecipientId] = useState("");
  const [amount, setAmount] = useState<number | "">("");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isSendCoinsModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientId) {
      alert("Please select a recipient.");
      return;
    }
    const transferAmount = Number(amount);
    if (isNaN(transferAmount) || transferAmount <= 0) {
      alert("Please enter a valid transfer amount.");
      return;
    }
    if (transferAmount > balance) {
      alert("Insufficient balance.");
      return;
    }

    setIsSubmitting(true);
    try {
      await handleSendCoins(recipientId, transferAmount, note.trim());
      // Reset form
      setRecipientId("");
      setAmount("");
      setNote("");
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedRecipient = allUsers.find((u) => u.id === recipientId);

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={() => setIsSendCoinsModalOpen(false)}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Coins className="w-5 h-5 text-primary-600 animate-pulse" /> Send HR Coins
          </h3>
          <button
            onClick={() => setIsSendCoinsModalOpen(false)}
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Current Balance Widget */}
          <div className="bg-gradient-to-r from-primary-50 to-indigo-50 border border-primary-100/50 rounded-2xl p-4 flex justify-between items-center">
            <div>
              <p className="text-[10px] font-bold text-primary-600 uppercase tracking-widest">Your Balance</p>
              <p className="text-xs text-slate-500 mt-0.5">Available for transfer</p>
            </div>
            <span className="text-2xl font-black text-primary-700 font-mono">¢{balance.toLocaleString()}</span>
          </div>

          {/* Recipient Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Recipient *</label>
            <select
              required
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 text-slate-800"
            >
              <option value="">Select a colleague...</option>
              {allUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.email})
                </option>
              ))}
            </select>
          </div>

          {/* Amount Input */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Amount (Coins) *</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold font-mono">¢</span>
              <input
                type="number"
                min="1"
                max={balance}
                required
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono text-slate-800"
              />
            </div>
            {amount !== "" && amount > balance && (
              <p className="text-xs text-red-500 flex items-center gap-1 mt-1 font-medium">
                <ShieldAlert className="w-3.5 h-3.5" /> Insufficient balance
              </p>
            )}
          </div>

          {/* Note Input */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Personal Message</label>
            <textarea
              placeholder="e.g. Thanks for the help on the roadmap!"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none text-slate-800"
              maxLength={200}
            />
          </div>

          {/* Transfer Preview if selected */}
          {selectedRecipient && amount !== "" && amount > 0 && amount <= balance && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-center justify-center gap-2 animate-in fade-in duration-200">
              <span className="font-bold">You</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-bold text-primary-600">¢{amount}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-bold">{selectedRecipient.full_name}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={() => setIsSendCoinsModalOpen(false)}
              className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-3 rounded-xl text-sm font-bold transition-all active:scale-95"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !recipientId || amount === "" || amount <= 0 || amount > balance}
              className="flex-1 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-bold transition-all active:scale-95 flex items-center justify-center gap-2 shadow-md shadow-primary-200"
            >
              {isSubmitting ? "Sending..." : (
                <>
                  <Send className="w-4 h-4" /> Send Coins
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
