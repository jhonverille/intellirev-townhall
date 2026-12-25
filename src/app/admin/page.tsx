"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Award, Building2, Film, LayoutList, RefreshCcw, Users } from "lucide-react";
import { BadgesTab } from "@/components/admin/BadgesTab";
import { DepartmentsTab } from "@/components/admin/DepartmentsTab";
import { FeaturesTab } from "@/components/admin/FeaturesTab";
import { PerksTab } from "@/components/admin/PerksTab";
import type { AdminData } from "@/components/admin/shared";
import { UsersTab } from "@/components/admin/UsersTab";
import { cn } from "@/lib/cn";
import { failed } from "@/lib/notify";
import { supabase } from "@/lib/supabase";

const TABS = [
  { label: "Employees", icon: Users, Tab: UsersTab },
  { label: "Departments", icon: Building2, Tab: DepartmentsTab },
  { label: "Perks", icon: Film, Tab: PerksTab },
  { label: "Badges", icon: Award, Tab: BadgesTab },
  { label: "Menu", icon: LayoutList, Tab: FeaturesTab },
];

/** What this page lets an admin do is enforced by the database, not by the check here. */
export default function AdminDashboard() {
  const router = useRouter();
  const [current, setCurrent] = useState(0);
  const [data, setData] = useState<AdminData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const reload = useCallback(async () => {
    const [users, departments, perks, badges, features, emails] = await Promise.all([
      supabase.from("profiles").select("*").order("full_name"),
      supabase.from("departments").select("*, head:profiles!departments_head_id_fkey(id, full_name, job_title)").order("name"),
      supabase.from("internal_content").select("*, link:perk_links(url)").order("created_at", { ascending: false }),
      supabase.from("badges").select("*").order("created_at", { ascending: false }),
      supabase.from("platform_features").select("*").order("label"),
      supabase.rpc("admin_list_emails"),
    ]);
    const error = [users, departments, perks, badges, features].find((r) => r.error)?.error;
    setLoadFailed(!!error);
    if (failed("load the admin panel", error)) return;
    // The panel is still useful without them.
    if (emails.error) console.error("load the email addresses:", emails.error.message);
    const emailOf = new Map(((emails.data ?? []) as { id: string; email: string }[]).map((e) => [e.id, e.email]));
    setData({
      users: users.data!.map((u) => ({ ...u, email: emailOf.get(u.id) })),
      departments: departments.data!,
      perks: perks.data!.map(({ link, ...perk }) => ({ ...perk, content_url: link?.url ?? "" })),
      badges: badges.data!,
      features: features.data!,
    });
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push("/login"); return; }
      const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", session.user.id).maybeSingle();
      if (error) { failed("load the admin panel", error); setLoadFailed(true); }
      else if (profile?.role === "admin") await reload();
      else router.push("/");
    })();
  }, [router, reload]);

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas" role="status">
        {loadFailed
          ? <><p className="text-sm text-muted">The admin panel didn’t load.</p><button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-ink px-4 py-2 text-sm font-medium uppercase tracking-wider text-ink-fg">Try again</button></>
          : <RefreshCcw className="h-8 w-8 animate-spin text-primary-600" aria-label="Loading" />}
      </div>
    );
  }

  const { Tab } = TABS[current];
  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-50 border-b border-edge bg-canvas">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl text-fg">Admin Panel</h1>
          <button type="button" onClick={() => router.push("/")} className="flex items-center gap-1.5 text-sm font-medium text-muted hover:text-primary-600"><ArrowLeft className="h-4 w-4" aria-hidden /> Back to Townhall</button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-4 lg:gap-8 lg:px-8 lg:py-8">
        <nav aria-label="Admin sections" className="flex gap-2 overflow-x-auto lg:flex-col">
          {TABS.map(({ label, icon: Icon }, i) => (
            <button
              key={label}
              type="button"
              onClick={() => setCurrent(i)}
              aria-current={i === current ? "page" : undefined}
              className={cn("flex shrink-0 items-center gap-3 rounded border px-4 py-3 text-sm uppercase tracking-wide transition-colors", i === current ? "border-ink bg-ink text-ink-fg" : "border-edge text-fg-2 hover:border-edge-strong hover:text-fg")}
            >
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 lg:col-span-3"><Tab data={data} reload={reload} /></div>
      </main>
    </div>
  );
}
