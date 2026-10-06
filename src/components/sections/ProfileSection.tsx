"use client";

import React, { useRef, useState, useMemo } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { User, MapPin, Users, Camera, Loader2, Package } from "lucide-react";
import { contentTypeIcon, contentTypeLabel, CONTENT_TYPES } from "@/lib/contentType";
import { BadgeChip } from "@/components/UserName";

export function ProfileSection() {
  const {
    profile,
    isEditingProfile,
    setIsEditingProfile,
    profileForm,
    setProfileForm,
    handleUpdateProfile,
    handleAvatarUpload,
    myConnections,
    user,
    setSelectedProfile,
    myInventory,
    exchangeItems,
    myBadges,
    handleSetFeaturedBadge,
  } = useDashboard();

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Group owned items by catalog type, in a stable order rather than insertion order.
  const groupedInventory = useMemo(() => {
    const groups = new Map<string, any[]>();
    for (const item of myInventory) {
      const type = item.content?.content_type ?? "other";
      if (!groups.has(type)) groups.set(type, []);
      groups.get(type)!.push(item);
    }
    const order = [...CONTENT_TYPES, "other"];
    return Array.from(groups.entries()).sort(
      (a, b) => order.indexOf(a[0] as any) - order.indexOf(b[0] as any)
    );
  }, [myInventory]);

  // An item stays in your inventory while it's listed — it only leaves when someone buys it.
  const listedContentIds = useMemo(
    () => new Set(exchangeItems.filter((i: any) => i.seller_id === user?.id).map((i: any) => i.content_id)),
    [exchangeItems, user?.id]
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Profile Header */}
      <div className="bg-surface rounded-2xl border border-edge p-8 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-32 bg-brand-gradient" />
        <div className="relative z-10 flex flex-col sm:flex-row gap-6 items-end sm:items-center mt-12">
          {/* Avatar — shows photo if set, falls back to initials; camera overlay in edit mode */}
          <div className="relative shrink-0 group">
            <div className="w-24 h-24 bg-surface border-4 border-surface rounded-2xl shadow-xl overflow-hidden flex items-center justify-center">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.full_name || "Avatar"} className="w-full h-full object-cover" />
              ) : (
                <span className="text-4xl font-bold text-primary-600">{profile?.full_name?.charAt(0) || "👤"}</span>
              )}
            </div>
            {/* Upload overlay — only visible in edit mode */}
            {isEditingProfile && (
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={isUploadingAvatar}
                className="absolute inset-0 rounded-2xl bg-overlay flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                title="Change photo"
              >
                {isUploadingAvatar
                  ? <Loader2 className="w-6 h-6 animate-spin" />
                  : <><Camera className="w-6 h-6" /><span className="text-2xs font-semibold mt-1">CHANGE</span></>
                }
              </button>
            )}
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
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
          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-3xl font-bold text-fg">{profile?.full_name}</h2>
            <p className="text-sm font-semibold text-primary-600 uppercase tracking-widest mt-1">
              {profile?.job_title || profile?.role}
              {profile?.department && <span className="ml-2 text-muted">• {profile.department}</span>}
            </p>

            {/* Badge shelf — click one to feature it next to your name everywhere */}
            {myBadges.length > 0 && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start">
                  {myBadges.map((ub) =>
                    ub.badge ? (
                      <BadgeChip
                        key={ub.id}
                        badge={ub.badge}
                        size="md"
                        reason={ub.reason}
                        isFeatured={profile?.featured_badge_id === ub.badge_id}
                        onClick={() =>
                          handleSetFeaturedBadge(
                            profile?.featured_badge_id === ub.badge_id ? null : ub.badge_id
                          )
                        }
                      />
                    ) : null
                  )}
                </div>
                <p className="text-2xs text-muted font-semibold uppercase tracking-widest mt-1.5">
                  {profile?.featured_badge_id
                    ? "Tap the highlighted badge to stop showing it beside your name"
                    : "Tap a badge to show it beside your name everywhere"}
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => (isEditingProfile ? handleUpdateProfile() : setIsEditingProfile(true))}
            className="px-6 py-2.5 bg-fg text-canvas font-semibold rounded-xl text-sm shadow-md hover:bg-fg/90 transition-colors w-full sm:w-auto"
          >
            {isEditingProfile ? "Save Changes" : "Edit Profile"}
          </button>
        </div>
      </div>

      {/* Profile Details */}
      <div className="bg-surface rounded-2xl border border-edge p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-fg mb-6 flex items-center gap-2">
          <User className="w-5 h-5 text-primary-500" /> Personal Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4 text-sm">
            {/* Full Name */}
            <div>
              <label className="block text-2xs font-bold text-muted uppercase tracking-widest mb-1">Full Name</label>
              {isEditingProfile ? (
                <input type="text" className="w-full bg-canvas border border-edge rounded-lg px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500" value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} />
              ) : (
                <p className="font-semibold text-fg">{profile?.full_name}</p>
              )}
            </div>
            {/* Job Title */}
            <div>
              <label className="block text-2xs font-bold text-muted uppercase tracking-widest mb-1">Job Title</label>
              {isEditingProfile ? (
                <input type="text" placeholder="e.g. Senior Software Engineer" className="w-full bg-canvas border border-edge rounded-lg px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500" value={profileForm.job_title} onChange={(e) => setProfileForm({ ...profileForm, job_title: e.target.value })} />
              ) : (
                <p className="font-semibold text-fg">{profile?.job_title || "N/A"}</p>
              )}
            </div>
            {/* Department */}
            <div>
              <label className="block text-2xs font-bold text-muted uppercase tracking-widest mb-1">Department</label>
              {isEditingProfile ? (
                <input type="text" placeholder="e.g. Engineering" className="w-full bg-canvas border border-edge rounded-lg px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500" value={profileForm.department} onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })} />
              ) : (
                <p className="font-semibold text-fg">{profile?.department || "N/A"}</p>
              )}
            </div>
          </div>

          <div className="space-y-4 text-sm">
            {/* Location */}
            <div>
              <label className="block text-2xs font-bold text-muted uppercase tracking-widest mb-1">Location</label>
              {isEditingProfile ? (
                <input type="text" placeholder="e.g. New York, NY" className="w-full bg-canvas border border-edge rounded-lg px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500" value={profileForm.location} onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })} />
              ) : (
                <p className="font-semibold text-fg flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-muted" /> {profile?.location || "Not Set"}
                </p>
              )}
            </div>
            {/* Skills */}
            <div>
              <label className="block text-2xs font-bold text-muted uppercase tracking-widest mb-1">Special Skills (comma separated)</label>
              {isEditingProfile ? (
                <input type="text" placeholder="e.g. JavaScript, React" className="w-full bg-canvas border border-edge rounded-lg px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500" value={profileForm.skills} onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} />
              ) : (
                <div className="flex flex-wrap gap-1 mt-1">
                  {profile?.skills ? (
                    profile.skills.split(",").map((skill: string, i: number) => (
                      <span key={i} className="bg-primary-50 text-primary-700 font-semibold text-2xs px-2.5 py-1 rounded-md border border-primary-100 uppercase">{skill.trim()}</span>
                    ))
                  ) : (
                    <span className="text-muted italic font-medium">None Listed</span>
                  )}
                </div>
              )}
            </div>
            {/* Interests */}
            <div>
              <label className="block text-2xs font-bold text-muted uppercase tracking-widest mb-1">Hobbies &amp; Interests</label>
              {isEditingProfile ? (
                <input type="text" placeholder="e.g. Cooking, Hiking" className="w-full bg-canvas border border-edge rounded-lg px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500" value={profileForm.interests} onChange={(e) => setProfileForm({ ...profileForm, interests: e.target.value })} />
              ) : (
                <div className="flex flex-wrap gap-1 mt-1">
                  {profile?.interests ? (
                    profile.interests.split(",").map((interest: string, i: number) => (
                      <span key={i} className="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-semibold text-2xs px-2.5 py-1 rounded-md border border-emerald-100 dark:border-emerald-500/30 uppercase">{interest.trim()}</span>
                    ))
                  ) : (
                    <span className="text-muted italic font-medium">None Listed</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bio */}
        <div className="mt-6 text-sm pt-6 border-t border-edge-soft">
          <label className="block text-2xs font-bold text-muted uppercase tracking-widest mb-2">About Me / Bio</label>
          {isEditingProfile ? (
            <textarea rows={4} placeholder="Write a short bio about yourself..." className="w-full bg-canvas border border-edge rounded-lg px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-primary-500" value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} />
          ) : (
            <p className="font-medium text-fg-2 leading-relaxed bg-canvas/50 p-4 rounded-xl border border-edge-soft">
              {profile?.bio || "Add a bio to let your colleagues get to know you better."}
            </p>
          )}
        </div>
      </div>

      {/* My Collection — everything the user currently owns */}
      <div className="bg-surface rounded-2xl border border-edge p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-fg mb-1 flex items-center gap-2">
          <Package className="w-5 h-5 text-amber-500" /> My Collection ({myInventory.length})
        </h3>
        <p className="text-2xs font-bold text-muted uppercase tracking-widest mb-6">
          Items you own — unlocked perks and anything bought on the Exchange
        </p>

        {myInventory.length === 0 ? (
          <div className="py-8 text-center border-2 border-dashed border-edge rounded-2xl">
            <p className="text-muted font-semibold uppercase tracking-widest text-2xs">
              You don&apos;t own anything yet — unlock something from Office Perks.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedInventory.map(([type, items]) => (
              <div key={type}>
                <h4 className="text-2xs font-bold text-muted uppercase tracking-widest mb-3 flex items-center gap-1.5">
                  {contentTypeIcon(type, "w-3.5 h-3.5")} {contentTypeLabel(type)}s ({items.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map((item: any) => {
                    // Key on content_id, not id — optimistic patches from handlePurchase /
                    // handleBuyExchangeItem push rows that have no id yet.
                    const isListed = listedContentIds.has(item.content_id);
                    return (
                      <div
                        key={item.content_id}
                        className="flex items-center gap-3 p-3 bg-surface border border-edge shadow-sm rounded-xl relative"
                      >
                        <div className="w-12 h-12 bg-canvas border border-edge-soft rounded-lg shrink-0 overflow-hidden flex items-center justify-center">
                          {item.content?.thumbnail_url ? (
                            <img src={item.content.thumbnail_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            contentTypeIcon(item.content?.content_type, "w-6 h-6")
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-fg truncate">{item.content?.title}</p>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            {item.acquired_from && (
                              <span className="text-2xs font-bold text-primary-600 bg-primary-50 border border-primary-100 px-1.5 py-0.5 rounded uppercase tracking-tighter">
                                2nd hand
                              </span>
                            )}
                            {isListed && (
                              <span className="text-2xs font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15 border border-amber-100 dark:border-amber-500/30 px-1.5 py-0.5 rounded uppercase tracking-tighter">
                                Listed
                              </span>
                            )}
                            {item.acquired_at && (
                              <span className="text-2xs text-muted font-medium">
                                {new Date(item.acquired_at).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Connections Grid */}
      <div className="bg-surface rounded-2xl border border-edge p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-fg mb-6 flex items-center gap-2">
          <Users className="w-5 h-5 text-primary-500" /> My Connections ({myConnections.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {myConnections.length === 0 && (
            <div className="col-span-full py-8 text-center border-2 border-dashed border-edge rounded-2xl">
              <p className="text-muted font-semibold uppercase tracking-widest text-2xs">You haven&apos;t connected with anyone yet.</p>
            </div>
          )}
          {myConnections.map((conn) => {
            const colleague = conn.requester_id === user?.id ? conn.recipient : conn.requester;
            return (
              <div key={conn.id} className="flex items-center gap-3 p-3 bg-surface border border-edge hover:border-primary-200 shadow-sm hover:shadow transition-all rounded-xl cursor-pointer group">
                <div className="w-12 h-12 bg-primary-50 border border-primary-100 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-lg font-bold text-primary-700 group-hover:ring-2 group-hover:ring-primary-400 transition-all">
                  {colleague?.avatar_url
                    ? <img src={colleague.avatar_url} alt={colleague.full_name || ""} className="w-full h-full object-cover" />
                    : <span className="group-hover:text-primary-600">{colleague?.full_name?.charAt(0) || "👤"}</span>
                  }
                </div>
                <div className="overflow-hidden flex-1">
                  <p className="text-sm font-semibold text-fg truncate">{colleague?.full_name}</p>
                  <p className="text-2xs font-bold text-muted uppercase tracking-widest truncate mt-0.5">{colleague?.job_title || colleague?.role}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
