"use client";

import React, { useEffect, useRef, useState } from "react";
import { FileText, Package, Search } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/cn";
import { likePattern, POST_SELECT, PROFILE_FIELDS, wordFilters } from "@/lib/queries";
import type { Perk, Post, Profile } from "@/types";

interface Results { people: Profile[]; posts: Post[]; perks: Perk[]; error: boolean }

/** Search box in the header. Below `md` it is a drawer, opened by the header's search button. */
export function GlobalSearch({ isMobileOpen, onDone }: { isMobileOpen: boolean; onDone: () => void }) {
  const { setSelectedProfile, setSelectedPerk, openPostById, isOn } = useDashboard();
  const hasPerks = isOn("wallet");
  const scope = hasPerks ? "Search people, posts and perks" : "Search people and posts";
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results | null>(null); // null while searching
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const text = query.trim();

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setIsOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  useEffect(() => { if (isMobileOpen) inputRef.current?.focus(); }, [isMobileOpen]);

  useEffect(() => {
    setResults(null);
    setIsOpen(!!text);
    if (!text) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      let people = supabase.from("profiles").select(PROFILE_FIELDS).eq("is_active", true);
      for (const filter of wordFilters(text, ["full_name", "job_title", "department", "location"])) people = people.or(filter);
      let posts = supabase.from("posts").select(POST_SELECT);
      for (const filter of wordFilters(text, ["content", "share_comment"])) posts = posts.or(filter);
      const [a, b, c] = await Promise.all([
        people.order("full_name").limit(5),
        posts.order("created_at", { ascending: false }).limit(3),
        supabase.from("internal_content").select("*").neq("content_type", "sticker").ilike("title", likePattern(text)).limit(10),
      ]);
      if (cancelled) return;
      const error = a.error ?? b.error ?? c.error;
      if (error) console.error("search:", error.message);
      setResults({ people: (a.data ?? []) as Profile[], posts: (b.data ?? []) as unknown as Post[], perks: ((c.data ?? []) as Perk[]).filter((p) => hasPerks && p.is_active !== false).slice(0, 3), error: !!error });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [text, hasPerks]);

  const pick = (action: () => void) => {
    setIsOpen(false);
    setQuery("");
    onDone();
    action();
  };

  const row = "flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2";
  const heading = "px-3 py-1 text-xs font-medium text-muted";
  const isEmpty = results && !results.error && results.people.length + results.posts.length + results.perks.length === 0;

  return (
    <div
      ref={boxRef}
      onKeyDown={(e) => { if (e.key === "Escape") { setIsOpen(false); onDone(); } }}
      className={cn(
        "md:relative md:mx-6 md:block md:max-w-xl md:flex-1 md:border-0 md:bg-transparent md:p-0 md:shadow-none",
        isMobileOpen
          ? "absolute inset-x-0 top-full border-b border-edge bg-surface p-3 shadow-md animate-in fade-in slide-in-from-top-1 duration-200"
          : "hidden"
      )}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          aria-label={scope}
          placeholder={`${scope}…`}
          maxLength={100}
          className="w-full rounded-xl border border-transparent bg-surface-2 py-2 pl-10 pr-4 text-sm text-fg placeholder:text-faint transition-all duration-200 hover:bg-surface-3 focus:border-primary-300 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary-500/15"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => text && setIsOpen(true)}
        />
      </div>

      {isOpen && (
        <div className="absolute left-0 top-full z-50 mt-2 max-h-[80vh] w-full overflow-y-auto rounded-2xl border border-edge bg-surface p-2 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-200">
          {!results && <div className="p-4" role="status" aria-label="Searching"><div className="mx-auto h-5 w-5 animate-spin rounded-full border-b-2 border-primary-600" /></div>}
          {results?.error && <p className="p-6 text-center text-xs font-medium text-muted">Search isn’t working right now. Please try again.</p>}
          {isEmpty && <p className="p-8 text-center text-xs font-medium text-muted">No results found for “{text}”</p>}
          {results && results.people.length > 0 && (
            <div>
              <p className={heading}>People</p>
              {results.people.map((p) => (
                <button key={p.id} type="button" className={row} onClick={() => pick(() => setSelectedProfile(p))}>
                  <Avatar src={p.avatar_url} name={p.full_name} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-fg">{p.full_name}</span>
                    <span className="block truncate text-xs text-muted">{[p.job_title || p.role, p.department].filter(Boolean).join(" · ")}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          {results && results.posts.length > 0 && (
            <div className="mt-2">
              <p className={heading}>Posts</p>
              {results.posts.map((post) => (
                <button key={post.id} type="button" className={row} onClick={() => pick(() => openPostById(post.id))}>
                  <FileText className="h-4 w-4 shrink-0 text-primary-500" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-muted">{post.author?.full_name}</span>
                    <span className="line-clamp-2 text-xs text-fg-2">{post.is_share ? post.share_comment : post.content}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          {results && results.perks.length > 0 && (
            <div className="mt-2">
              <p className={heading}>Office Perks</p>
              {results.perks.map((perk) => (
                <button key={perk.id} type="button" className={row} onClick={() => pick(() => setSelectedPerk(perk))}>
                  <Package className="h-4 w-4 shrink-0 text-primary-500" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-fg">{perk.title}</span>
                  <span className="text-xs font-semibold text-primary-600">{perk.price}¢</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
