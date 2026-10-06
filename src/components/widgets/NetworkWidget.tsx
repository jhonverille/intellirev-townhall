"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { Users, UserPlus, Check, X } from "lucide-react";
import { Profile } from "@/types";
import { ListSkeleton } from "@/components/ui/Skeleton";

export function NetworkWidget() {
  const {
    user,
    colleagues,
    pendingRequests,
    myConnections,
    setSelectedProfile,
    handleConnect,
    handleAccept,
    handleDecline,
    isDataLoading,
  } = useDashboard();

  return (
    <div className="bg-surface rounded-2xl border border-edge shadow-sm overflow-hidden">
      <div className="p-5 border-b border-edge-soft flex justify-between items-center bg-canvas/50">
        <h3 className="font-semibold text-fg flex items-center gap-2 text-sm">
          <Users className="w-4 h-4 text-primary-600" />
          My Network
        </h3>
      </div>

      <div className="p-4 space-y-4">
        {pendingRequests.length > 0 && (
          <div className="space-y-2 mb-4">
            <p className="text-2xs uppercase font-semibold text-muted tracking-widest pl-1">Pending Requests</p>
            {pendingRequests.map((req) => (
              <div key={req.id} className="flex items-center justify-between bg-primary-50/50 border border-primary-100 p-2 rounded-xl">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-surface border border-primary-100 rounded-full overflow-hidden flex items-center justify-center text-xs font-semibold text-primary-700">
                    {req.requester.avatar_url
                      ? <img src={req.requester.avatar_url} alt={req.requester.full_name || ""} className="w-full h-full object-cover" />
                      : req.requester.full_name?.charAt(0)}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-fg">{req.requester.full_name}</p>
                    <p className="text-2xs text-muted">{req.requester.role}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => handleAccept(req.id)} className="p-1.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
                    <Check className="w-3 h-3" />
                  </button>
                  <button onClick={() => handleDecline(req.id)} className="p-1.5 bg-surface-3 text-fg-2 rounded-lg hover:bg-edge transition-colors">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <p className="text-2xs uppercase font-semibold text-muted tracking-widest pl-1">Suggested Colleagues</p>
          {colleagues.length === 0 && isDataLoading && <ListSkeleton rows={3} />}
          {colleagues.length === 0 && !isDataLoading && (
            <p className="py-2 pl-1 text-xs text-muted">No new suggestions right now.</p>
          )}
          {colleagues.map((colleague: Profile) => (
            <div key={colleague.id} className="flex items-center justify-between p-2 hover:bg-surface-2 rounded-xl transition-colors border border-transparent hover:border-edge-soft">
              <div
                className="flex items-center gap-2 cursor-pointer group"
                onClick={() => setSelectedProfile(colleague)}
              >
                <div className="w-8 h-8 bg-surface-2 border border-edge rounded-full overflow-hidden flex items-center justify-center text-xs font-semibold text-fg-2 group-hover:ring-2 group-hover:ring-primary-300 transition-all">
                  {colleague.avatar_url
                    ? <img src={colleague.avatar_url} alt={colleague.full_name || ""} className="w-full h-full object-cover" />
                    : <span className="group-hover:text-primary-700">{colleague.full_name?.charAt(0)}</span>}
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg group-hover:text-primary-600 transition-colors">{colleague.full_name}</p>
                  <p className="text-2xs text-muted uppercase">{colleague.role}</p>
                </div>
              </div>
              <button onClick={() => handleConnect(colleague.id)} className="text-primary-600 hover:bg-primary-50 p-1.5 rounded-lg transition-colors">
                <UserPlus className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        {myConnections.length > 0 && (
          <div className="pt-4 border-t border-edge-soft">
            <p className="text-2xs uppercase font-semibold text-muted tracking-widest pl-1 mb-2">Connected ({myConnections.length})</p>
            <div className="space-y-1">
              {myConnections.map((conn) => {
                const peer = conn.requester_id === user?.id ? conn.recipient : conn.requester;
                return (
                  <div
                    key={conn.id}
                    onClick={() => setSelectedProfile(peer)}
                    className="flex items-center gap-2 p-2 hover:bg-surface-2 rounded-xl cursor-pointer border border-transparent hover:border-edge-soft transition-colors group"
                  >
                    <div className="w-8 h-8 bg-surface-2 border border-edge rounded-full overflow-hidden flex items-center justify-center text-xs font-semibold text-fg-2 group-hover:ring-2 group-hover:ring-primary-300 transition-all shrink-0">
                      {peer?.avatar_url
                        ? <img src={peer.avatar_url} alt={peer?.full_name || ""} className="w-full h-full object-cover" />
                        : <span className="group-hover:text-primary-700">{peer?.full_name?.charAt(0)}</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-fg group-hover:text-primary-600 transition-colors truncate">{peer?.full_name}</p>
                      <p className="text-2xs text-muted uppercase truncate">{peer?.job_title || peer?.role}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
