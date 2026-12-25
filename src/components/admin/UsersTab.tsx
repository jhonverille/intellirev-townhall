"use client";

import React, { useState } from "react";
import { ArrowRightLeft, Award, CheckCircle2, Clock, Coins, Edit, Search, XCircle } from "lucide-react";
import { type AdminUser, DialogActions, DialogTitle, Field, iconButton, inputClass, Panel, primaryButton, type TabProps } from "@/components/admin/shared";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { failed, notify } from "@/lib/notify";
import { supabase } from "@/lib/supabase";
import type { Badge, Profile, UserBadge } from "@/types";

type Dialog = "edit" | "coins" | "department" | "badges";
interface DialogProps extends TabProps { person: AdminUser; onClose: () => void }

const isWaiting = (u: Profile) => !u.is_active && !u.approved_at;

export function UsersTab({ data, reload }: TabProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<{ dialog: Dialog; id: string } | null>(null);
  const [approving, setApproving] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const shown = data.users
    .filter((u) => !q || [u.full_name, u.email, u.job_title, u.department, u.role].some((v) => v?.toLowerCase().includes(q)))
    .sort((a, b) => Number(isWaiting(b)) - Number(isWaiting(a)));
  const waiting = data.users.filter(isWaiting).length;
  const person = open && data.users.find((u) => u.id === open.id);
  const dialog = person && { data, reload, person, onClose: () => setOpen(null) };

  const approve = async (u: Profile) => {
    setApproving(u.id);
    const { error } = await supabase.from("profiles").update({ is_active: true }).eq("id", u.id).select("id").single();
    if (!failed(`approve ${u.full_name}`, error)) {
      notify(`${u.full_name} can now use Townhall.`);
      await reload();
    }
    setApproving(null);
  };

  return (
    <Panel
      title="Employees"
      note={waiting > 0 ? `${waiting} ${waiting === 1 ? "person is" : "people are"} waiting for approval.` : undefined}
      action={
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" aria-label="Search employees" placeholder="Search employees…" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputClass} pl-9`} />
        </div>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left md:min-w-[640px]">
          <thead>
            <tr className="border-b border-edge bg-canvas text-xs font-medium text-muted">
              <th className="p-4">Name</th><th className="hidden p-4 md:table-cell">Department</th><th className="hidden p-4 md:table-cell">Coins</th><th className="p-4">Status</th><th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge-soft">
            {shown.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-xs font-medium text-muted">{q ? `No employees match “${query}”` : "No employees found."}</td></tr>}
            {shown.map((u) => (
              <tr key={u.id} className="transition-colors hover:bg-surface-2/50">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <Avatar src={u.avatar_url} name={u.full_name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-fg">
                        {u.full_name}
                        {u.role === "admin" && <span className="ml-2 rounded bg-purple-100 px-1.5 py-0.5 text-xs font-medium text-purple-700 dark:bg-purple-500/15 dark:text-purple-400">Admin</span>}
                      </p>
                      <p className="text-xs text-muted">{u.job_title || "No job title"}</p>
                      {u.email && <p className="break-all text-xs text-muted">{u.email}</p>}
                    </div>
                  </div>
                </td>
                <td className="hidden p-4 text-sm text-fg-2 md:table-cell">{u.department || <span className="text-xs text-muted">None</span>}</td>
                <td className="hidden p-4 text-sm font-semibold tabular-nums text-fg-2 md:table-cell">{Number(u.balance).toLocaleString()}¢</td>
                <td className="p-4 text-xs font-semibold">
                  {u.is_active ? (
                    <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3 w-3" aria-hidden /> Active</span>
                  ) : isWaiting(u) ? (
                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400"><Clock className="h-3 w-3" aria-hidden /> Waiting for approval</span>
                  ) : (
                    <span className="flex items-center gap-1 text-red-600 dark:text-red-400"><XCircle className="h-3 w-3" aria-hidden /> Switched off</span>
                  )}
                </td>
                <td className="p-4">
                  <div className="flex min-w-16 flex-wrap items-center justify-end gap-1">
                    {isWaiting(u) && <button type="button" onClick={() => approve(u)} disabled={approving === u.id} className={`${primaryButton} mr-1 !px-3 !py-1.5 !text-xs`}>Approve</button>}
                    {([["edit", "Edit", Edit], ["coins", "Add or remove coins for", Coins], ["department", "Change department of", ArrowRightLeft], ["badges", "Manage badges of", Award]] as const).map(([key, label, Icon]) => (
                      <button key={key} type="button" onClick={() => setOpen({ dialog: key, id: u.id })} aria-label={`${label} ${u.full_name}`} title={`${label} ${u.full_name}`} className={iconButton}><Icon className="h-4 w-4" aria-hidden /></button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dialog && open.dialog === "edit" && <EditDialog {...dialog} />}
      {dialog && open.dialog === "coins" && <CoinsDialog {...dialog} />}
      {dialog && open.dialog === "department" && <DepartmentDialog {...dialog} />}
      {dialog && open.dialog === "badges" && <BadgesDialog {...dialog} />}
    </Panel>
  );
}

function EditDialog({ person, reload, onClose }: DialogProps) {
  const [form, setForm] = useState({ full_name: person.full_name ?? "", job_title: person.job_title ?? "", role: person.role, is_active: person.is_active });
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("profiles")
      .update({ ...form, full_name: form.full_name.trim(), job_title: form.job_title.trim() || null })
      .eq("id", person.id).select("id").single();
    if (!failed("save the changes", error)) {
      notify("Saved.");
      onClose();
      await reload();
    }
    setBusy(false);
  };

  return (
    <Modal onClose={onClose} labelledBy="edit-user">
      <DialogTitle id="edit-user">Edit employee</DialogTitle>
      <form onSubmit={save} className="space-y-4 p-5">
        <Field label="Full name"><input required pattern=".*\S.*" title="Enter a name" maxLength={100} className={inputClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
        <Field label="Job title"><input maxLength={100} className={inputClass} value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} /></Field>
        <Field label="Role" hint="Admins can open this panel and change everything in it.">
          <select className={inputClass} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Profile["role"] })}>
            <option value="employee">Employee</option>
            <option value="admin">Admin</option>
          </select>
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-edge bg-canvas p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
          <span>
            <span className="block text-sm font-semibold text-fg">Can use Townhall</span>
            <span className="block text-xs text-muted">Untick to lock the account. Posts and coin history are kept.</span>
          </span>
        </label>
        <DialogActions onCancel={onClose} busy={busy} submit="Save changes" />
      </form>
    </Modal>
  );
}

function CoinsDialog({ person, reload, onClose }: DialogProps) {
  const [action, setAction] = useState<"add" | "remove">("add");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_adjust_coins", { p_user_id: person.id, p_amount: action === "add" ? Number(amount) : -Number(amount), p_reason: reason });
    if (!failed("change the balance", error)) {
      notify(`${person.full_name} now has ${Number(data).toLocaleString()} coins.`);
      onClose();
      await reload();
    }
    setBusy(false);
  };

  return (
    <Modal onClose={onClose} labelledBy="coins" size="sm">
      <DialogTitle id="coins">Add or remove coins</DialogTitle>
      <form onSubmit={save} className="space-y-4 p-5">
        <p className="text-sm text-fg-2"><strong>{person.full_name}</strong> has {Number(person.balance).toLocaleString()} coins. They will see this change and its reason in their wallet.</p>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Change">
            <select className={inputClass} value={action} onChange={(e) => setAction(e.target.value as "add" | "remove")}>
              <option value="add">Add</option>
              <option value="remove">Remove</option>
            </select>
          </Field>
          <Field label="Coins"><input required type="number" min="1" step="1" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        </div>
        <Field label="Reason"><input required maxLength={200} placeholder="e.g. Ran the safety training" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <DialogActions onCancel={onClose} busy={busy} submit={action === "add" ? "Add coins" : "Remove coins"} />
      </form>
    </Modal>
  );
}

function DepartmentDialog({ person, data, reload, onClose }: DialogProps) {
  const active = data.departments.filter((d) => d.is_active);
  const [departmentId, setDepartmentId] = useState(active.find((d) => d.name === person.department)?.id ?? "");
  const isRemoval = departmentId === "none";
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await (isRemoval
      ? supabase.from("department_members").delete().eq("user_id", person.id).eq("status", "accepted")
      : supabase.rpc("admin_transfer_member", { p_user_id: person.id, p_department_id: departmentId }));
    if (!failed("change the department", error)) {
      notify(`${person.full_name} is now in ${isRemoval ? "no department" : active.find((d) => d.id === departmentId)?.name}.`);
      onClose();
      await reload();
    }
    setBusy(false);
  };

  return (
    <Modal onClose={onClose} labelledBy="transfer" size="sm">
      <DialogTitle id="transfer">Change department</DialogTitle>
      <form onSubmit={save} className="space-y-4 p-5">
        <p className="text-sm text-fg-2"><strong>{person.full_name}</strong> is {person.department ? <>in <strong>{person.department}</strong></> : "not in a department"}.</p>
        <Field label="Move to">
          <select required className={inputClass} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
            <option value="">Choose a department</option>
            {person.department && <option value="none">No department</option>}
            {active.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <DialogActions onCancel={onClose} busy={busy} submit={isRemoval ? "Remove" : "Move"} />
      </form>
    </Modal>
  );
}

function BadgesDialog({ person, data, onClose }: DialogProps) {
  const [held, setHeld] = useState<UserBadge[] | null>(null); // null while loading
  const [badgeId, setBadgeId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data: rows, error } = await supabase.from("user_badges").select("*, badge:badges(*)").eq("user_id", person.id).is("revoked_at", null).order("granted_at", { ascending: false });
    if (!failed("load the badges", error)) setHeld(rows as UserBadge[]);
  };
  // Runs once: the dialog is mounted again for each person.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => { load(); }, []);

  const award = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc("grant_badge", { p_badge_id: badgeId, p_user_id: person.id, p_reason: reason.trim() || null });
    if (!failed("award the badge", error)) {
      setBadgeId("");
      setReason("");
      await load();
    }
    setBusy(false);
  };

  const revoke = async (grant: UserBadge) => {
    if (!confirm(`Take back ${grant.badge?.name} from ${person.full_name}?`)) return;
    const { error } = await supabase.rpc("revoke_badge", { p_user_badge_id: grant.id });
    if (!failed("take back the badge", error)) await load();
  };

  const available: Badge[] = held ? data.badges.filter((b) => b.is_active && !held.some((g) => g.badge_id === b.id)) : [];

  return (
    <Modal onClose={onClose} labelledBy="badges" size="sm">
      <DialogTitle id="badges">Badges of {person.full_name}</DialogTitle>
      <div className="space-y-4 p-5">
        {held?.length === 0 && <p className="text-sm text-muted">No badges yet.</p>}
        {held?.map((g) => (
          <div key={g.id} className="flex items-center gap-2 rounded-lg border border-edge bg-canvas p-2">
            <span aria-hidden>{g.badge?.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-fg">{g.badge?.name}</p>
              {g.reason && <p className="truncate text-2xs text-muted">{g.reason}</p>}
            </div>
            <button type="button" onClick={() => revoke(g)} aria-label={`Take back ${g.badge?.name}`} title="Take back" className={iconButton}><XCircle className="h-4 w-4" aria-hidden /></button>
          </div>
        ))}
        <form onSubmit={award} className="space-y-4 border-t border-edge-soft pt-4">
          <Field label="Award a badge">
            <select required className={inputClass} value={badgeId} onChange={(e) => setBadgeId(e.target.value)}>
              <option value="">Choose a badge</option>
              {available.map((b) => <option key={b.id} value={b.id}>{b.icon} {b.name}</option>)}
            </select>
          </Field>
          <Field label="Reason (optional, shown on their profile)"><input placeholder="What did they do?" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <button type="submit" disabled={busy || !badgeId} className={`${primaryButton} w-full`}><Award className="h-4 w-4" aria-hidden /> Award</button>
        </form>
      </div>
    </Modal>
  );
}
