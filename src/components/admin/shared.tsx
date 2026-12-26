"use client";

import React from "react";
import type { Badge, Department, Perk, Profile } from "@/types";

export type AdminUser = Profile & { email?: string };
export type AdminPerk = Perk & { content_url: string };
export type AdminDepartment = Department & { head_id: string | null; is_active: boolean };
export interface Feature { key: string; label: string; is_active: boolean }

export interface AdminData {
  users: AdminUser[];
  departments: AdminDepartment[];
  perks: AdminPerk[];
  badges: Badge[];
  features: Feature[];
}

export interface TabProps {
  data: AdminData;
  /** Fetches everything again without hiding the page. */
  reload: () => Promise<void>;
}

export const inputClass = "w-full rounded-lg border border-edge bg-canvas p-2.5 text-sm font-normal text-fg focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-60";
export const primaryButton = "flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium uppercase tracking-wider text-ink-fg transition-colors hover:bg-primary-600 disabled:opacity-50";
export const secondaryButton = "flex items-center justify-center gap-2 rounded-lg bg-surface-2 px-4 py-2.5 text-sm font-medium uppercase tracking-wider text-fg-2 transition-colors hover:bg-surface-3";
export const iconButton = "rounded-lg p-1.5 text-muted transition-colors hover:bg-primary-50 hover:text-primary-600";

/** A labelled form control. `hint` goes under it. */
export function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-muted">
      <span className="mb-1 block">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-2xs font-normal leading-relaxed">{hint}</span>}
    </label>
  );
}

export function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <span className="flex items-center gap-2">
      <input type="color" className="h-9 w-12 cursor-pointer rounded border border-edge" value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="text-xs tabular-nums">{value}</span>
    </span>
  );
}

export function Panel({ title, note, action, children }: { title: React.ReactNode; note?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge-soft p-5">
        <div>
          <h2 className="text-3xl text-fg">{title}</h2>
          {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function DialogTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return <h3 id={id} className="border-b border-edge-soft p-5 pr-14 text-2xl text-fg">{children}</h3>;
}

export function DialogActions({ onCancel, busy, submit }: { onCancel: () => void; busy: boolean; submit: string }) {
  return (
    <div className="flex gap-3 border-t border-edge-soft pt-4">
      <button type="button" onClick={onCancel} className={`${secondaryButton} flex-1`}>Cancel</button>
      <button type="submit" disabled={busy} className={`${primaryButton} flex-1`}>{busy ? "Saving…" : submit}</button>
    </div>
  );
}
