"use client";

import React, { useState } from "react";
import { Crown, Edit, Plus, RotateCcw, Trash2 } from "lucide-react";
import { type AdminDepartment, ColorInput, DialogActions, DialogTitle, Field, iconButton, inputClass, Panel, primaryButton, secondaryButton, type TabProps } from "@/components/admin/shared";
import { Modal } from "@/components/ui/Modal";
import { failed, notify } from "@/lib/notify";
import { supabase } from "@/lib/supabase";

export function DepartmentsTab({ data, reload }: TabProps) {
  const [editing, setEditing] = useState<AdminDepartment | "new" | null>(null);
  const active = data.departments.filter((d) => d.is_active);
  const inactive = data.departments.filter((d) => !d.is_active);

  const setActive = async (d: AdminDepartment, is_active: boolean) => {
    if (!is_active && !confirm(`Deactivate ${d.name}? Its members will be left without a department.`)) return;
    const { error } = await supabase.from("departments").update({ is_active }).eq("id", d.id).select("id").single();
    if (failed(is_active ? "reactivate the department" : "deactivate the department", error)) return;
    notify(is_active ? `${d.name} is active again. Its former members can ask to join.` : `${d.name} is deactivated.`);
    await reload();
  };

  return (
    <div className="space-y-6">
      <Panel title={`Departments (${active.length})`} action={<button type="button" onClick={() => setEditing("new")} className={primaryButton}><Plus className="h-4 w-4" aria-hidden /> New department</button>}>
        {active.length === 0 && <p className="p-12 text-center text-sm text-muted">No departments yet.</p>}
        <div className="divide-y divide-edge-soft">
          {active.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-5">
              <span className="h-10 w-1.5 shrink-0" style={{ backgroundColor: d.color || "#a24132" }} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-fg">{d.name}</p>
                <p className="line-clamp-1 text-xs text-muted">{d.description}</p>
              </div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted"><Crown className="h-3 w-3 text-amber-600 dark:text-amber-400" aria-hidden /> {d.head?.full_name || "No head"}</p>
              <div className="flex gap-1">
                <button type="button" onClick={() => setEditing(d)} aria-label={`Edit ${d.name}`} title="Edit" className={iconButton}><Edit className="h-4 w-4" aria-hidden /></button>
                <button type="button" onClick={() => setActive(d, false)} aria-label={`Deactivate ${d.name}`} title="Deactivate" className={iconButton}><Trash2 className="h-4 w-4" aria-hidden /></button>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {inactive.length > 0 && (
        <Panel title={`Deactivated (${inactive.length})`} note="Employees cannot see or join these.">
          <div className="divide-y divide-edge-soft">
            {inactive.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-4 p-4">
                <p className="text-sm font-medium text-muted">{d.name}</p>
                <button type="button" onClick={() => setActive(d, true)} className={`${secondaryButton} !px-3 !py-1.5 !text-xs`}><RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reactivate</button>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {editing && <DepartmentDialog department={editing === "new" ? null : editing} data={data} reload={reload} onClose={() => setEditing(null)} />}
    </div>
  );
}

function DepartmentDialog({ department, data, reload, onClose }: TabProps & { department: AdminDepartment | null; onClose: () => void }) {
  const [form, setForm] = useState({ name: department?.name ?? "", description: department?.description ?? "", color: department?.color || "#a24132" });
  const [headId, setHeadId] = useState(department?.head_id ?? "");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const fields = { ...form, name: form.name.trim() };
    const { data: saved, error } = await (department
      ? supabase.from("departments").update(fields).eq("id", department.id)
      : supabase.from("departments").insert(fields)
    ).select("id").single();
    if (!failed("save the department", error)) {
      const canLead = data.users.some((u) => u.id === headId && u.is_active);
      if (canLead || headId !== (department?.head_id ?? "")) {
        const head = await supabase.rpc("admin_set_department_head", { p_department_id: saved!.id, p_user_id: headId || null });
        failed("change the head, though the rest was saved", head.error);
      }
      onClose();
      await reload();
    }
    setBusy(false);
  };

  return (
    <Modal onClose={onClose} labelledBy="department">
      <DialogTitle id="department">{department ? "Edit department" : "New department"}</DialogTitle>
      <form onSubmit={save} className="space-y-4 p-5">
        <Field label="Name"><input required pattern=".*\S.*" title="Enter a name" className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Description"><input className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <Field label="Head" hint="The head approves requests to join. Choosing someone moves them into this department.">
          <select className={inputClass} value={headId} onChange={(e) => setHeadId(e.target.value)}>
            <option value="">No head</option>
            {data.users.filter((u) => u.is_active || u.id === headId).map((u) => <option key={u.id} value={u.id}>{u.full_name}{u.job_title && ` (${u.job_title})`}</option>)}
          </select>
        </Field>
        <Field label="Color"><ColorInput value={form.color} onChange={(color) => setForm({ ...form, color })} /></Field>
        <DialogActions onCancel={onClose} busy={busy} submit={department ? "Save changes" : "Create department"} />
      </form>
    </Modal>
  );
}
