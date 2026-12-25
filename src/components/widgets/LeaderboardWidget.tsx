"use client";

import { useId, useMemo } from "react";
import { Trophy } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { Avatar } from "@/components/ui/Avatar";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";

const MEDALS = ["text-amber-500", "text-slate-400", "text-amber-700"];

/** Top coin holders. */
export function LeaderboardWidget() {
  const titleId = useId(); // it is on the page twice: beside the feed, and below it on phones
  const { allUsers, profile, user, setSelectedProfile, isDataLoading } = useDashboard();

  // allUsers excludes the signed-in user, so add their own profile back for ranking.
  const ranked = useMemo(() => {
    const everyone = profile ? [...allUsers.filter((u) => u.id !== profile.id), profile] : allUsers;
    return everyone.filter((u) => u.is_active !== false).sort((a, b) => Number(b.balance ?? 0) - Number(a.balance ?? 0));
  }, [allUsers, profile]);
  const top = ranked.slice(0, 5);
  const myRank = useMemo(() => {
    const i = ranked.findIndex((u) => u.id === user?.id);
    return i >= 0 ? i + 1 : null;
  }, [ranked, user?.id]);

  return (
    <section className="rounded-2xl border border-edge bg-surface shadow-sm" aria-labelledby={titleId}>
      <header className="flex items-center justify-between border-b border-edge-soft px-5 py-4">
        <h3 id={titleId} className="flex items-center gap-2.5 text-sm font-semibold text-fg">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <Trophy className="h-4 w-4" aria-hidden />
          </span>
          Leaderboard
        </h3>
        {myRank && <span className="text-xs text-muted">You’re #{myRank}</span>}
      </header>
      <div className="p-3">
        {isDataLoading && top.length === 0 ? (
          <div className="p-2"><ListSkeleton rows={4} /></div>
        ) : top.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-muted">No one has earned coins yet.</p>
        ) : (
          <ol className="space-y-0.5">
            {top.map((u, i) => {
              const isMe = u.id === user?.id;
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedProfile(u)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-2",
                      isMe && "bg-primary-50/60"
                    )}
                  >
                    <span className={cn("w-5 text-center text-sm font-semibold tabular-nums", MEDALS[i] ?? "text-muted")}>{i + 1}</span>
                    <Avatar src={u.avatar_url} name={u.full_name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-fg">
                        {u.full_name}
                        {isMe && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
                      </span>
                      <span className="block truncate text-xs text-muted">{u.job_title || u.role}</span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-fg">{Number(u.balance).toLocaleString()}¢</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
