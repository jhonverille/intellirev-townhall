"use client";

import React, { useState } from "react";
import { Edit, Plus } from "lucide-react";
import { ColorInput, DialogActions, DialogTitle, Field, iconButton, inputClass, Panel, primaryButton, type TabProps } from "@/components/admin/shared";
import { Modal } from "@/components/ui/Modal";
import { failed } from "@/lib/notify";
import { supabase } from "@/lib/supabase";
import type { Badge } from "@/types";

const TIERS: Badge["tier"][] = ["standard", "silver", "gold", "platinum"];

export function BadgesTab({ data, reload }: TabProps) {
  const [editing, setEditing] = useState<Badge | "new" | null>(null);
  return (
    <Panel
      title={`Badges (${data.badges.length})`}
      note="Award them from the Employees tab. They can’t be bought."
      action={<button type="button" onClick={() => setEditing("new")} className={primaryButton}><Plus className="h-4 w-4" aria-hidden /> New badge</button>}
    >
      {data.badges.length === 0 && <p className="p-12 text-center text-sm text-muted">No badges yet.</p>}
      <div className="divide-y divide-edge-soft">
        {data.badges.map((badge) => (
          <div key={badge.id} className="flex items-center gap-4 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-xl" style={{ backgroundColor: `${badge.color}1A`, borderColor: `${badge.color}33` }} aria-hidden>{badge.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-fg">{badge.name} <span className="text-xs font-normal capitalize text-muted">· {badge.tier}{!badge.is_active && " · not in use"}</span></p>
              <p className="line-clamp-1 text-xs text-muted">{badge.description || "No description"}</p>
            </div>
            <button type="button" onClick={() => setEditing(badge)} aria-label={`Edit ${badge.name}`} title="Edit" className={iconButton}><Edit className="h-4 w-4" aria-hidden /></button>
          </div>
        ))}
      </div>
      {editing && <BadgeDialog badge={editing === "new" ? null : editing} reload={reload} onClose={() => setEditing(null)} />}
    </Panel>
  );
}

function BadgeDialog({ badge, reload, onClose }: { badge: Badge | null; reload: () => Promise<void>; onClose: () => void }) {
  const [form, setForm] = useState({
    name: badge?.name ?? "", description: badge?.description ?? "", icon: badge?.icon ?? "🏆", color: badge?.color ?? "#f59e0b", tier: badge?.tier ?? "standard", is_active: badge?.is_active ?? true,
  });
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await (badge ? supabase.from("badges").update(form).eq("id", badge.id) : supabase.from("badges").insert(form)).select("id").single();
    if (!failed("save the badge", error)) {
      onClose();
      await reload();
    }
    setBusy(false);
  };

  return (
    <Modal onClose={onClose} labelledBy="badge">
      <DialogTitle id="badge">{badge ? "Edit badge" : "New badge"}</DialogTitle>
      <form onSubmit={save} className="space-y-4 p-5">
        <Field label="Name"><input required placeholder="e.g. Employee of the Month" className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Description"><input placeholder="What is it for?" className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Icon (emoji)"><input required maxLength={8} className={inputClass} value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} /></Field>
          <Field label="Tier">
            <select className={`${inputClass} capitalize`} value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value as Badge["tier"] })}>
              {TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Color"><ColorInput value={form.color} onChange={(color) => setForm({ ...form, color })} /></Field>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-fg-2">
          <input type="checkbox" className="h-4 w-4" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Can be awarded
        </label>
        <DialogActions onCancel={onClose} busy={busy} submit={badge ? "Save changes" : "Add badge"} />
      </form>
    </Modal>
  );
}
