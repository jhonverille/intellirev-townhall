"use client";

import React, { useMemo } from "react";
import { Check, UserPlus, Users, X } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { Avatar } from "@/components/ui/Avatar";
import { ListSkeleton } from "@/components/ui/Skeleton";
import type { Profile } from "@/types";

/** Avatar, name and title; opens the profile. */
function Person({ person }: { person?: Profile }) {
  const { setSelectedProfile } = useDashboard();
  if (!person) return null;
  return (
    <button type="button" onClick={() => setSelectedProfile(person)} className="group flex min-w-0 flex-1 items-center gap-2 text-left">
      <Avatar src={person.avatar_url} name={person.full_name} size="sm" />
      <span className="min-w-0">
        <span className="block truncate text-xs font-semibold text-fg transition-colors group-hover:text-primary-600">{person.full_name}</span>
        <span className="block truncate text-xs text-muted">{person.job_title || person.role}</span>
      </span>
    </button>
  );
}

export function NetworkWidget() {
  const { user, allUsers, connections, handleConnect, handleAccept, handleRemoveConnection, isDataLoading } = useDashboard();
  const incoming = connections.filter((c) => c.status === "pending" && c.recipient_id === user?.id);
  const accepted = connections.filter((c) => c.status === "accepted");
  const suggestions = useMemo(() => {
    const known = new Set(connections.flatMap((c) => [c.requester_id, c.recipient_id]));
    return allUsers.filter((u) => !known.has(u.id)).slice(0, 3);
  }, [allUsers, connections]);
  const row = "flex items-center justify-between gap-2 rounded-xl p-2 transition-colors hover:bg-surface-2";

  return (
    <section className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-sm">
      <h3 className="flex items-center gap-2 border-b border-edge-soft bg-canvas/50 p-5 text-sm font-semibold text-fg"><Users className="h-4 w-4 text-primary-600" aria-hidden /> My Network</h3>
      <div className="space-y-4 p-4">
        {incoming.length > 0 && (
          <div className="space-y-2">
            <p className="pl-1 text-xs font-medium text-muted">Waiting for your answer</p>
            {incoming.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-primary-100 bg-primary-50/50 p-2">
                <Person person={c.requester} />
                <div className="flex gap-1">
                  <button type="button" onClick={() => handleAccept(c.id)} aria-label={`Accept ${c.requester?.full_name}`} title="Accept" className="rounded-lg bg-primary-600 p-2 text-white transition-colors hover:bg-primary-700"><Check className="h-3.5 w-3.5" aria-hidden /></button>
                  <button type="button" onClick={() => handleRemoveConnection(c.id, "decline the request")} aria-label={`Decline ${c.requester?.full_name}`} title="Decline" className="rounded-lg bg-surface-3 p-2 text-fg-2 transition-colors hover:bg-edge"><X className="h-3.5 w-3.5" aria-hidden /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-1">
          <p className="pl-1 text-xs font-medium text-muted">Suggested colleagues</p>
          {suggestions.length === 0 && (isDataLoading ? <ListSkeleton rows={3} /> : <p className="py-2 pl-1 text-xs text-muted">No new suggestions right now.</p>)}
          {suggestions.map((person) => (
            <div key={person.id} className={row}>
              <Person person={person} />
              <button type="button" onClick={() => handleConnect(person.id)} aria-label={`Connect with ${person.full_name}`} title="Connect" className="rounded-lg p-2 text-primary-600 transition-colors hover:bg-primary-50"><UserPlus className="h-4 w-4" aria-hidden /></button>
            </div>
          ))}
        </div>

        {accepted.length > 0 && (
          <div className="border-t border-edge-soft pt-4">
            <p className="mb-1 pl-1 text-xs font-medium text-muted">Connected ({accepted.length})</p>
            {accepted.map((c) => <div key={c.id} className={row}><Person person={c.requester_id === user?.id ? c.recipient : c.requester} /></div>)}
          </div>
        )}
      </div>
    </section>
  );
}
