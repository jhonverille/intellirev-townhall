"use client";

import React, { useEffect, useRef, useState } from "react";
import { Award, Bell, Building2, Check, Coins, MessageCircle, Smile, ThumbsUp, Trophy, UserCheck, UserPlus, X, type LucideIcon } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";

const KINDS: Record<string, { icon: LucideIcon; tint: string }> = {
  connection_request: { icon: UserPlus, tint: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400" },
  connection_accepted: { icon: Check, tint: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400" },
  post_like: { icon: ThumbsUp, tint: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400" },
  post_comment: { icon: MessageCircle, tint: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400" },
  post_reaction: { icon: Smile, tint: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400" },
  new_perk: { icon: Award, tint: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400" },
  transfer: { icon: Coins, tint: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400" },
  dept_request: { icon: Building2, tint: "bg-primary-100 text-primary-600" },
  dept_accepted: { icon: UserCheck, tint: "bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400" },
  signup_request: { icon: UserPlus, tint: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400" },
  badge_granted: { icon: Trophy, tint: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400" },
};
const OTHER = { icon: Bell, tint: "bg-surface-2 text-muted" };

/** Bell button and panel. On phones the panel spans the header, so it never runs off the screen. */
export function NotificationsMenu() {
  const { notifications, connections, markAllNotificationsAsRead, handleNotificationClick, handleAccept, handleRemoveConnection } = useDashboard();
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const unread = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setIsOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  return (
    <div ref={boxRef} className="sm:relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={isOpen}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-surface" />}
      </button>

      {isOpen && (
        <div className="absolute inset-x-3 top-full z-[60] mt-2 overflow-hidden rounded-2xl border border-edge bg-surface shadow-2xl animate-in fade-in slide-in-from-top-2 duration-200 sm:left-auto sm:right-0 sm:mt-3 sm:w-80">
          <div className="flex items-center justify-between border-b border-edge-soft bg-canvas/50 p-4">
            <h3 className="text-xl text-fg">Notifications</h3>
            {unread > 0 && <button type="button" onClick={markAllNotificationsAsRead} className="text-xs font-medium text-primary-600 hover:underline">Mark all as read</button>}
          </div>
          <ul className="max-h-96 divide-y divide-edge-soft overflow-y-auto">
            {notifications.length === 0 && (
              <li className="p-8 text-center text-muted"><Bell className="mx-auto mb-2 h-8 w-8 opacity-20" aria-hidden /><p className="text-xs font-medium">No notifications yet</p></li>
            )}
            {notifications.map((n) => {
              const { icon: Icon, tint } = KINDS[n.type] ?? OTHER;
              const canAnswer = n.type === "connection_request" && connections.some((c) => c.id === n.source_id && c.status === "pending");
              const body = (
                <>
                  <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded", tint)}><Icon className="h-4 w-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-xs leading-snug text-fg-2">{n.message}</span>
                    <span className="mt-1 block font-mono text-2xs text-muted">{formatDateTime(n.created_at)}</span>
                  </span>
                  {!n.is_read && <span className="h-2 w-2 shrink-0 self-center rounded-full bg-primary-500" aria-label="Unread" />}
                </>
              );
              return (
                <li key={n.id} className={cn(!n.is_read && "bg-primary-50/30")}>
                  {canAnswer ? (
                    <div className="p-4">
                      <div className="flex gap-3">{body}</div>
                      <div className="ml-11 mt-2 flex gap-2">
                        <button type="button" onClick={() => handleAccept(n.source_id!)} className="flex items-center gap-1 rounded-lg bg-ink px-3 py-1 text-xs font-medium uppercase tracking-wider text-ink-fg transition-colors hover:bg-primary-600"><Check className="h-3 w-3" aria-hidden /> Accept</button>
                        <button type="button" onClick={() => handleRemoveConnection(n.source_id!, "decline the request")} className="flex items-center gap-1 rounded-lg bg-surface-3 px-3 py-1 text-xs font-medium uppercase tracking-wider text-fg-2 transition-colors hover:bg-edge"><X className="h-3 w-3" aria-hidden /> Decline</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => { setIsOpen(false); handleNotificationClick(n); }} className="flex w-full gap-3 p-4 text-left transition-colors hover:bg-surface-2">{body}</button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
