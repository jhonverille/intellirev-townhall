"use client";

import React, { useState } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { Send, Coins, ArrowRight, ShieldAlert } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

import { notify } from "@/lib/notify";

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
      notify("Please select a recipient.");
      return;
    }
    const transferAmount = Number(amount);
    if (!Number.isInteger(transferAmount) || transferAmount < 1) {
      notify("Enter a whole number of coins.", "error");
      return;
    }
    if (transferAmount > balance) {
      notify("Insufficient balance.");
      return;
    }

    setIsSubmitting(true);
    if (await handleSendCoins(recipientId, transferAmount, note.trim())) {
      setRecipientId("");
      setAmount("");
      setNote("");
    }
    setIsSubmitting(false);
  };

  const selectedRecipient = allUsers.find((u) => u.id === recipientId);

  return (
    <Modal onClose={() => setIsSendCoinsModalOpen(false)} labelledBy="send-coins-title" size="md" className="overflow-hidden">
        {/* Header */}
        <div className="flex items-center px-6 py-4 pr-14 border-b border-edge-soft">
          <h3 id="send-coins-title" className="text-lg font-semibold text-fg flex items-center gap-2">
            <Coins className="w-5 h-5 text-primary-600" aria-hidden /> Send HR Coins
          </h3>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Current Balance Widget */}
          <div className="bg-primary-50 border border-primary-100/50 rounded-2xl p-4 flex justify-between items-center">
            <div>
              <p className="text-xs font-medium text-primary-600">Your Balance</p>
              <p className="text-xs text-muted mt-0.5">Available for transfer</p>
            </div>
            <span className="text-2xl font-bold text-primary-700 tabular-nums">{balance.toLocaleString()}¢</span>
          </div>

          {/* Recipient Selection */}
          <div>
            <label htmlFor="coins-to" className="block text-xs font-medium text-muted mb-1.5">Recipient *</label>
            <select
              id="coins-to"
              required
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              className="w-full bg-canvas border border-edge rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 text-fg"
            >
              <option value="">Select a colleague...</option>
              {allUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name}{u.job_title ? ` · ${u.job_title}` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Amount Input */}
          <div>
            <label htmlFor="coins-amount" className="block text-xs font-medium text-muted mb-1.5">Amount (Coins) *</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted font-semibold tabular-nums">¢</span>
              <input
                id="coins-amount"
                type="number"
                min="1"
                step="1"
                max={balance}
                required
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))}
                className="w-full bg-canvas border border-edge rounded-xl pl-8 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 tabular-nums text-fg"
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
            <label htmlFor="coins-note" className="block text-xs font-medium text-muted mb-1.5">Personal Message</label>
            <textarea
              id="coins-note"
              placeholder="e.g. Thanks for the help on the roadmap!"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-canvas border border-edge rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none text-fg"
              maxLength={200}
            />
          </div>

          {/* Transfer Preview if selected */}
          {selectedRecipient && amount !== "" && amount > 0 && amount <= balance && (
            <div className="p-3 bg-canvas rounded-xl border border-edge text-xs text-fg-2 flex items-center justify-center gap-2 animate-in fade-in duration-200">
              <span className="font-semibold">You</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
              <span className="font-semibold text-primary-600">{amount}¢</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
              <span className="font-semibold">{selectedRecipient.full_name}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={() => setIsSendCoinsModalOpen(false)}
              className="flex-1 bg-surface-2 hover:bg-surface-3 text-fg-2 py-3 rounded-xl text-sm font-semibold transition-all active:scale-95"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !recipientId || amount === "" || amount <= 0 || amount > balance}
              className="flex-1 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-semibold transition-all active:scale-95 flex items-center justify-center gap-2 shadow-md shadow-primary-200"
            >
              {isSubmitting ? "Sending..." : (
                <>
                  <Send className="w-4 h-4" /> Send Coins
                </>
              )}
            </button>
          </div>
        </form>
    </Modal>
  );
}
