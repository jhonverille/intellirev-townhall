"use client";

import React, { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MobileTabBar } from "@/components/MobileTabBar";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import {
  Home, Wallet, ShoppingBag, Users, Search, Bell,
  Trophy, History, Send, ThumbsUp, MessageCircle,
  Share2, Tv, Gamepad2, Briefcase, LogOut, ShieldCheck,
  Plus, UserPlus, Check, X, User, MapPin, Award,
  FileText, Package, Building2, Crown, UserCheck, UserX,
  ClipboardList, ChevronRight, ArrowRightLeft, Newspaper,
  History as Clock, BarChart2, Compass, Bookmark,
  Image as ImageIcon, UserSearch, Flag, Calendar, Rss,
  Store, BadgeDollarSign, Film, ChevronDown, ChevronUp,
  MoreVertical, Briefcase as BriefcaseIcon, Smile
} from "lucide-react";

import { DashboardContext, ActiveTab, DashboardContextValue } from "@/context/DashboardContext";
import { NavItem } from "@/components/NavItem";
import { NewsFeed } from "@/components/sections/NewsFeed";
import { ProfileSection } from "@/components/sections/ProfileSection";
import { WalletSection } from "@/components/sections/WalletSection";
import { DepartmentsSection } from "@/components/sections/DepartmentsSection";
import { WalletWidget } from "@/components/widgets/WalletWidget";
import { OfficePerksWidget } from "@/components/widgets/OfficePerksWidget";
import { NetworkWidget } from "@/components/widgets/NetworkWidget";
import { ShareModal } from "@/components/modals/ShareModal";
import { ProfileModal } from "@/components/modals/ProfileModal";
import { SendCoinsModal } from "@/components/modals/SendCoinsModal";
import { ListExchangeItemModal } from "@/components/modals/ListExchangeItemModal";
import { PostImageModal } from "@/components/modals/PostImageModal";
import { Profile, Post, Perk, Department, DepartmentMember, LedgerLog, Notification, Comment, UserBadge, ReactionSummary } from "@/types";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { contentTypeIcon } from "@/lib/contentType";
import {
  POST_SELECT, POST_SELECT_BASIC, COMMENT_SELECT, CONNECTION_SELECT,
  MARKETPLACE_SELECT, MARKETPLACE_SELECT_BASIC, INVENTORY_SELECT, PROFILE_FIELDS,
} from "@/lib/queries";

import { notify } from "@/lib/notify";

const TOP_EARNERS = [
  { name: "Sarah J.", avatar: "👩‍💼", points: 2450 },
  { name: "Michael L.", avatar: "👨‍💻", points: 1980 },
];

const PAGE_SIZE = 10;
const PERKS_PAGE_SIZE = 4;

