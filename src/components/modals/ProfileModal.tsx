"use client";

import React, { useEffect, useState } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { X, MapPin, UserPlus, Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { BadgeChip } from "@/components/UserName";
import type { UserBadge } from "@/types";

export function ProfileModal() {
  const { user, selectedProfile, setSelectedProfile, myConnections, pendingRequests, handleConnect } = useDashboard();

  // Badges are fetched per modal open rather than joined onto every profile query —
  // it's user-initiated and modal-scoped, so one extra query is cheaper than widening
  // every embedded profile select.
  const [profileBadges, setProfileBadges] = useState<UserBadge[]>([]);

  useEffect(() => {
    if (!selectedProfile?.id) { setProfileBadges([]); return; }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("user_badges")
        .select("*, badge:badges(*)")
        .eq("user_id", selectedProfile.id)
        .is("revoked_at", null)
        .order("granted_at", { ascending: false });
      // Guard against a stale response landing after the user opened a different profile.
      if (!cancelled && data) setProfileBadges(data as UserBadge[]);
    })();
    return () => { cancelled = true; };
  }, [selectedProfile?.id]);

  if (!selectedProfile) return null;

  const isConnected = myConnections.find(
    (c) => c.requester_id === selectedProfile.id || c.recipient_id === selectedProfile.id
  );
  const isPending = pendingRequests.find(
    (r) => r.requester_id === selectedProfile.id || r.recipient_id === selectedProfile.id
  );

  return (
    <div
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 shadow-2xl"
      onClick={() => setSelectedProfile(null)}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-sm overflow-hidden flex flex-col items-center animate-in fade-in zoom-in-95 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header / Cover */}
        <div className="h-24 w-full bg-gradient-to-r from-primary-500 to-indigo-500 relative flex justify-end p-2 border-b border-primary-600">
          <button
            onClick={() => setSelectedProfile(null)}
            className="h-8 w-8 bg-black/20 hover:bg-black/40 text-white rounded-full flex items-center justify-center backdrop-blur-md transition-colors shadow-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Avatar */}
        <div className="w-20 h-20 bg-white border-4 border-white rounded-full overflow-hidden shadow-md -mt-10 relative z-10 shrink-0 flex items-center justify-center">
          {selectedProfile.avatar_url
            ? <img src={selectedProfile.avatar_url} alt={selectedProfile.full_name || ""} className="w-full h-full object-cover" />
            : <span className="text-3xl font-black text-primary-600">{selectedProfile.full_name?.charAt(0)}</span>
          }
        </div>

        {/* Info */}
        <div className="pt-2 pb-6 px-6 w-full text-center">
          <h2 className="text-xl font-bold text-slate-800 mb-0.5 flex items-center justify-center gap-1.5">
            {selectedProfile.full_name}
            {selectedProfile.featured_badge && (
              <BadgeChip badge={selectedProfile.featured_badge} size="sm" iconOnly />
            )}
          </h2>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
            {selectedProfile.job_title || selectedProfile.role}
            {selectedProfile.department && <span className="ml-1">• {selectedProfile.department}</span>}
          </p>

          {profileBadges.length > 0 && (
            <div className="flex flex-wrap gap-1.5 justify-center mt-3">
              {profileBadges.map((ub) =>
                ub.badge ? <BadgeChip key={ub.id} badge={ub.badge} size="sm" reason={ub.reason} /> : null
              )}
            </div>
          )}
          {selectedProfile.location && (
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 flex items-center justify-center gap-1">
              <MapPin className="w-3 h-3" /> {selectedProfile.location}
            </p>
          )}

          <div className="mt-4 p-4 bg-slate-50 border border-slate-100 rounded-xl text-left space-y-4">
            {selectedProfile.skills && (
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Skills</p>
                <div className="flex flex-wrap gap-1">
                  {selectedProfile.skills.split(",").map((s: string, i: number) => (
                    <span key={i} className="bg-white text-primary-600 border border-slate-200 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">
                      {s.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {selectedProfile.interests && (
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Interests</p>
                <div className="flex flex-wrap gap-1">
                  {selectedProfile.interests.split(",").map((s: string, i: number) => (
                    <span key={i} className="bg-white text-emerald-600 border border-slate-200 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">
                      {s.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Bio</p>
              <p className="text-xs font-medium text-slate-700 leading-relaxed">
                {selectedProfile.bio || "Employee details will be updated soon."}
              </p>
            </div>
          </div>

          {/* Action Button */}
          {selectedProfile.id !== user?.id && !isConnected && !isPending && (
            <button
              onClick={() => {
                handleConnect(selectedProfile.id);
                setSelectedProfile(null);
              }}
              className="mt-6 w-full py-3 bg-primary-600 text-white font-bold rounded-xl hover:bg-primary-700 shadow-lg shadow-primary-600/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              CONNECT
            </button>
          )}
          {isConnected && (
            <div className="mt-6 w-full py-3 bg-slate-100 text-slate-500 font-bold rounded-xl border border-slate-200 flex items-center justify-center gap-2 cursor-default">
              <Check className="w-4 h-4" />
              CONNECTED
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
