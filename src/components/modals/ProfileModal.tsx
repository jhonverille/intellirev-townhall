"use client";

import React, { useEffect, useState } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { X, MapPin, UserPlus, Check } from "lucide-react";
import { splitList } from "@/lib/text";
import { supabase } from "@/lib/supabase";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { BadgeChip } from "@/components/UserName";
import type { UserBadge } from "@/types";

export function ProfileModal() {
  const { user, selectedProfile, setSelectedProfile, connections, handleConnect, handleAccept, handleRemoveConnection } = useDashboard();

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

  const isMe = selectedProfile.id === user?.id;
  const connection = isMe ? undefined : connections.find((c) => c.requester_id === selectedProfile.id || c.recipient_id === selectedProfile.id);
  const askedMe = connection?.status === "pending" && connection.recipient_id === user?.id;
  const isAccepted = connection?.status === "accepted";
  const skills = splitList(selectedProfile.skills);
  const interests = splitList(selectedProfile.interests);

  const endConnection = () => {
    if (!connection || (isAccepted && !confirm(`Remove ${selectedProfile.full_name} from your connections?`))) return;
    handleRemoveConnection(connection.id, isAccepted ? "remove the connection" : askedMe ? "decline the request" : "withdraw the request");
  };

  return (
    <Modal
      onClose={() => setSelectedProfile(null)}
      labelledBy="profile-modal-title"
      size="sm"
      showClose={false}
      className="flex flex-col items-center"
    >
        {/* Header / Cover */}
        <div className="h-24 w-full shrink-0 bg-brand-gradient relative flex justify-end p-2">
          <button
            onClick={() => setSelectedProfile(null)}
            aria-label="Close profile"
            className="h-8 w-8 bg-black/20 hover:bg-black/40 text-white rounded-full flex items-center justify-center backdrop-blur-md transition-colors shadow-sm"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        </div>

        {/* Avatar */}
        <div className="relative z-10 -mt-10 shrink-0 rounded-full border-4 border-surface bg-surface shadow-md">
          <Avatar src={selectedProfile.avatar_url} name={selectedProfile.full_name} size="xl" className="ring-0" />
        </div>

        {/* Info */}
        <div className="pt-2 pb-6 px-6 w-full text-center">
          <h2 id="profile-modal-title" className="text-xl font-semibold text-fg mb-0.5 flex items-center justify-center gap-1.5">
            {selectedProfile.full_name}
            {selectedProfile.featured_badge && (
              <BadgeChip badge={selectedProfile.featured_badge} size="sm" iconOnly />
            )}
          </h2>
          <p className="text-xs font-medium text-muted mt-1">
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
            <p className="text-xs font-medium text-muted mt-1 flex items-center justify-center gap-1">
              <MapPin className="w-3 h-3" /> {selectedProfile.location}
            </p>
          )}

          <div className="mt-4 p-4 bg-canvas border border-edge-soft rounded-xl text-left space-y-4">
            {skills.length > 0 && (
              <div>
                <p className="text-xs text-muted font-medium mb-1">Skills</p>
                <div className="flex flex-wrap gap-1">
                  {skills.map((s, i) => (
                    <span key={i} className="bg-surface text-primary-600 border border-edge text-xs font-medium px-1.5 py-0.5 rounded">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {interests.length > 0 && (
              <div>
                <p className="text-xs text-muted font-medium mb-1">Interests</p>
                <div className="flex flex-wrap gap-1">
                  {interests.map((s, i) => (
                    <span key={i} className="bg-surface text-emerald-600 dark:text-emerald-400 border border-edge text-xs font-medium px-1.5 py-0.5 rounded">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-xs text-muted font-medium mb-1">Bio</p>
              <p className="whitespace-pre-wrap break-words text-xs font-medium text-fg-2 leading-relaxed">
                {selectedProfile.bio || "No bio yet."}
              </p>
            </div>
          </div>

          {/* Action Button */}
          {!isMe && (!connection || askedMe) && (
            <button
              type="button"
              onClick={() => (connection ? handleAccept(connection.id) : handleConnect(selectedProfile.id))}
              className="mt-6 w-full py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 shadow-lg shadow-primary-600/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              {askedMe ? "Accept request" : "Connect"}
            </button>
          )}
          {connection && !askedMe && (
            <div className="mt-6 w-full py-3 bg-surface-2 text-muted font-semibold rounded-xl border border-edge flex items-center justify-center gap-2 cursor-default">
              <Check className="w-4 h-4" />
              {isAccepted ? "Connected" : "Request sent"}
            </div>
          )}
          {connection && (
            <button type="button" onClick={endConnection} className="mt-3 text-xs font-semibold text-muted hover:text-red-600 hover:underline dark:hover:text-red-400">
              {isAccepted ? "Remove connection" : askedMe ? "Decline request" : "Withdraw request"}
            </button>
          )}
        </div>
    </Modal>
  );
}