// The server query that backs each feed tab. Page 0 and "Load More" must use the
// same query, so `posts` is reloaded whenever the active tab's query changes.
// feed / feed_recent / feed_discover share "latest" (Discover shuffles client-side).
type FeedQuery = "latest" | "popular" | "mine" | "saved";
const feedQueryFor = (tab: ActiveTab): FeedQuery | null => {
  switch (tab) {
    case "feed":
    case "feed_recent":
    case "feed_discover":
      return "latest";
    case "feed_popular":
      return "popular";
    case "my_articles":
      return "mine";
    case "saved_posts":
      return "saved";
    default:
      return null;
  }
};

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  // True while fetchData runs, so sections can show skeletons instead of empty states.
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const [posts, setPosts] = useState<Post[]>([]);
  const [perks, setPerks] = useState<Perk[]>([]);
  const [exchangeItems, setExchangeItems] = useState<any[]>([]);
  const [myInventory, setMyInventory] = useState<any[]>([]);
  const [myBadges, setMyBadges] = useState<UserBadge[]>([]);
  const [myReactions, setMyReactions] = useState<Record<string, string>>({}); // postId -> content_id
  const [postReactions, setPostReactions] = useState<Record<string, ReactionSummary[]>>({});
  const [stickerCatalog, setStickerCatalog] = useState<Perk[]>([]);
  const [isReacting, setIsReacting] = useState<string | null>(null); // postId currently reacting
  const [purchases, setPurchases] = useState<string[]>([]);
  const [transactions, setTransactions] = useState<LedgerLog[]>([]);
  const [newPostContent, setNewPostContent] = useState("");
  const [newPostImage, setNewPostImage] = useState<File | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState<string | null>(null);
  const [isBuyingItem, setIsBuyingItem] = useState<string | null>(null);

  // Network States
  const [colleagues, setColleagues] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [myConnections, setMyConnections] = useState<any[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Profile States
  const [activeTab, setActiveTab] = useState<ActiveTab>("feed");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    full_name: "", department: "", bio: "", job_title: "", location: "", skills: "", interests: ""
  });

  // Search States
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<{ profiles: any[], posts: any[], perks: any[], marketplace: any[] }>({ profiles: [], posts: [], perks: [], marketplace: [] });
  const [isSearching, setIsSearching] = useState(false);

  // Notification States
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);

  // Department States
  const [departments, setDepartments] = useState<Department[]>([]);
  const [myMembership, setMyMembership] = useState<DepartmentMember | null>(null);
  const [myPendingDeptRequest, setMyPendingDeptRequest] = useState<any>(null);
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [deptMembers, setDeptMembers] = useState<DepartmentMember[]>([]);
  const [isDeptLoading, setIsDeptLoading] = useState(false);

  const [appFeatures, setAppFeatures] = useState<Record<string, boolean>>({});
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({ news_feed: true });

  // Post Interaction States
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [sharedPostIds, setSharedPostIds] = useState<Set<string>>(new Set());
  const [expandedComments, setExpandedComments] = useState<Record<string, Comment[]>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [isCommentLoading, setIsCommentLoading] = useState<Record<string, boolean>>({});
  const [shareModalPost, setShareModalPost] = useState<Post | null>(null);
  const [viewImagePost, setViewImagePost] = useState<Post | null>(null);
  const [expandedPosts, setExpandedPosts] = useState<Set<string>>(new Set());
  const [isSharingPost, setIsSharingPost] = useState(false);
  const [likedCommentIds, setLikedCommentIds] = useState<Set<string>>(new Set());
  const [replyingToCommentId, setReplyingToCommentId] = useState<string | null>(null);

  // Pagination states
  const [postsPage, setPostsPage] = useState(0);
  const [hasMorePosts, setHasMorePosts] = useState(true);
  const [feedQuery, setFeedQuery] = useState<FeedQuery>("latest");
  const [isLoadingMorePosts, setIsLoadingMorePosts] = useState(false);
  const [perksPage, setPerksPage] = useState(0);
  const [hasMorePerks, setHasMorePerks] = useState(true);
  const [isLoadingMorePerks, setIsLoadingMorePerks] = useState(false);

  // Priority 1 States
  const [isSendCoinsModalOpen, setIsSendCoinsModalOpen] = useState(false);
  const [isListExchangeItemModalOpen, setIsListExchangeItemModalOpen] = useState(false);
  const [allTransactions, setAllTransactions] = useState<LedgerLog[]>([]);
  const [allUsers, setAllUsers] = useState<Profile[]>([]);

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setUser(session.user);
        fetchProfile(session.user.id);
        fetchData(session.user.id);
      } else {
        router.push("/login");
      }
      setLoading(false);
    };

    getSession();

    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setIsSearchOpen(false);
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) setIsNotificationsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);

    const fetchData = async (uid: string) => {
      setIsDataLoading(true);
      try {
      const { data: notifData } = await supabase.from("notifications").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(10);
      if (notifData) { setNotifications(notifData as Notification[]); setUnreadCount(notifData.filter((n: any) => !n.is_read).length); }

      const { data: featureData } = await supabase.from("platform_features").select("*");
      if (featureData) {
        const featureMap: Record<string, boolean> = {};
        featureData.forEach((f: any) => featureMap[f.key] = f.is_active);
        setAppFeatures(featureMap);
      }

      const { data: savesData } = await supabase.from("post_saves").select("post_id").eq("user_id", uid);
      if (savesData) setSavedPostIds(new Set(savesData.map((s: any) => s.post_id)));

      const { data: likesData } = await supabase.from("post_likes").select("post_id").eq("user_id", uid);
      if (likesData) setLikedPostIds(new Set(likesData.map((l: any) => l.post_id)));

      // Which sticker (if any) the current user reacted with on each post — unbounded fetch,
      // same shape as the like/save/share id sets above.
      const { data: reactionsData } = await supabase.from("post_reactions").select("post_id, content_id").eq("user_id", uid);
      if (reactionsData) {
        setMyReactions(Object.fromEntries(reactionsData.map((r: any) => [r.post_id, r.content_id])));
      }

      const { data: commentLikesData } = await supabase.from("comment_likes").select("comment_id").eq("user_id", uid);
      if (commentLikesData) setLikedCommentIds(new Set(commentLikesData.map((l: any) => l.comment_id)));

      const { data: sharesData } = await supabase.from("post_shares").select("post_id").eq("user_id", uid);
      if (sharesData) setSharedPostIds(new Set(sharesData.map((s: any) => s.post_id)));

      const { data: deptsData } = await supabase.from("departments").select("*, head:profiles!departments_head_id_fkey(id, full_name, job_title)").eq("is_active", true).order("name");
      if (deptsData) setDepartments(deptsData as Department[]);

      const { data: memberData } = await supabase.from("department_members").select("*, department:departments(*)").eq("user_id", uid);
      if (memberData) {
        setMyMembership((memberData.find((m: any) => m.status === "accepted") || null) as DepartmentMember | null);
        setMyPendingDeptRequest(memberData.find((m: any) => m.status === "pending") || null);
      }

      // Full sticker catalog for the reaction picker's Shop tab — small and flat, no pagination needed.
      const { data: stickersData } = await supabase.from("internal_content").select("*").eq("content_type", "sticker").order("price");
      if (stickersData) setStickerCatalog(stickersData as Perk[]);

      // Same ordering as fetchPostsPage("latest", …) so "Load More" continues this page exactly.
      const { data: postsData } = await supabase.from("posts").select(POST_SELECT).order("created_at", { ascending: false }).order("id", { ascending: false }).range(0, PAGE_SIZE - 1);
      if (postsData) {
        // Invalidate any in-flight tab reload; if a non-"latest" tab is open, the
        // feedQuery change makes the tab effect reload it.
        feedRequestRef.current++;
        setFeedQuery("latest");
        setPosts(postsData as Post[]);
        setPostsPage(0);
        setHasMorePosts(postsData.length === PAGE_SIZE);
        await fetchReactionSummaries(postsData.map((p: any) => p.id));
      }

      // Stickers are bought from inside the reaction picker's Shop tab, not this widget — a pack of
      // stickers would otherwise bury movies/games under "Load More" in a widget that shows 4 at a time.
      const { data: perksData } = await supabase.from("internal_content").select("*").neq("content_type", "sticker").order("created_at", { ascending: false }).range(0, PERKS_PAGE_SIZE - 1);
      if (perksData) {
        setPerks(perksData as Perk[]);
        setPerksPage(0);
        setHasMorePerks(perksData.length === PERKS_PAGE_SIZE);
      }

      const { data: itemsData } = await supabase.from("marketplace_items").select(MARKETPLACE_SELECT).eq("status", "available");
      if (itemsData) setExchangeItems(itemsData);

      // Ownership is current inventory, not the purchase receipt log — selling an item gives it up.
      const { data: inventoryData } = await supabase.from("user_inventory").select(INVENTORY_SELECT).eq("user_id", uid);
      if (inventoryData) {
        setMyInventory(inventoryData);
        setPurchases(inventoryData.map((i: any) => i.content_id));
      }

      // Badges held. Revocation is soft, so revoked grants must be filtered out.
      const { data: badgesData } = await supabase
        .from("user_badges")
        .select("*, badge:badges(*)")
        .eq("user_id", uid)
        .is("revoked_at", null)
        .order("granted_at", { ascending: false });
      if (badgesData) setMyBadges(badgesData as UserBadge[]);

      const { data: ledgerData } = await supabase.from("ledger").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(5);
      if (ledgerData) setTransactions(ledgerData as LedgerLog[]);

      const { data: fullLedgerData } = await supabase.from("ledger").select("*").eq("user_id", uid).order("created_at", { ascending: false });
      if (fullLedgerData) setAllTransactions(fullLedgerData as LedgerLog[]);

      const { data: usersData } = await supabase.from("profiles").select("id, full_name, email, job_title").neq("id", uid).eq("is_active", true).order("full_name");
      if (usersData) setAllUsers(usersData as Profile[]);

      const { data: networkData } = await supabase.from("connections").select(CONNECTION_SELECT).or(`requester_id.eq.${uid},recipient_id.eq.${uid}`);
      if (networkData) {
        setPendingRequests(networkData.filter((n: any) => n.status === "pending" && n.recipient_id === uid));
        setMyConnections(networkData.filter((n: any) => n.status === "accepted"));
        const connectedIds = networkData.map((n: any) => n.requester_id === uid ? n.recipient_id : n.requester_id);
        const { data: allUsers } = await supabase.from("profiles").select(PROFILE_FIELDS).neq("id", uid).eq("is_active", true);
        if (allUsers) setColleagues(allUsers.filter((u: any) => !connectedIds.includes(u.id)).slice(0, 3));
      }
      } finally {
        setIsDataLoading(false);
      }
    };

    const subscribeToNotifications = (uid: string) => {
      return supabase.channel(`realtime-notifications-${uid}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` }, (payload) => {
        setNotifications((prev) => [payload.new as Notification, ...prev].slice(0, 10));
        setUnreadCount((prev) => prev + 1);
      }).subscribe();
    };

    let notifChannel: any;
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session) {
        setUser(session.user);
        fetchProfile(session.user.id);
        fetchData(session.user.id);
        notifChannel = subscribeToNotifications(session.user.id);
      } else {
        router.push("/login");
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
      if (notifChannel) supabase.removeChannel(notifChannel);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [router]);

  // Debounced Search
  useEffect(() => {
    if (!searchQuery.trim()) { setSearchResults({ profiles: [], posts: [], perks: [], marketplace: [] }); setIsSearchOpen(false); return; }
    const timer = setTimeout(async () => {
      setIsSearching(true); setIsSearchOpen(true);
      try {
        const [profRes, postRes, perkRes, mktRes] = await Promise.all([
          supabase.from("profiles").select(PROFILE_FIELDS).or(`full_name.ilike.%${searchQuery}%,job_title.ilike.%${searchQuery}%,department.ilike.%${searchQuery}%,location.ilike.%${searchQuery}%`).limit(5),
          supabase.from("posts").select(POST_SELECT_BASIC).ilike("content", `%${searchQuery}%`).limit(3),
          supabase.from("internal_content").select("*").ilike("title", `%${searchQuery}%`).limit(3),
          supabase.from("marketplace_items").select(MARKETPLACE_SELECT_BASIC).ilike("name", `%${searchQuery}%`).limit(3),
        ]);
        setSearchResults({ profiles: profRes.data || [], posts: postRes.data || [], perks: perkRes.data || [], marketplace: mktRes.data || [] });
      } catch (err) { console.error("Search error:", err); } finally { setIsSearching(false); }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase.from("profiles").select(PROFILE_FIELDS).eq("id", userId).single();
    // Without this the whole profile header silently renders blank on a query error,
    // which looks like "no data" rather than "the query is broken".
    if (error) console.error("Failed to load profile:", error.message);
    if (data) {
      setProfile(data as Profile);
      setBalance(data.balance || 0);
      setProfileForm({ full_name: data.full_name || "", department: data.department || "", bio: data.bio || "", job_title: data.job_title || "", location: data.location || "", skills: data.skills || "", interests: data.interests || "" });
    }
  };

  /**
   * Fetches reaction breakdowns for a batch of posts in one round trip and MERGES them into
   * postReactions. Never replace: loadMorePosts appends to `posts`, so replacing the whole map
   * would blank page 1's reactions the moment page 2 loads.
   */
  const fetchReactionSummaries = async (postIds: string[]) => {
    if (postIds.length === 0) return;
    const { data } = await supabase.rpc("get_post_reaction_summary", { p_post_ids: postIds });
    if (!data) return;
    const next: Record<string, ReactionSummary[]> = {};
    for (const row of data as any[]) {
      (next[row.post_id] ||= []).push({
        sticker_title: row.sticker_title,
        sticker_url: row.sticker_url,
        reaction_count: Number(row.reaction_count),
      });
    }
    setPostReactions((prev) => ({ ...prev, ...next }));
  };

  const fetchPostsPage = async (q: FeedQuery, page: number): Promise<Post[] | null> => {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    let query = supabase.from("posts").select(POST_SELECT);
    if (q === "mine") query = query.eq("author_id", user!.id);
    if (q === "saved") {
      const savedArr = Array.from(savedPostIds);
      if (savedArr.length === 0) return [];
      query = query.in("id", savedArr);
    }

    // created_at + id tiebreakers keep page boundaries stable, so no post repeats or is skipped.
    const ordered = q === "popular"
      ? query.order("likes_count", { ascending: false }).order("created_at", { ascending: false })
      : query.order("created_at", { ascending: false });
    const { data } = await ordered.order("id", { ascending: false }).range(from, to);
    return data as Post[] | null;
  };

  // Ignores responses from a query the user has already navigated away from.
  const feedRequestRef = useRef(0);

  useEffect(() => {
    const q = feedQueryFor(activeTab);
    if (!user || !q || q === feedQuery) return;
    const requestId = ++feedRequestRef.current;
    setFeedQuery(q);
    setHasMorePosts(false);
    (async () => {
      const data = await fetchPostsPage(q, 0);
      if (requestId !== feedRequestRef.current || !data) return;
      setPosts(data);
      setPostsPage(0);
      setHasMorePosts(data.length === PAGE_SIZE);
      await fetchReactionSummaries(data.map((p) => p.id));
    })();
    // Reload only when the tab's query changes; fetchPostsPage is recreated every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, user, feedQuery]);

  const loadMorePosts = async () => {
    if (isLoadingMorePosts || !hasMorePosts) return;
    setIsLoadingMorePosts(true);
    const requestId = feedRequestRef.current;
    const nextPage = postsPage + 1;
    const data = await fetchPostsPage(feedQuery, nextPage);

    if (data && requestId === feedRequestRef.current) {
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...data.filter((p) => !seen.has(p.id))];
      });
      setPostsPage(nextPage);
      setHasMorePosts(data.length === PAGE_SIZE);
      await fetchReactionSummaries(data.map((p) => p.id));
    }
    setIsLoadingMorePosts(false);
  };


  const loadMorePerks = async () => {
    if (isLoadingMorePerks || !hasMorePerks) return;
    setIsLoadingMorePerks(true);
    const nextPage = perksPage + 1;
    const from = nextPage * PERKS_PAGE_SIZE;
    const to = from + PERKS_PAGE_SIZE - 1;
    const { data } = await supabase.from("internal_content").select("*").neq("content_type", "sticker").order("created_at", { ascending: false }).range(from, to);
    if (data) {
      setPerks((prev) => [...prev, ...(data as Perk[])]);
      setPerksPage(nextPage);
      setHasMorePerks(data.length === PERKS_PAGE_SIZE);
    }
    setIsLoadingMorePerks(false);
  };

  const handleUpdateProfile = async () => {
    const { error } = await supabase.from("profiles").update({ ...profileForm }).eq("id", user!.id);
    if (error) { notify("Failed to update profile: " + error.message); }
    else { notify("Profile updated successfully!"); setIsEditingProfile(false); fetchProfile(user!.id); }
  };

  /** Pick which badge shows next to your name everywhere. Pass null to clear it. */
  const handleSetFeaturedBadge = async (badgeId: string | null) => {
    const { error } = await supabase.rpc("set_featured_badge", { p_badge_id: badgeId });
    if (error) { notify(`Failed to update featured badge: ${error.message}`); return; }
    await fetchProfile(user!.id);
  };

  const handleAvatarUpload = async (file: File) => {
    const fileExt = file.name.split(".").pop();
    const filePath = `${user!.id}/avatar.${fileExt}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file, { upsert: true });
    if (uploadError) { notify("Avatar upload failed: " + uploadError.message); return; }
    const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
    const avatarUrl = publicUrlData.publicUrl;
    const { error: updateError } = await supabase.from("profiles").update({ avatar_url: avatarUrl }).eq("id", user!.id);
    if (updateError) { notify("Failed to save avatar: " + updateError.message); return; }
    fetchProfile(user!.id);
  };

  const handleCreatePost = async () => {
    if (!newPostContent.trim() && !newPostImage) return;
    setIsPosting(true);
    let imageUrl = null;
    if (newPostImage) {
      const fileExt = newPostImage.name.split('.').pop();
      const fileName = `${crypto.randomUUID()}.${fileExt}`;
      const filePath = `${user!.id}/${fileName}`;
      const { error: uploadError } = await supabase.storage.from("post_images").upload(filePath, newPostImage);
      if (!uploadError) {
        const { data: publicUrlData } = supabase.storage.from("post_images").getPublicUrl(filePath);
        imageUrl = publicUrlData.publicUrl;
      }
    }
    const { data, error } = await supabase.from("posts").insert({ author_id: user!.id, content: newPostContent, image_url: imageUrl }).select(POST_SELECT_BASIC).single();
    // Previously the error was discarded, so a rejected post just silently failed to appear.
    // The sticker-ownership trigger makes that a reachable, user-correctable case.
    if (error) { notify(error.message); setIsPosting(false); return; }
    if (data) { setPosts([data as Post, ...posts]); setNewPostContent(""); setNewPostImage(null); }
    setIsPosting(false);
  };

  const handlePurchase = async (perk: Perk) => {
    if (balance < perk.price) { notify("Insufficient HR Coins! Gain more by participating in office activities."); return; }
    if (purchases.includes(perk.id)) { notify("You already own this perk!"); return; }
    setIsPurchasing(perk.id);
    try {
      const { error } = await supabase.rpc("purchase_perk", { p_perk_id: perk.id });
      if (error) throw error;
      // Functional updates: the reaction picker's Shop tab stays open across purchases, so two
      // quick buys would otherwise both read the same pre-purchase closure values and the second
      // would overwrite the first's balance deduction.
      setBalance((prev) => prev - perk.price);
      setPurchases((prev) => [...prev, perk.id]);
      setMyInventory((prev) => [...prev, { content_id: perk.id, user_id: user!.id, content: perk }]);
      notify(`Successfully unlocked ${perk.title}! Enjoy.`);
    } catch (err: any) { notify(`Purchase failed: ${err.message}`); } finally { setIsPurchasing(null); }
  };

  const handleLogout = async () => { await supabase.auth.signOut(); router.push("/login"); };

  const handleConnect = async (colleagueId: string) => {
    const { data, error } = await supabase.from("connections").insert({ requester_id: user!.id, recipient_id: colleagueId }).select().single();
    if (error) { notify(`Failed to send connection request: ${error.message}`); return; }
    if (data) { setColleagues(colleagues.filter((c) => c.id !== colleagueId)); notify("Connection request sent!"); }
  };

  const handleAccept = async (connId: string) => {
    const { data, error } = await supabase.from("connections").update({ status: "accepted" }).eq("id", connId).select(CONNECTION_SELECT).single();
    if (data && !error) { setPendingRequests(pendingRequests.filter((p) => p.id !== connId)); setMyConnections([...myConnections, data]); }
  };

  const handleDecline = async (connId: string) => {
    const { error } = await supabase.from("connections").delete().eq("id", connId);
    if (!error) {
      setPendingRequests(pendingRequests.filter((p) => p.id !== connId));
    } else {
      notify(`Failed to decline request: ${error.message}`);
    }
  };

  const handleSendCoins = async (recipientId: string, amount: number, note: string) => {
    try {
      const { error } = await supabase.rpc("transfer_coins", {
        p_recipient_id: recipientId,
        p_amount: amount,
        p_note: note
      });
      if (error) throw error;

      setBalance((prev) => prev - amount);

      const { data: ledgerData } = await supabase.from("ledger").select("*").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(5);
      if (ledgerData) setTransactions(ledgerData as LedgerLog[]);

      const { data: fullLedgerData } = await supabase.from("ledger").select("*").eq("user_id", user!.id).order("created_at", { ascending: false });
      if (fullLedgerData) setAllTransactions(fullLedgerData as LedgerLog[]);

      notify("Coins sent successfully!");
      setIsSendCoinsModalOpen(false);
    } catch (err: any) {
      notify(`Transfer failed: ${err.message}`);
    }
  };

  const handleListInventoryItem = async (contentId: string, price: number) => {
    const { data: listingId, error } = await supabase.rpc("list_inventory_item", {
      p_content_id: contentId,
      p_price: price,
    });

    if (error) {
      notify(`Failed to list item: ${error.message}`);
      return;
    }

    const { data } = await supabase
      .from("marketplace_items")
      .select(MARKETPLACE_SELECT)
      .eq("id", listingId)
      .single();

    if (data) setExchangeItems([data, ...exchangeItems]);
    notify("Item listed successfully!");
    setIsListExchangeItemModalOpen(false);
  };

  const handleBuyExchangeItem = async (item: any) => {
    if (item.seller_id === user!.id) return;
    if (!confirm(`Buy "${item.name}" for ${item.price}¢?`)) return;

    setIsBuyingItem(item.id);
    try {
      const { error } = await supabase.rpc("purchase_marketplace_item", { p_item_id: item.id });
      if (error) throw error;

      setExchangeItems((prev) => prev.filter((i) => i.id !== item.id));
      setBalance((prev) => prev - item.price);

      // Ownership transferred to us — the item now counts as unlocked.
      if (item.content_id) {
        setPurchases((prev) => [...prev, item.content_id]);
        setMyInventory((prev) => [...prev, { content_id: item.content_id, user_id: user!.id, content: item.content }]);
      }

      const { data: ledgerData } = await supabase.from("ledger").select("*").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(5);
      if (ledgerData) setTransactions(ledgerData as LedgerLog[]);
      const { data: fullLedgerData } = await supabase.from("ledger").select("*").eq("user_id", user!.id).order("created_at", { ascending: false });
      if (fullLedgerData) setAllTransactions(fullLedgerData as LedgerLog[]);

      notify(`Purchased "${item.name}"!`);
    } catch (err: any) {
      notify(`Purchase failed: ${err.message}`);
    } finally {
      setIsBuyingItem(null);
    }
  };

  /** React to a post with an owned sticker. Picking a different sticker replaces your reaction. */
  const handleReact = async (postId: string, sticker: Perk) => {
    setIsReacting(postId);
    try {
      const { error } = await supabase.rpc("react_to_post", { p_post_id: postId, p_content_id: sticker.id });
      if (error) throw error;
      setMyReactions((prev) => ({ ...prev, [postId]: sticker.id }));
      // Re-fetch just this post's breakdown rather than hand-rolling the aggregation delta —
      // cheap for one post, and avoids getting the count wrong if this replaced a prior reaction.
      await fetchReactionSummaries([postId]);
    } catch (err: any) {
      notify(`Couldn't react: ${err.message}`);
    } finally {
      setIsReacting(null);
    }
  };

  const handleRemoveReaction = async (postId: string) => {
    setIsReacting(postId);
    try {
      const { error } = await supabase.from("post_reactions").delete().eq("post_id", postId).eq("user_id", user!.id);
      if (error) throw error;
      setMyReactions((prev) => {
        const next = { ...prev };
        delete next[postId];
        return next;
      });
      setPostReactions((prev) => {
        const next = { ...prev };
        delete next[postId];
        return next;
      });
      await fetchReactionSummaries([postId]);
    } catch (err: any) {
      notify(`Couldn't remove reaction: ${err.message}`);
    } finally {
      setIsReacting(null);
    }
  };

  const handleEditPost = async (postId: string, newContent: string) => {
    const { error } = await supabase.from("posts").update({ content: newContent }).eq("id", postId);
    if (error) {
      notify(`Failed to update post: ${error.message}`);
      return;
    }
    setPosts((prev) => prev.map((p) => p.id === postId ? { ...p, content: newContent } : p));
  };

  const handleDeletePost = async (postId: string) => {
    const { error } = await supabase.from("posts").delete().eq("id", postId);
    if (error) {
      notify(`Failed to delete post: ${error.message}`);
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleLike = async (postId: string) => {
    if (likedPostIds.has(postId)) {
      const { error } = await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", user!.id);
      if (!error) {
        const s = new Set(likedPostIds); s.delete(postId); setLikedPostIds(s);
        setPosts(posts.map((p) => p.id === postId ? { ...p, likes_count: Math.max(0, p.likes_count - 1) } : p));
      }
    } else {
      const { error } = await supabase.from("post_likes").insert({ user_id: user!.id, post_id: postId });
      if (!error) {
        setLikedPostIds(new Set([...Array.from(likedPostIds), postId]));
        setPosts(posts.map((p) => p.id === postId ? { ...p, likes_count: p.likes_count + 1 } : p));
      }
    }
  };

  const handleToggleSave = async (postId: string) => {
    if (savedPostIds.has(postId)) {
      const { error } = await supabase.from("post_saves").delete().eq("post_id", postId).eq("user_id", user!.id);
      if (!error) { const s = new Set(savedPostIds); s.delete(postId); setSavedPostIds(s); }
    } else {
      const { error } = await supabase.from("post_saves").insert({ user_id: user!.id, post_id: postId });
      if (!error) setSavedPostIds(new Set([...Array.from(savedPostIds), postId]));
    }
  };

  const handleShare = async (postId: string) => {
    if (sharedPostIds.has(postId)) {
      if (typeof navigator !== "undefined" && navigator.clipboard) navigator.clipboard.writeText(`${window.location.origin}/post/${postId}`);
      setShareModalPost(null); return;
    }
    try {
      // The update_post_shares_count trigger increments posts.shares_count server-side,
      // so only mirror it locally — calling increment_shares_count too double-counted.
      const { error } = await supabase.from("post_shares").insert({ user_id: user!.id, post_id: postId });
      if (!error) {
        setPosts((prev) => prev.map((p) => p.id === postId ? { ...p, shares_count: (p.shares_count || 0) + 1 } : p));
        setSharedPostIds((prev) => new Set([...Array.from(prev), postId]));
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) await navigator.clipboard.writeText(`${window.location.origin}/post/${postId}`);
    } catch (err) { console.error("Share error:", err); } finally { setShareModalPost(null); }
  };

  const toggleComments = async (postId: string) => {
    if (expandedComments[postId]) { const e = { ...expandedComments }; delete e[postId]; setExpandedComments(e); return; }
    setIsCommentLoading((prev) => ({ ...prev, [postId]: true }));
    const { data } = await supabase.from("post_comments").select(COMMENT_SELECT).eq("post_id", postId).order("created_at", { ascending: true });
    
    // Group comments into parent and replies
    if (data) {
      const comments = data as Comment[];
      const topLevel = comments.filter((c) => !c.parent_id);
      const replies = comments.filter((c) => c.parent_id);
      topLevel.forEach((c) => {
        c.replies = replies.filter((r) => r.parent_id === c.id);
      });
      setExpandedComments((prev) => ({ ...prev, [postId]: topLevel }));
    } else {
      setExpandedComments((prev) => ({ ...prev, [postId]: [] }));
    }
    
    setIsCommentLoading((prev) => ({ ...prev, [postId]: false }));
  };

  const handlePostComment = async (postId: string, parentCommentId?: string) => {
    const inputKey = parentCommentId || postId;
    const content = commentInputs[inputKey];
    if (!content?.trim()) return;
    const { data, error } = await supabase.from("post_comments").insert({ post_id: postId, user_id: user!.id, content, parent_id: parentCommentId || null }).select(COMMENT_SELECT).single();
    if (data && !error) {
      if (parentCommentId) {
        setExpandedComments((prev) => {
          const postComments = prev[postId] || [];
          const updated = postComments.map((c) => {
            if (c.id === parentCommentId) {
              return { ...c, replies: [...(c.replies || []), data as Comment] };
            }
            return c;
          });
          return { ...prev, [postId]: updated };
        });
        setReplyingToCommentId(null);
      } else {
        setExpandedComments((prev) => ({ ...prev, [postId]: [...(prev[postId] || []), data as Comment] }));
      }
      setCommentInputs((prev) => ({ ...prev, [inputKey]: "" }));
      setPosts(posts.map((p) => p.id === postId ? { ...p, comments_count: (p.comments_count || 0) + 1 } : p));
    } else if (error) {
      notify("Failed to post comment: " + error.message);
    }
  };

  const handleCommentLike = async (commentId: string, postId: string) => {
    if (likedCommentIds.has(commentId)) {
      const { error } = await supabase.from("comment_likes").delete().eq("comment_id", commentId).eq("user_id", user!.id);
      if (!error) {
        const s = new Set(likedCommentIds); s.delete(commentId); setLikedCommentIds(s);
        updateCommentLikeCount(postId, commentId, -1);
      }
    } else {
      const { error } = await supabase.from("comment_likes").insert({ user_id: user!.id, comment_id: commentId });
      if (!error) {
        setLikedCommentIds(new Set([...Array.from(likedCommentIds), commentId]));
        updateCommentLikeCount(postId, commentId, 1);
      }
    }
  };

  const updateCommentLikeCount = (postId: string, commentId: string, increment: number) => {
    setExpandedComments((prev) => {
      const postComments = prev[postId] || [];
      const updated = postComments.map((c) => {
        if (c.id === commentId) {
          return { ...c, likes_count: Math.max(0, (c.likes_count || 0) + increment) };
        }
        if (c.replies) {
          c.replies = c.replies.map((r) => r.id === commentId ? { ...r, likes_count: Math.max(0, (r.likes_count || 0) + increment) } : r);
        }
        return c;
      });
      return { ...prev, [postId]: updated };
    });
  };

  const markAllNotificationsAsRead = async () => {
    const { error } = await supabase.from("notifications").update({ is_read: true }).eq("user_id", user!.id).eq("is_read", false);
    if (!error) { setNotifications(notifications.map((n) => ({ ...n, is_read: true }))); setUnreadCount(0); }
  };

  const handleNotificationClick = async (n: Notification) => {
    // 1. Close the panel
    setIsNotificationsOpen(false);

    // 2. Mark this individual notification as read (if not already)
    if (!n.is_read) {
      await supabase.from("notifications").update({ is_read: true }).eq("id", n.id);
      setNotifications((prev) => prev.map((notif) => notif.id === n.id ? { ...notif, is_read: true } : notif));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }

    // 3. Navigate based on the notification type
    switch (n.type) {
      case "connection_request":
      case "connection_accepted":
        setActiveTab("feed");
        break;
      case "post_like":
      case "post_comment":
      case "post_reaction":
        setActiveTab("feed");
        if (n.source_id) {
          let post = posts.find((p) => p.id === n.source_id);
          if (!post) {
            const { data } = await supabase.from("posts").select(POST_SELECT_BASIC).eq("id", n.source_id).single();
            if (data) {
              post = data as Post;
            }
          }
          if (post) {
            setViewImagePost(post);
          }
        }
        break;
      case "post_share":
      case "new_perk":
        setActiveTab("feed");
        break;
      case "dept_request":
      case "dept_accepted":
        setActiveTab("departments");
        break;
      case "badge_granted":
        setActiveTab("profile");
        break;
      default:
        setActiveTab("feed");
    }
  };

  const fetchDeptMembers = async (deptId: string) => {
    setIsDeptLoading(true);
    const { data } = await supabase.from("department_members").select("*, user:profiles(id, full_name, job_title, role, location, skills)").eq("department_id", deptId).order("role");
    setDeptMembers((data || []) as DepartmentMember[]);
    setIsDeptLoading(false);
  };

  const handleOpenDept = async (dept: Department) => { setSelectedDept(dept); setActiveTab("departments"); fetchDeptMembers(dept.id); };
  const handleJoinRequest = async (deptId: string) => {
    const { data, error } = await supabase.from("department_members").insert({ department_id: deptId, user_id: user!.id, status: "pending" }).select().single();
    if (error) { notify(`Failed: ${error.message}`); return; }
    setMyPendingDeptRequest(data);
    notify("Join request sent to the department head!");
  };
  const handleLeaveDept = async () => {
    if (!myMembership) return;
    if (!confirm("Are you sure you want to leave this department?")) return;
    const { error } = await supabase.from("department_members").delete().eq("id", myMembership.id);
    if (!error) { setMyMembership(null); if (selectedDept?.id === myMembership.department_id) fetchDeptMembers(selectedDept.id); }
  };
  const handleApproveMember = async (memberId: string) => {
    const { error } = await supabase.from("department_members").update({ status: "accepted" }).eq("id", memberId);
    if (!error && selectedDept) fetchDeptMembers(selectedDept.id);
  };
  const handleRemoveMember = async (memberId: string) => {
    if (!confirm("Remove this member from the department?")) return;
    const { error } = await supabase.from("department_members").delete().eq("id", memberId);
    if (!error && selectedDept) fetchDeptMembers(selectedDept.id);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas" role="status" aria-label="Loading Townhall">
        <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-xl bg-primary-600 text-xl font-semibold text-white shadow-md">T</div>
        <p className="text-sm text-muted">Loading your workspace…</p>
      </div>
    );
  }

  const contextValue: DashboardContextValue = {
    user, profile, balance, setBalance,
    posts, setPosts, newPostContent, setNewPostContent, newPostImage, setNewPostImage, isPosting, activeTab, setActiveTab,
    savedPostIds, setSavedPostIds, likedPostIds, setLikedPostIds, likedCommentIds, setLikedCommentIds, sharedPostIds, setSharedPostIds, expandedPosts, setExpandedPosts,
    expandedComments, setExpandedComments, commentInputs, setCommentInputs, isCommentLoading,
    shareModalPost,
    setShareModalPost,
    viewImagePost,
    setViewImagePost,
    isSharingPost,
    setIsSharingPost, replyingToCommentId, setReplyingToCommentId,
    handleCreatePost, handleLike, handleToggleSave, handleShare, toggleComments, handlePostComment, handleCommentLike,
    handleEditPost, handleDeletePost,
    isEditingProfile, setIsEditingProfile, profileForm, setProfileForm, handleUpdateProfile, handleAvatarUpload,
    myConnections, setMyConnections,
    colleagues, setColleagues, pendingRequests, setPendingRequests,
    selectedProfile, setSelectedProfile, handleConnect, handleAccept, handleDecline,
    perks, purchases, setPurchases, exchangeItems, setExchangeItems, isPurchasing, handlePurchase, transactions,
    allTransactions, allUsers, isSendCoinsModalOpen, setIsSendCoinsModalOpen, handleSendCoins,
    isListExchangeItemModalOpen, setIsListExchangeItemModalOpen, handleListInventoryItem,
    isBuyingItem, handleBuyExchangeItem, myInventory,
    myBadges, handleSetFeaturedBadge,
    myReactions, postReactions, stickerCatalog, isReacting, handleReact, handleRemoveReaction,
    departments, myMembership, setMyMembership, myPendingDeptRequest, setMyPendingDeptRequest,
    selectedDept, setSelectedDept, deptMembers, isDeptLoading,
    handleOpenDept, handleJoinRequest, handleLeaveDept, handleApproveMember, handleRemoveMember,
    appFeatures, expandedMenus, setExpandedMenus,
    notifications, unreadCount, markAllNotificationsAsRead,
    searchQuery, setSearchQuery, isSearchOpen, setIsSearchOpen, searchResults, isSearching,
    isDataLoading, postsPage, hasMorePosts, isLoadingMorePosts, loadMorePosts,
    perksPage, hasMorePerks, isLoadingMorePerks, loadMorePerks,
    handleLogout, fetchProfile,
  };

  return (
    <DashboardContext.Provider value={contextValue}>
      <div className="min-h-screen bg-canvas text-fg font-sans">
        {/* --- Top Navigation --- */}
        <header className="sticky top-0 z-50 border-b border-edge bg-surface/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <button type="button" onClick={() => { setActiveTab("feed"); window.scrollTo({ top: 0 }); }} className="flex items-center gap-3 rounded-lg" aria-label="Townhall home">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 text-lg font-semibold text-white shadow-sm">T</span>
            <span className="hidden text-lg font-semibold tracking-tight text-fg sm:block">Townhall</span>
          </button>

          <div
            ref={searchRef}
            className={cn(
              "md:static md:mx-6 md:block md:max-w-xl md:flex-1 md:border-0 md:bg-transparent md:p-0 md:shadow-none",
              isMobileSearchOpen
                ? "absolute inset-x-0 top-full border-b border-edge bg-surface p-3 shadow-md animate-in fade-in slide-in-from-top-1 duration-200"
                : "hidden"
            )}
          >
            <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              aria-label="Search employees, marketplace and posts"
              placeholder="Search employees, marketplace, posts…"
              autoFocus={isMobileSearchOpen}
              className="w-full rounded-xl border border-transparent bg-surface-2 py-2 pl-10 pr-4 text-sm text-fg placeholder:text-faint transition-all duration-200 hover:bg-surface-3 focus:border-primary-300 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary-500/15"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchQuery.trim() && setIsSearchOpen(true)}
            />
            </div>
            {isSearchOpen && (
              <div className="absolute top-full mt-2 left-0 w-full bg-surface rounded-2xl border border-edge shadow-2xl z-50 max-h-[80vh] overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200 p-2">
                {isSearching && <div className="p-4 text-center"><div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600 mx-auto" /></div>}
                {!isSearching && (
                  <div className="space-y-4">
                    {searchResults.profiles.length > 0 && (
                      <div>
                        <p className="px-3 py-1 text-2xs font-bold text-muted uppercase tracking-widest">Colleagues</p>
                        {searchResults.profiles.map((p: any) => (
                          <div key={p.id} onClick={() => { setSelectedProfile(p); setIsSearchOpen(false); setSearchQuery(""); }} className="flex items-center gap-3 p-2 hover:bg-surface-2 rounded-xl cursor-pointer group transition-colors">
                            <div className="w-10 h-10 bg-primary-50 rounded-full flex items-center justify-center text-sm font-semibold text-primary-700 border border-primary-100 group-hover:bg-primary-600 group-hover:text-white transition-colors">{p.full_name?.charAt(0)}</div>
                            <div>
                              <p className="text-sm font-semibold text-fg">{p.full_name}</p>
                              <p className="text-2xs text-muted font-medium uppercase tracking-tight">{p.job_title || p.role}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {searchResults.posts.length > 0 && (
                      <div>
                        <p className="px-3 py-1 text-2xs font-bold text-muted uppercase tracking-widest">Feed Discussions</p>
                        {searchResults.posts.map((post: any) => (
                          <div key={post.id} className="p-2 hover:bg-surface-2 rounded-xl cursor-pointer group transition-colors border border-transparent hover:border-edge-soft mb-1">
                            <div className="flex items-center gap-2 mb-1"><FileText className="w-3 h-3 text-primary-500" /><span className="text-2xs font-semibold text-muted uppercase">{post.author?.full_name}</span></div>
                            <p className="text-xs text-fg-2 line-clamp-2 pl-5">{post.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {(searchResults.perks.length > 0 || searchResults.marketplace.length > 0) && (
                      <div>
                        <p className="px-3 py-1 text-2xs font-bold text-muted uppercase tracking-widest">Marketplace & Perks</p>
                        {[...searchResults.perks, ...searchResults.marketplace].map((item: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between p-2 hover:bg-surface-2 rounded-xl cursor-pointer transition-colors">
                            <div className="flex items-center gap-3"><div className="w-8 h-8 bg-primary-50 rounded flex items-center justify-center text-primary-600"><Package className="w-4 h-4" /></div><p className="text-xs font-semibold text-fg">{item.title || item.name}</p></div>
                            <span className="text-2xs font-bold text-primary-600">{item.price}¢</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {searchResults.profiles.length === 0 && searchResults.posts.length === 0 && searchResults.perks.length === 0 && searchResults.marketplace.length === 0 && (
                      <div className="p-8 text-center text-muted"><p className="text-xs font-semibold uppercase tracking-widest">No results found for &ldquo;{searchQuery}&rdquo;</p></div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            {profile?.role === "admin" && (
              <button onClick={() => router.push("/admin")} className="mr-1 hidden rounded-lg border border-primary-200 bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100 sm:block">Admin Panel</button>
            )}
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen((v) => !v)}
              aria-label={isMobileSearchOpen ? "Close search" : "Open search"}
              aria-expanded={isMobileSearchOpen}
              className={cn("flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-surface-2 hover:text-fg md:hidden", isMobileSearchOpen ? "bg-surface-2 text-fg" : "text-muted")}
            >
              <Search className="h-5 w-5" aria-hidden />
            </button>
            <ThemeToggle />
            <div ref={notificationsRef} className="relative">
              <button
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
                aria-expanded={isNotificationsOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <Bell className="h-5 w-5" aria-hidden />
                {unreadCount > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-surface" />}
              </button>
              {isNotificationsOpen && (
                <div className="absolute top-full right-0 mt-3 w-80 bg-surface rounded-2xl border border-edge shadow-2xl z-[60] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="p-4 border-b border-edge-soft flex justify-between items-center bg-canvas/50">
                    <h3 className="font-semibold text-fg text-sm">Notifications</h3>
                    <button onClick={markAllNotificationsAsRead} className="text-2xs font-semibold text-primary-600 hover:underline uppercase tracking-widest">Mark all as read</button>
                  </div>
                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length === 0 && (
                      <div className="p-8 text-center text-muted"><Bell className="w-8 h-8 mx-auto mb-2 opacity-20" /><p className="text-xs font-semibold uppercase tracking-widest">No notifications yet</p></div>
                    )}
                    {notifications.map((n: Notification) => (
                      <div
                        key={n.id}
                        onClick={() => n.type !== "connection_request" && handleNotificationClick(n)}
                        className={`p-4 border-b border-edge-soft flex gap-3 transition-colors ${n.type !== "connection_request" ? "hover:bg-surface-2 cursor-pointer" : ""} ${!n.is_read ? "bg-primary-50/30" : ""}`}
                      >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${n.type === "connection_request" ? "bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400" : n.type === "connection_accepted" ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : n.type === "post_like" ? "bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400" : n.type === "post_reaction" ? "bg-pink-100 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400" : n.type === "dept_request" ? "bg-primary-100 text-primary-600" : n.type === "dept_accepted" ? "bg-teal-100 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400" : n.type === "badge_granted" ? "bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400" : "bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>
                          {n.type === "connection_request" && <UserPlus className="w-4 h-4" />}
                          {n.type === "connection_accepted" && <Check className="w-4 h-4" />}
                          {n.type === "post_like" && <ThumbsUp className="w-4 h-4" />}
                          {n.type === "post_reaction" && <Smile className="w-4 h-4" />}
                          {n.type === "new_perk" && <Award className="w-4 h-4" />}
                          {n.type === "dept_request" && <Building2 className="w-4 h-4" />}
                          {n.type === "dept_accepted" && <UserCheck className="w-4 h-4" />}
                          {n.type === "badge_granted" && <Trophy className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-fg-2 leading-snug">{n.message}</p>
                          <p className="text-2xs text-muted mt-1 font-medium">{new Date(n.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                          {n.type === "connection_request" && n.source_id && (
                            <div className="flex gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => { handleAccept(n.source_id!); markAllNotificationsAsRead(); }}
                                className="flex items-center gap-1 px-3 py-1 bg-primary-600 hover:bg-primary-700 text-white text-2xs font-bold uppercase tracking-widest rounded-lg transition-colors"
                              >
                                <Check className="w-3 h-3" /> Accept
                              </button>
                              <button
                                onClick={() => { handleDecline(n.source_id!); }}
                                className="flex items-center gap-1 px-3 py-1 bg-surface-3 hover:bg-edge text-fg-2 text-2xs font-bold uppercase tracking-widest rounded-lg transition-colors"
                              >
                                <X className="w-3 h-3" /> Decline
                              </button>
                            </div>
                          )}
                        </div>
                        {!n.is_read && <div className="w-2 h-2 bg-primary-500 rounded-full shrink-0 self-center" />}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
            >
              <LogOut className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              aria-label="My profile"
              className="ml-1 rounded-full transition-transform duration-200 hover:scale-105"
            >
              <Avatar src={profile?.avatar_url} name={profile?.full_name} size="md" />
            </button>
          </div>
          </div>
        </header>

        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6">
          {/* --- Left Sidebar (Nav) --- */}
          <aside className="lg:col-span-3 space-y-6 hidden lg:block">
            <nav aria-label="Sections" className="bg-surface rounded-2xl border border-edge p-3 shadow-sm select-none space-y-1 lg:sticky lg:top-[4.25rem]">
              <p className="eyebrow px-3 pb-1 pt-1">Feed</p>
              {appFeatures["news_feed"] !== false && (
                <>
                  <NavItem icon={<Newspaper className="w-5 h-5" />} label="News Feed" active={activeTab === "feed"} onClick={() => setActiveTab("feed")} expandable expanded={expandedMenus["news_feed"]} onToggleExpand={() => setExpandedMenus((prev) => ({ ...prev, news_feed: !prev.news_feed }))} />
                  {expandedMenus["news_feed"] && (
                    <div className="ml-5 border-l border-edge-soft pl-1 my-1 flex flex-col gap-0.5 animate-in fade-in slide-in-from-top-1 duration-200">
                      {appFeatures["recent_updates"] !== false && <NavItem isChild icon={<Clock className="w-4 h-4" />} label="Recent Updates" active={activeTab === "feed_recent"} onClick={() => setActiveTab("feed_recent")} />}
                      {appFeatures["popular_posts"] !== false && <NavItem isChild icon={<BarChart2 className="w-4 h-4" />} label="Popular Posts" active={activeTab === "feed_popular"} onClick={() => setActiveTab("feed_popular")} />}
                      {appFeatures["discover_posts"] !== false && <NavItem isChild icon={<Compass className="w-4 h-4" />} label="Discover Posts" active={activeTab === "feed_discover"} onClick={() => setActiveTab("feed_discover")} />}
                    </div>
                  )}
                </>
              )}
              {appFeatures["my_articles"] !== false && <NavItem icon={<FileText className="w-5 h-5" />} label="My Articles" active={activeTab === "my_articles"} onClick={() => setActiveTab("my_articles")} />}
              {appFeatures["saved_posts"] !== false && <NavItem icon={<Bookmark className="w-5 h-5" />} label="Saved Posts" active={activeTab === "saved_posts"} onClick={() => setActiveTab("saved_posts")} />}

              <p className="eyebrow px-3 pb-1 pt-4">Workspace</p>
              {appFeatures["people"] !== false && <NavItem icon={<User className="w-5 h-5" />} label="My Profile" active={activeTab === "profile"} onClick={() => setActiveTab("profile")} />}
              {appFeatures["departments"] !== false && <NavItem icon={<Users className="w-5 h-5" />} label="Departments" active={activeTab === "departments"} onClick={() => { setActiveTab("departments"); setSelectedDept(null); }} />}
              {appFeatures["wallet"] !== false && <NavItem icon={<Wallet className="w-5 h-5" />} label="Wallet" active={activeTab === "wallet"} onClick={() => setActiveTab("wallet")} />}

              {/* Unbuilt sections stay discoverable without cluttering the nav. */}
              <button
                type="button"
                onClick={() => setExpandedMenus((prev) => ({ ...prev, coming_soon: !prev.coming_soon }))}
                aria-expanded={!!expandedMenus["coming_soon"]}
                className="mt-4 flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left transition-colors hover:bg-surface-2"
              >
                <span className="eyebrow">Coming soon</span>
                <ChevronDown className={cn("h-3.5 w-3.5 text-muted transition-transform duration-200", expandedMenus["coming_soon"] && "rotate-180")} aria-hidden />
              </button>
              {expandedMenus["coming_soon"] && (
                <div className="animate-in fade-in slide-in-from-top-1 duration-200">
                  {appFeatures["memories"] !== false && <NavItem icon={<ImageIcon className="w-5 h-5" />} label="Memories" />}
                  {appFeatures["pages"] !== false && <NavItem icon={<Flag className="w-5 h-5" />} label="Pages" />}
                  {appFeatures["events"] !== false && <NavItem icon={<Calendar className="w-5 h-5" />} label="Events" />}
                  {appFeatures["watch"] !== false && <NavItem icon={<Tv className="w-5 h-5" />} label="Watch" />}
                  {appFeatures["blogs"] !== false && <NavItem icon={<Rss className="w-5 h-5" />} label="Blogs" />}
                  {appFeatures["marketplace"] !== false && <NavItem icon={<Store className="w-5 h-5" />} label="Marketplace" />}
                  {appFeatures["funding"] !== false && <NavItem icon={<BadgeDollarSign className="w-5 h-5" />} label="Funding" />}
                  {appFeatures["jobs"] !== false && <NavItem icon={<Briefcase className="w-5 h-5" />} label="Jobs" />}
                  {appFeatures["movies"] !== false && <NavItem icon={<Film className="w-5 h-5" />} label="Movies" />}
                </div>
              )}
            </nav>

            <div className="bg-brand-gradient rounded-2xl p-6 text-white shadow-lg overflow-hidden relative">
              <div className="relative z-10">
                <p className="text-primary-100 text-sm opacity-80 mb-1">Coin Balance</p>
                <h3 className="text-3xl font-semibold mb-4 font-mono">¢{balance.toLocaleString()}</h3>
                <button onClick={() => setActiveTab("wallet")} className="w-full bg-surface/20 hover:bg-surface/30 backdrop-blur-md text-white py-2 rounded-xl text-sm font-medium transition-all">View History</button>
              </div>
              <div className="absolute -right-4 -bottom-4 opacity-20 transform rotate-12"><Trophy className="w-32 h-32" /></div>
            </div>
          </aside>

          {/* --- Main Content --- */}
          <main className="lg:col-span-6 space-y-6">
            {(activeTab === "feed" || activeTab === "feed_recent" || activeTab === "feed_popular" || activeTab === "feed_discover" || activeTab === "saved_posts" || activeTab === "my_articles") && <NewsFeed />}
            {activeTab === "profile" && <ProfileSection />}
            {activeTab === "departments" && <DepartmentsSection />}
            {activeTab === "wallet" && <WalletSection />}
          </main>

          {/* --- Right Sidebar (Widgets) --- */}
          <aside className="lg:col-span-3 space-y-6">
            <WalletWidget />
            <OfficePerksWidget />

            {/* Employee Exchange */}
            <div className="bg-surface rounded-2xl border border-edge overflow-hidden shadow-sm">
              <div className="p-5 border-t border-edge-soft bg-canvas/30">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="font-semibold text-fg text-sm">Employee Exchange</h3>
                    <p className="text-2xs text-muted font-semibold uppercase tracking-widest">User-posted Items</p>
                  </div>
                  <button onClick={() => setIsListExchangeItemModalOpen(true)} className="flex items-center gap-1 text-2xs font-bold text-canvas bg-fg px-3 py-1.5 rounded-lg hover:bg-fg/90 transition-colors uppercase tracking-widest">
                    <Plus className="w-2.5 h-2.5" /> LIST ITEM
                  </button>
                </div>
                <div className="space-y-3">
                  {exchangeItems.length === 0 && (
                    <div className="text-center py-4 border-2 border-dashed border-edge rounded-2xl">
                      <p className="text-2xs text-muted font-semibold uppercase tracking-widest italic">No global items listed.</p>
                    </div>
                  )}
                  {exchangeItems.map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between p-2 bg-surface rounded-xl shadow-sm border border-edge-soft">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 bg-surface-2 rounded flex items-center justify-center shrink-0 overflow-hidden">
                          {item.image_url ? (
                            <img src={item.image_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            contentTypeIcon(item.content?.content_type, "w-4 h-4")
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-2xs font-semibold text-fg truncate">{item.name}</p>
                          <p className="text-2xs text-muted truncate">by {item.seller?.full_name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-2xs font-bold text-primary-600">{item.price} ¢</span>
                        {item.seller_id === user?.id ? (
                          <span className="text-2xs font-bold text-muted uppercase tracking-widest px-2 py-1">Yours</span>
                        ) : (
                          <button
                            onClick={() => handleBuyExchangeItem(item)}
                            disabled={isBuyingItem === item.id}
                            className="text-2xs font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50 px-2.5 py-1 rounded-lg uppercase tracking-widest transition-colors"
                          >
                            {isBuyingItem === item.id ? "…" : "Buy"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <NetworkWidget />
          </aside>
        </div>

        <MobileTabBar />

        {/* Modals */}
        <ShareModal />
        <ProfileModal />
        <SendCoinsModal />
        <ListExchangeItemModal />
        <PostImageModal />
      </div>
    </DashboardContext.Provider>
  );
}
