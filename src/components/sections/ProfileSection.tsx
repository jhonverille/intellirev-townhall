"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  Building2,
  Camera,
  Check,
  Coins,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  Settings,
  Sparkles,
  ThumbsUp,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { supabase } from "@/lib/supabase";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { contentTypeIcon, contentTypeLabel, CONTENT_TYPES } from "@/lib/contentType";
import { BadgeChip } from "@/components/UserName";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/Skeleton";

type Tab = "about" | "collection" | "connections" | "activity" | "account";

const TABS: { key: Tab; label: string; icon: typeof Users }[] = [
  { key: "about", label: "About", icon: Sparkles },
  { key: "collection", label: "Collection", icon: Package },
  { key: "connections", label: "Connections", icon: Users },
  { key: "activity", label: "Activity", icon: Activity },
  { key: "account", label: "Account", icon: Settings },
];

interface RecentPost {
  id: string;
  content: string | null;
  created_at: string;
  likes_count: number;
  comments_count: number;
  shared_post_id: string | null;
}

const fieldClass =
  "w-full rounded-xl border border-edge bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-faint transition-all focus:border-primary-300 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary-500/15";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-muted">{label}</p>
      {children}
    </div>
  );
}

function Chips({ value, empty, tone = "primary" }: { value?: string; empty: string; tone?: "primary" | "emerald" }) {
  const items = (value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (items.length === 0) return <p className="text-sm text-faint">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item, i) => (
        <span
          key={i}
          className={cn(
            "rounded-lg px-2.5 py-1 text-xs font-medium",
            tone === "primary"
              ? "bg-primary-50 text-primary-700"
              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
          )}
        >
          {item}
        </span>
      ))}
    </div>
  );
}

