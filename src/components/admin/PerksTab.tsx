"use client";

import React, { useState } from "react";
import { Edit, Plus } from "lucide-react";
import { type AdminPerk, DialogActions, DialogTitle, Field, iconButton, inputClass, Panel, primaryButton, type TabProps } from "@/components/admin/shared";
import { Modal } from "@/components/ui/Modal";
import { Picture } from "@/components/ui/Picture";
import { CONTENT_TYPES, contentTypeIcon, contentTypeLabel } from "@/lib/contentType";
import { failed, notify } from "@/lib/notify";
import { supabase } from "@/lib/supabase";
import type { ContentType } from "@/types";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

export function PerksTab({ data, reload }: TabProps) {
  const [editing, setEditing] = useState<AdminPerk | "new" | null>(null);
  return (
    <Panel
      title={`Perks and stickers (${data.perks.length})`}
      note="Employees unlock movies and games with coins. Stickers are free reactions."
      action={<button type="button" onClick={() => setEditing("new")} className={primaryButton}><Plus className="h-4 w-4" aria-hidden /> New perk or sticker</button>}
    >
      {data.perks.length === 0 && <p className="p-12 text-center text-sm text-muted">Nothing here yet.</p>}
      <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.perks.map((perk) => (
          <div key={perk.id} className="flex gap-3 rounded-xl border border-edge bg-canvas p-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded border border-edge bg-surface">
              <Picture src={perk.thumbnail_url} className="h-full w-full object-cover" fallback={contentTypeIcon(perk.content_type, "w-5 h-5")} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-semibold text-fg">{perk.title}</p>
              <p className="mt-1 text-xs text-muted">{contentTypeLabel(perk.content_type)}{perk.content_type !== "sticker" && ` · ${perk.price}¢`}</p>
              {perk.is_active === false && <p className="text-xs font-medium text-muted">Hidden</p>}
              {perk.content_type !== "sticker" && !perk.content_url && <p className="text-xs font-medium text-amber-600 dark:text-amber-400">No link yet</p>}
            </div>
            <button type="button" onClick={() => setEditing(perk)} aria-label={`Edit ${perk.title}`} title="Edit" className={`${iconButton} h-fit`}><Edit className="h-4 w-4" aria-hidden /></button>
          </div>
        ))}
      </div>
      {editing && <PerkDialog perk={editing === "new" ? null : editing} reload={reload} onClose={() => setEditing(null)} />}
    </Panel>
  );
}

function PerkDialog({ perk, reload, onClose }: { perk: AdminPerk | null; reload: () => Promise<void>; onClose: () => void }) {
  const [form, setForm] = useState({
    title: perk?.title ?? "", description: perk?.description ?? "", price: String(perk?.price ?? ""), content_type: perk?.content_type ?? ("movie" as ContentType),
    thumbnail_url: perk?.thumbnail_url ?? "", content_url: perk?.content_url ?? "", shortcode: perk?.shortcode ?? "",
    is_active: perk?.is_active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const isSticker = form.content_type === "sticker";
  const shortcode = slugify(form.shortcode || form.title);
  const set = (change: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...change }));

  const uploadArt = async (file: File) => {
    // They show at 40px, and animated ones get heavy quickly.
    if (file.size > 512 * 1024) { notify("Sticker art must be under 512 KB.", "error"); return; }
    setIsUploading(true);
    // A new name each time, so browsers do not keep showing the old art.
    const path = `${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase()}`;
    const { error } = await supabase.storage.from("stickers").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (!failed("upload the art", error)) {
      const fromName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      setForm((prev) => ({ ...prev, title: prev.title || fromName, thumbnail_url: supabase.storage.from("stickers").getPublicUrl(path).data.publicUrl }));
    }
    setIsUploading(false);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSticker && form.is_active && !form.thumbnail_url) { notify("Choose the art for the sticker first.", "error"); return; }
    setBusy(true);
    const fields = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      price: isSticker ? 0 : Number(form.price),
      content_type: form.content_type,
      thumbnail_url: form.thumbnail_url || null,
      shortcode: isSticker ? shortcode || null : null,
      ...(form.is_active !== (perk?.is_active ?? true) && { is_active: form.is_active }),
    };
    const { data: saved, error } = await (perk
      ? supabase.from("internal_content").update(fields).eq("id", perk.id)
      : supabase.from("internal_content").insert(fields)
    ).select("id").single();
    if (!failed("save it", error)) {
      // Links live apart from the perk so only its owners and admins can read them.
      const url = isSticker ? "" : form.content_url.trim();
      const link = url
        ? await supabase.from("perk_links").upsert({ content_id: saved!.id, url })
        : await supabase.from("perk_links").delete().eq("content_id", saved!.id);
      failed("save the link, though the rest was saved", link.error);
      onClose();
      await reload();
    }
    setBusy(false);
  };

  return (
    <Modal onClose={onClose} labelledBy="perk">
      <DialogTitle id="perk">{perk ? `Edit ${perk.title}` : "New perk or sticker"}</DialogTitle>
      <form onSubmit={save} className="space-y-4 p-5">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Type">
            <select className={inputClass} value={form.content_type} onChange={(e) => set({ content_type: e.target.value as ContentType })}>
              {CONTENT_TYPES.map((t) => <option key={t} value={t}>{contentTypeLabel(t)}</option>)}
            </select>
          </Field>
          {!isSticker && <Field label="Price in coins"><input required type="number" min="0" step="1" className={inputClass} value={form.price} onChange={(e) => set({ price: e.target.value })} /></Field>}
        </div>
        <Field label="Title"><input required pattern=".*\S.*" title="Enter a title" className={inputClass} value={form.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        {isSticker ? (
          <>
            <Field label="Art" hint="GIF, PNG or WebP, up to 512 KB. Square art looks best, and animated GIFs play.">
              <span className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-edge bg-canvas">
                  {form.thumbnail_url ? <img src={form.thumbnail_url} alt="" className="h-full w-full object-contain" /> : "✨"}
                </span>
                <input type="file" accept="image/gif,image/png,image/jpeg,image/webp,image/apng" disabled={isUploading} className="min-w-0 flex-1 text-xs" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadArt(f); }} />
              </span>
            </Field>
            <Field label="Shortcode (optional)" hint={shortcode && `People type :${shortcode}: in a post or comment.`}>
              <input className={inputClass} placeholder={slugify(form.title)} value={form.shortcode} onChange={(e) => set({ shortcode: e.target.value })} />
            </Field>
          </>
        ) : (
          <>
            <Field label="Description"><input className={inputClass} value={form.description} onChange={(e) => set({ description: e.target.value })} /></Field>
            <Field label="Picture address (optional)"><input type="url" placeholder="https://…" className={inputClass} value={form.thumbnail_url} onChange={(e) => set({ thumbnail_url: e.target.value })} /></Field>
            <Field label="Link to watch or play" hint="Only people who unlock it can see this."><input required={form.is_active} type="url" placeholder="https://…" className={inputClass} value={form.content_url} onChange={(e) => set({ content_url: e.target.value })} /></Field>
          </>
        )}
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-edge bg-canvas p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />
          <span>
            <span className="block text-sm font-semibold text-fg">Available</span>
            <span className="block text-xs text-muted">{isSticker ? "Untick to take it out of the sticker picker. Posts that use it keep it." : "Untick to take it off sale. People who own it keep it."}</span>
          </span>
        </label>
        <DialogActions onCancel={onClose} busy={busy || isUploading} submit={perk ? "Save changes" : "Add"} />
      </form>
    </Modal>
  );
}