export function ProfileSection() {
  const {
    profile,
    user,
    balance,
    isEditingProfile,
    setIsEditingProfile,
    profileForm,
    setProfileForm,
    handleUpdateProfile,
    handleAvatarUpload,
    fetchProfile,
    myConnections,
    setSelectedProfile,
    myInventory,
    exchangeItems,
    myBadges,
    handleSetFeaturedBadge,
    allTransactions,
    handleLogout,
    setActiveTab,
  } = useDashboard();

  const [tab, setTab] = useState<Tab>("about");
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Post stats are fetched here rather than derived from the feed, which only
  // holds the pages loaded so far.
  const [postCount, setPostCount] = useState<number | null>(null);
  const [recentPosts, setRecentPosts] = useState<RecentPost[] | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const [{ count }, { data }] = await Promise.all([
        supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", user.id),
        supabase
          .from("posts")
          .select("id, content, created_at, likes_count, comments_count, shared_post_id")
          .eq("author_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      if (cancelled) return;
      setPostCount(count ?? 0);
      setRecentPosts((data as RecentPost[]) ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Profile completeness: the fields colleagues actually look for.
  const completeness = useMemo(() => {
    const checks: { key: string; label: string; done: boolean }[] = [
      { key: "avatar", label: "Add a photo", done: !!profile?.avatar_url },
      { key: "title", label: "Add your job title", done: !!profile?.job_title },
      { key: "location", label: "Add your location", done: !!profile?.location },
      { key: "bio", label: "Write a short bio", done: !!profile?.bio },
      { key: "skills", label: "List your skills", done: !!profile?.skills },
      { key: "interests", label: "Share your interests", done: !!profile?.interests },
    ];
    const done = checks.filter((c) => c.done).length;
    return { percent: Math.round((done / checks.length) * 100), missing: checks.filter((c) => !c.done) };
  }, [profile]);

  const groupedInventory = useMemo(() => {
    const groups = new Map<string, any[]>();
    for (const item of myInventory) {
      const type = item.content?.content_type ?? "other";
      if (!groups.has(type)) groups.set(type, []);
      groups.get(type)!.push(item);
    }
    const order = [...CONTENT_TYPES, "other"];
    return Array.from(groups.entries()).sort((a, b) => order.indexOf(a[0] as any) - order.indexOf(b[0] as any));
  }, [myInventory]);

  const listedContentIds = useMemo(
    () => new Set(exchangeItems.filter((i: any) => i.seller_id === user?.id).map((i: any) => i.content_id)),
    [exchangeItems, user?.id]
  );

  const save = async () => {
    setIsSaving(true);
    try {
      await handleUpdateProfile();
    } finally {
      setIsSaving(false);
    }
  };
  const cancelEdit = () => {
    setIsEditingProfile(false);
    if (user?.id) fetchProfile(user.id); // restores the form from the saved profile
  };

  const stats = [
    { label: "Coins", value: `¢${balance.toLocaleString()}`, icon: Coins, tint: "bg-primary-50 text-primary-600", onClick: () => setActiveTab("wallet") },
    { label: "Connections", value: myConnections.length, icon: Users, tint: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400", onClick: () => setTab("connections") },
    { label: "Posts", value: postCount, icon: MessageCircle, tint: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400", onClick: () => setTab("activity") },
    { label: "Badges", value: myBadges.length, icon: Trophy, tint: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400", onClick: () => setTab("about") },
  ];

  const tabCounts: Partial<Record<Tab, number>> = { collection: myInventory.length, connections: myConnections.length };

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* ---------- Header card ---------- */}
      <section className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-sm">
        <div className="relative h-36 bg-brand-gradient sm:h-40">
          <div className="absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/10" aria-hidden />
          <div className="absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-white/5" aria-hidden />
        </div>
        <div className="px-6 pb-6">
          <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="group relative w-fit">
                <div className="rounded-2xl bg-surface p-1 shadow-lg">
                  <Avatar src={profile?.avatar_url} name={profile?.full_name} size="2xl" className="rounded-xl ring-0" />
                </div>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  aria-label="Change photo"
                  title="Change photo"
                  className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border border-edge bg-surface text-fg-2 shadow-md transition-all hover:scale-105 hover:text-fg"
                >
                  {isUploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Camera className="h-4 w-4" aria-hidden />}
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setIsUploadingAvatar(true);
                    await handleAvatarUpload(file);
                    setIsUploadingAvatar(false);
                    e.target.value = "";
                  }}
                />
              </div>
              <div className="pb-1">
                <h2 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight text-fg">
                  {profile?.full_name}
                  {profile?.featured_badge && <BadgeChip badge={profile.featured_badge} size="sm" iconOnly />}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                  {profile?.job_title && (
                    <span className="flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5" aria-hidden />{profile.job_title}</span>
                  )}
                  {profile?.department && (
                    <span className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" aria-hidden />{profile.department}</span>
                  )}
                  {profile?.location && (
                    <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" aria-hidden />{profile.location}</span>
                  )}
                  {!profile?.job_title && !profile?.department && !profile?.location && (
                    <span className="capitalize">{profile?.role}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-2 sm:pb-1">
              {isEditingProfile ? (
                <>
                  <button type="button" onClick={cancelEdit} disabled={isSaving} className="rounded-xl border border-edge bg-surface px-4 py-2 text-sm font-medium text-fg-2 transition-colors hover:bg-surface-2 disabled:opacity-50">
                    Cancel
                  </button>
                  <button type="button" onClick={save} disabled={isSaving} className="flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 disabled:opacity-60">
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
                    Save
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => { setIsEditingProfile(true); setTab("about"); }}
                  className="flex items-center gap-1.5 rounded-xl border border-edge bg-surface px-4 py-2 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
                >
                  <Pencil className="h-4 w-4" aria-hidden /> Edit profile
                </button>
              )}
            </div>
          </div>

          {/* Badge shelf */}
          {myBadges.length > 0 && (
            <div className="mt-5 border-t border-edge-soft pt-4">
              <div className="flex flex-wrap gap-1.5">
                {myBadges.map((ub) =>
                  ub.badge ? (
                    <BadgeChip
                      key={ub.id}
                      badge={ub.badge}
                      size="md"
                      reason={ub.reason}
                      isFeatured={profile?.featured_badge_id === ub.badge_id}
                      onClick={() => handleSetFeaturedBadge(profile?.featured_badge_id === ub.badge_id ? null : ub.badge_id)}
                    />
                  ) : null
                )}
              </div>
              <p className="mt-2 text-xs text-muted">
                {profile?.featured_badge_id ? "Tap the highlighted badge to stop showing it beside your name." : "Tap a badge to show it beside your name everywhere."}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ---------- Stats ---------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, tint, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="flex items-center gap-3 rounded-2xl border border-edge bg-surface p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tint)}>
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-muted">{label}</span>
              {value === null ? (
                <Skeleton className="mt-1 h-5 w-10" />
              ) : (
                <span className="block text-lg font-semibold tabular-nums text-fg">{value}</span>
              )}
            </span>
          </button>
        ))}
      </div>

      {/* ---------- Completeness nudge ---------- */}
      {completeness.percent < 100 && !isEditingProfile && (
        <section className="rounded-2xl border border-primary-100 bg-primary-50/60 p-4 dark:border-primary-200/40">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-fg">Your profile is {completeness.percent}% complete</p>
            <button type="button" onClick={() => { setIsEditingProfile(true); setTab("about"); }} className="text-sm font-semibold text-primary-700 hover:underline">
              Complete it
            </button>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary-100/80" role="progressbar" aria-valuenow={completeness.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-primary-600 transition-all duration-500 ease-out" style={{ width: `${completeness.percent}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {completeness.missing.map((m) => (
              <span key={m.key} className="rounded-lg bg-surface px-2.5 py-1 text-xs text-fg-2 shadow-sm">{m.label}</span>
            ))}
          </div>
        </section>
      )}

      {/* ---------- Tabs ---------- */}
      <section className="rounded-2xl border border-edge bg-surface shadow-sm">
        <div role="tablist" aria-label="Profile sections" className="scrollbar-thin flex gap-1 overflow-x-auto border-b border-edge-soft px-3">
          {TABS.map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            const count = tabCounts[key];
            return (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={cn(
                  "relative flex shrink-0 items-center gap-2 px-3 py-3 text-sm font-medium transition-colors",
                  active ? "text-primary-700" : "text-muted hover:text-fg"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
                {count !== undefined && count > 0 && (
                  <span className={cn("rounded-full px-1.5 py-0.5 text-xs tabular-nums", active ? "bg-primary-100 text-primary-700" : "bg-surface-2 text-muted")}>{count}</span>
                )}
                {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-primary-600" aria-hidden />}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {/* ----- About ----- */}
          {tab === "about" && (
            <div className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Full name">
                  {isEditingProfile ? (
                    <input className={fieldClass} value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} />
                  ) : (
                    <p className="text-sm font-medium text-fg">{profile?.full_name}</p>
                  )}
                </Field>
                <Field label="Job title">
                  {isEditingProfile ? (
                    <input className={fieldClass} placeholder="e.g. Senior Software Engineer" value={profileForm.job_title} onChange={(e) => setProfileForm({ ...profileForm, job_title: e.target.value })} />
                  ) : (
                    <p className="text-sm font-medium text-fg">{profile?.job_title || <span className="font-normal text-faint">Not set</span>}</p>
                  )}
                </Field>
                <Field label="Department">
                  <p className="text-sm font-medium text-fg">{profile?.department || <span className="font-normal text-faint">Not in a department yet</span>}</p>
                  {isEditingProfile && (
                    <button type="button" onClick={() => setActiveTab("departments")} className="mt-1 text-xs font-medium text-primary-600 hover:underline">
                      Managed in Departments →
                    </button>
                  )}
                </Field>
                <Field label="Location">
                  {isEditingProfile ? (
                    <input className={fieldClass} placeholder="e.g. Manila, PH" value={profileForm.location} onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })} />
                  ) : (
                    <p className="text-sm font-medium text-fg">{profile?.location || <span className="font-normal text-faint">Not set</span>}</p>
                  )}
                </Field>
                <Field label="Skills">
                  {isEditingProfile ? (
                    <>
                      <input className={fieldClass} placeholder="JavaScript, React, Figma" value={profileForm.skills} onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} />
                      <p className="mt-1 text-xs text-muted">Separate with commas.</p>
                    </>
                  ) : (
                    <Chips value={profile?.skills} empty="No skills listed yet." />
                  )}
                </Field>
                <Field label="Interests">
                  {isEditingProfile ? (
                    <>
                      <input className={fieldClass} placeholder="Cooking, Hiking, Chess" value={profileForm.interests} onChange={(e) => setProfileForm({ ...profileForm, interests: e.target.value })} />
                      <p className="mt-1 text-xs text-muted">Separate with commas.</p>
                    </>
                  ) : (
                    <Chips value={profile?.interests} empty="No interests listed yet." tone="emerald" />
                  )}
                </Field>
              </div>
              <Field label="About">
                {isEditingProfile ? (
                  <textarea rows={4} className={cn(fieldClass, "resize-none")} placeholder="A few lines about what you do and what you care about." value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} />
                ) : (
                  <p className="text-sm leading-relaxed text-fg-2">{profile?.bio || <span className="text-faint">Add a bio to let colleagues get to know you.</span>}</p>
                )}
              </Field>
            </div>
          )}

          {/* ----- Collection ----- */}
          {tab === "collection" && (
            myInventory.length === 0 ? (
              <div className="py-10 text-center">
                <Package className="mx-auto mb-3 h-8 w-8 text-faint" aria-hidden />
                <p className="text-sm font-medium text-fg">Nothing in your collection yet</p>
                <p className="mt-1 text-sm text-muted">Unlock something from Office Perks or buy from the Exchange.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {groupedInventory.map(([type, items]) => (
                  <div key={type}>
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-fg-2">
                      {contentTypeIcon(type, "h-4 w-4")} {contentTypeLabel(type)}s <span className="text-muted">· {items.length}</span>
                    </h4>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((item: any) => {
                        const isListed = listedContentIds.has(item.content_id);
                        return (
                          <div key={item.content_id} className="flex items-center gap-3 rounded-xl border border-edge bg-surface p-3 transition-colors hover:bg-surface-2">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-edge-soft bg-canvas">
                              {item.content?.thumbnail_url ? <img src={item.content.thumbnail_url} alt="" className="h-full w-full object-cover" /> : contentTypeIcon(item.content?.content_type, "h-6 w-6")}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-fg">{item.content?.title}</p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                                {item.acquired_at && <span>{new Date(item.acquired_at).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}</span>}
                                {item.acquired_from && <span className="rounded bg-primary-50 px-1.5 py-0.5 font-medium text-primary-700">Second-hand</span>}
                                {isListed && <span className="rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">Listed for sale</span>}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {/* ----- Connections ----- */}
          {tab === "connections" && (
            myConnections.length === 0 ? (
              <div className="py-10 text-center">
                <Users className="mx-auto mb-3 h-8 w-8 text-faint" aria-hidden />
                <p className="text-sm font-medium text-fg">No connections yet</p>
                <p className="mt-1 text-sm text-muted">Suggested colleagues appear in the My Network panel.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {myConnections.map((conn) => {
                  const colleague = conn.requester_id === user?.id ? conn.recipient : conn.requester;
                  return (
                    <button
                      key={conn.id}
                      type="button"
                      onClick={() => colleague && setSelectedProfile(colleague)}
                      className="flex items-center gap-3 rounded-xl border border-edge bg-surface p-3 text-left transition-all hover:border-primary-200 hover:bg-surface-2"
                    >
                      <Avatar src={colleague?.avatar_url} name={colleague?.full_name} size="lg" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-fg">{colleague?.full_name}</span>
                        <span className="block truncate text-xs text-muted">{colleague?.job_title || colleague?.role}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          )}

          {/* ----- Activity ----- */}
          {tab === "activity" && (
            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <h4 className="mb-3 text-sm font-medium text-fg-2">Recent posts</h4>
                {recentPosts === null ? (
                  <div className="space-y-2"><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /></div>
                ) : recentPosts.length === 0 ? (
                  <p className="text-sm text-muted">You haven’t posted yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {recentPosts.map((p) => (
                      <li key={p.id} className="rounded-xl border border-edge-soft bg-canvas/60 p-3">
                        <p className="line-clamp-2 text-sm text-fg">{p.shared_post_id ? "Shared a post" : p.content || "Posted an image"}</p>
                        <div className="mt-1.5 flex items-center gap-3 text-xs text-muted">
                          <span>{new Date(p.created_at).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
                          <span className="flex items-center gap-1"><ThumbsUp className="h-3 w-3" aria-hidden />{p.likes_count ?? 0}</span>
                          <span className="flex items-center gap-1"><MessageCircle className="h-3 w-3" aria-hidden />{p.comments_count ?? 0}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-medium text-fg-2">Recent coin activity</h4>
                  <button type="button" onClick={() => setActiveTab("wallet")} className="text-xs font-medium text-primary-600 hover:underline">Open wallet</button>
                </div>
                {allTransactions.length === 0 ? (
                  <p className="text-sm text-muted">No transactions yet.</p>
                ) : (
                  <ul className="divide-y divide-edge-soft">
                    {allTransactions.slice(0, 6).map((t) => {
                      const positive = Number(t.amount) > 0;
                      return (
                        <li key={t.id} className="flex items-center gap-3 py-2.5">
                          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", positive ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400" : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400")}>
                            {positive ? <ArrowDownLeft className="h-4 w-4" aria-hidden /> : <ArrowUpRight className="h-4 w-4" aria-hidden />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-fg">{t.description}</span>
                            <span className="block text-xs text-muted">{new Date(t.created_at).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
                          </span>
                          <span className={cn("text-sm font-semibold tabular-nums", positive ? "text-emerald-600 dark:text-emerald-400" : "text-fg")}>
                            {positive ? "+" : ""}{t.amount}¢
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* ----- Account ----- */}
          {tab === "account" && <AccountPanel email={user?.email} onLogout={handleLogout} />}
        </div>
      </section>
    </div>
  );
}

function AccountPanel({ email, onLogout }: { email?: string; onLogout: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return notify("Use at least 8 characters.", "error");
    if (password !== confirm) return notify("The two passwords don’t match.", "error");
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) return notify(`Could not update password: ${error.message}`, "error");
    setPassword("");
    setConfirm("");
    notify("Password updated.", "success");
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-5">
        <Field label="Email">
          <p className="flex items-center gap-2 text-sm font-medium text-fg"><Mail className="h-4 w-4 text-muted" aria-hidden />{email}</p>
          <p className="mt-1 text-xs text-muted">Used to sign in. Ask an admin to change it.</p>
        </Field>
        <div className="rounded-xl border border-edge-soft bg-canvas/60 p-4">
          <p className="text-sm font-medium text-fg">Sign out</p>
          <p className="mt-0.5 text-xs text-muted">You’ll need your password to sign back in.</p>
          <button type="button" onClick={onLogout} className="mt-3 flex items-center gap-1.5 rounded-xl border border-edge bg-surface px-3.5 py-2 text-sm font-medium text-fg-2 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400">
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </div>
      </div>
      <form onSubmit={changePassword} className="space-y-4">
        <h4 className="flex items-center gap-2 text-sm font-medium text-fg"><KeyRound className="h-4 w-4 text-muted" aria-hidden /> Change password</h4>
        <Field label="New password">
          <input type="password" autoComplete="new-password" minLength={8} required className={fieldClass} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Confirm new password">
          <input type="password" autoComplete="new-password" minLength={8} required className={fieldClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <button type="submit" disabled={saving} className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 disabled:opacity-60">
          {saving ? "Saving…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
