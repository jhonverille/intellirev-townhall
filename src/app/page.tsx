"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart2, Bookmark, LogOut, Newspaper, Search, ShieldCheck, User, Users, Wallet } from "lucide-react";
import type { User as SupabaseUser } from "@supabase/supabase-js";

import { DashboardContext, type ActiveTab, type DashboardContextValue, type ProfileForm } from "@/context/DashboardContext";
import { supabase } from "@/lib/supabase";
import { failed, notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { COMMENT_SELECT, CONNECTION_SELECT, DEPARTMENT_SELECT, POST_SELECT, PROFILE_FIELDS } from "@/lib/queries";
import type {
  Comment, Connection, Department, DepartmentMember, InventoryItem, LedgerLog, Notification, Perk, Post, Profile,
  ReactionSummary, UserBadge,
} from "@/types";

import { GlobalSearch } from "@/components/GlobalSearch";
import { MobileTabBar } from "@/components/MobileTabBar";
import { NavItem } from "@/components/NavItem";
import { NotificationsMenu } from "@/components/NotificationsMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar } from "@/components/ui/Avatar";
import { PostSkeleton } from "@/components/ui/Skeleton";
import { DepartmentsSection } from "@/components/sections/DepartmentsSection";
import { NewsFeed } from "@/components/sections/NewsFeed";
import { ProfileSection } from "@/components/sections/ProfileSection";
import { WalletSection } from "@/components/sections/WalletSection";
import { LeaderboardWidget } from "@/components/widgets/LeaderboardWidget";
import { NetworkWidget } from "@/components/widgets/NetworkWidget";
import { OfficePerksWidget } from "@/components/widgets/OfficePerksWidget";
import { WalletWidget } from "@/components/widgets/WalletWidget";
import { PerkModal } from "@/components/modals/PerkModal";
import { PostModal } from "@/components/modals/PostModal";
import { ProfileModal } from "@/components/modals/ProfileModal";
import { SendCoinsModal } from "@/components/modals/SendCoinsModal";
import { ShareModal } from "@/components/modals/ShareModal";

const PAGE_SIZE = 10;
const PERKS_PAGE_SIZE = 4;

// The query behind each feed tab. Page 0 and "Load more" must use the same one, so `posts` is
// reloaded whenever the active tab's query changes.
type FeedQuery = "latest" | "popular" | "saved";
const FEED_QUERIES: Partial<Record<ActiveTab, FeedQuery>> = { feed: "latest", feed_popular: "popular", saved_posts: "saved" };

// The menu switch behind each tab, in the order they are tried when the wanted tab is switched off.
// Your own profile has none: it is also where the password is changed.
const TAB_FEATURES: Partial<Record<ActiveTab, string>> = {
  feed: "news_feed", feed_popular: "popular_posts", saved_posts: "saved_posts", departments: "departments", wallet: "wallet",
};

function withId(set: Set<string>, id: string, present: boolean) {
  const next = new Set(set);
  if (present) next.add(id);
  else next.delete(id);
  return next;
}

const perksPageQuery = (page: number) =>
  // Stickers are free reactions, picked from the post itself, so they are not listed as perks.
  supabase.from("internal_content").select("*").neq("content_type", "sticker")
    .order("created_at", { ascending: false }).order("id")
    .range(page * PERKS_PAGE_SIZE, (page + 1) * PERKS_PAGE_SIZE - 1);

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [allUsers, setAllUsers] = useState<Profile[]>([]);
  const [chosenTab, setActiveTab] = useState<ActiveTab>("feed");
  const [appFeatures, setAppFeatures] = useState<Record<string, boolean> | null>(null); // null until loaded
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  // Feed
  const [posts, setPosts] = useState<Post[]>([]);
  const [feedQuery, setFeedQuery] = useState<FeedQuery | null>(null);
  const [isFeedLoading, setIsFeedLoading] = useState(true);
  const [hasFeedFailed, setHasFeedFailed] = useState(false);
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [isLoadingMorePosts, setIsLoadingMorePosts] = useState(false);
  const [newPostContent, setNewPostContent] = useState("");
  const [newPostImage, setNewPostImage] = useState<File | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [shareModalPost, setShareModalPost] = useState<Post | null>(null);
  const [viewPost, setViewPost] = useState<Post | null>(null);

  // Comments
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [likedCommentIds, setLikedCommentIds] = useState<Set<string>>(new Set());

  // Sticker reactions
  const [myReactions, setMyReactions] = useState<Record<string, string[]>>({});
  const [postReactions, setPostReactions] = useState<Record<string, ReactionSummary[]>>({});
  const [stickerCatalog, setStickerCatalog] = useState<Perk[]>([]);
  const [isReacting, setIsReacting] = useState<string | null>(null);

  // Profile and network
  const [profileForm, setProfileForm] = useState<ProfileForm | null>(null);
  const [myBadges, setMyBadges] = useState<UserBadge[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);

  // Perks and wallet
  const [perks, setPerks] = useState<Perk[]>([]);
  const [perksPage, setPerksPage] = useState(0);
  const [hasMorePerks, setHasMorePerks] = useState(false);
  const [isLoadingMorePerks, setIsLoadingMorePerks] = useState(false);
  const [myInventory, setMyInventory] = useState<InventoryItem[]>([]);
  const [perkLinks, setPerkLinks] = useState<Record<string, string>>({});
  const [selectedPerk, setSelectedPerk] = useState<Perk | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [transactions, setTransactions] = useState<LedgerLog[]>([]);
  const [isSendCoinsModalOpen, setIsSendCoinsModalOpen] = useState(false);

  // Departments
  const [departments, setDepartments] = useState<Department[]>([]);
  const [myDeptRows, setMyDeptRows] = useState<DepartmentMember[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [deptMembers, setDeptMembers] = useState<DepartmentMember[]>([]);
  const [isDeptLoading, setIsDeptLoading] = useState(false);

  const [notifications, setNotifications] = useState<Notification[]>([]);

  const myMembership = useMemo(() => myDeptRows.find((m) => m.status === "accepted") ?? null, [myDeptRows]);
  const myPendingDeptRequest = useMemo(() => myDeptRows.find((m) => m.status === "pending") ?? null, [myDeptRows]);

  const isOn = (feature: string) => appFeatures?.[feature] !== false;
  const isTabOn = (tab: ActiveTab) => { const feature = TAB_FEATURES[tab]; return !feature || isOn(feature); };
  const activeTab = isTabOn(chosenTab) ? chosenTab : (Object.keys(TAB_FEATURES) as ActiveTab[]).find(isTabOn) ?? "profile";

  // =========================== Loading ===========================

  useEffect(() => {
    // Fires on load, but also each time the browser tab is reopened. Keeping the same user object
    // then means nothing is reloaded, and nothing being typed is lost.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setUser((prev) => (prev?.id === session.user.id ? prev : session.user));
      else router.push("/login");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  const refreshProfile = async (uid: string) => {
    const { data, error } = await supabase.from("profiles").select(PROFILE_FIELDS).eq("id", uid).single();
    if (!failed("load your profile", error)) setProfile(data as Profile);
  };

  const refreshNotifications = async (uid: string) => {
    const { data, error } = await supabase.from("notifications").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(20);
    if (error) console.error("notifications:", error.message);
    else setNotifications(data as Notification[]);
  };

  const refreshConnections = async (uid: string) => {
    const { data, error } = await supabase.from("connections").select(CONNECTION_SELECT).or(`requester_id.eq.${uid},recipient_id.eq.${uid}`);
    if (!failed("load your network", error)) setConnections(data as Connection[]);
  };

  const refreshDepartments = async (uid: string) => {
    const [depts, mine] = await Promise.all([
      supabase.from("departments").select(DEPARTMENT_SELECT).eq("is_active", true).order("name"),
      supabase.from("department_members").select("*, department:departments(*)").eq("user_id", uid),
    ]);
    if (failed("load departments", depts.error ?? mine.error)) return;
    setDepartments(depts.data as Department[]);
    setMyDeptRows(mine.data as DepartmentMember[]);
  };

  /** Balance, history and owned perks: everything a purchase or transfer changes. */
  const refreshWallet = async (uid: string) => {
    const [, ledger, inventory, links] = await Promise.all([
      refreshProfile(uid),
      supabase.from("ledger").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
      supabase.from("user_inventory").select("*, content:internal_content(*)").eq("user_id", uid),
      // An employee can only read the links of perks they own; an admin can read all of them.
      supabase.from("perk_links").select("content_id, url"),
    ]);
    if (failed("load your wallet", ledger.error ?? inventory.error ?? links.error)) return;
    setTransactions(ledger.data as LedgerLog[]);
    setMyInventory(inventory.data as InventoryItem[]);
    setPerkLinks(Object.fromEntries(links.data!.map((l) => [l.content_id, l.url])));
  };

  const refreshBadges = async (uid: string) => {
    const { data, error } = await supabase.from("user_badges").select("*, badge:badges(*)").eq("user_id", uid).is("revoked_at", null).order("granted_at", { ascending: false });
    if (!failed("load your badges", error)) setMyBadges(data as UserBadge[]);
  };

  const refreshPeople = async (uid: string) => {
    const { data, error } = await supabase.from("profiles").select(PROFILE_FIELDS).neq("id", uid).eq("is_active", true).order("full_name");
    if (!failed("load your colleagues", error)) setAllUsers(data as Profile[]);
  };

  /** Everything that other people can change while this page is open, apart from the posts. */
  const refreshShared = (uid: string) => Promise.all([
    refreshNotifications(uid), refreshConnections(uid), refreshDepartments(uid), refreshWallet(uid), refreshBadges(uid), refreshPeople(uid),
  ]);

  const loadFeatures = async () => {
    const { data, error } = await supabase.from("platform_features").select("key, is_active");
    failed("load the menu", error);
    setAppFeatures(Object.fromEntries((data ?? []).map((f) => [f.key, f.is_active])));
  };

  const loadDashboard = async (uid: string) => {
    const [saves, likes, commentLikes, reactions, stickers, firstPerks] = await Promise.all([
      supabase.from("post_saves").select("post_id").eq("user_id", uid),
      supabase.from("post_likes").select("post_id").eq("user_id", uid),
      supabase.from("comment_likes").select("comment_id").eq("user_id", uid),
      supabase.from("post_reactions").select("post_id, content_id").eq("user_id", uid),
      supabase.from("internal_content").select("*").eq("content_type", "sticker").order("title"),
      perksPageQuery(0),
      refreshShared(uid),
    ]);
    const problem = [saves, likes, commentLikes, reactions, stickers, firstPerks].find((r) => r.error);
    failed("load everything on this page", problem?.error);

    if (saves.data) setSavedPostIds(new Set(saves.data.map((s) => s.post_id)));
    if (likes.data) setLikedPostIds(new Set(likes.data.map((l) => l.post_id)));
    if (commentLikes.data) setLikedCommentIds(new Set(commentLikes.data.map((l) => l.comment_id)));
    if (reactions.data) {
      const mine: Record<string, string[]> = {};
      for (const r of reactions.data) if (r.content_id) (mine[r.post_id] ||= []).push(r.content_id);
      setMyReactions(mine);
    }
    if (stickers.data) setStickerCatalog(stickers.data as Perk[]);
    if (firstPerks.data) {
      setPerks(firstPerks.data as Perk[]);
      setHasMorePerks(firstPerks.data.length === PERKS_PAGE_SIZE);
    }
    setIsDataLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    loadFeatures();
    loadDashboard(user.id);

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, ({ new: row }) => {
        const n = row as Notification;
        setNotifications((prev) => (prev.some((p) => p.id === n.id) ? prev : [n, ...prev].slice(0, 20)));
        if (n.type === "transfer") refreshWallet(user.id);
        if (n.type.startsWith("connection_")) refreshConnections(user.id);
        if (n.type === "dept_accepted") { refreshDepartments(user.id); refreshProfile(user.id); }
        if (n.type === "badge_granted") refreshBadges(user.id);
      })
      .subscribe();

    // Catches up on anything missed while the browser tab was asleep or the network was down.
    const catchUp = () => { if (document.visibilityState === "visible" && navigator.onLine) refreshShared(user.id); };
    document.addEventListener("visibilitychange", catchUp);
    window.addEventListener("online", catchUp);
    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener("visibilitychange", catchUp);
      window.removeEventListener("online", catchUp);
    };
    // Runs once per signed-in user; the loaders are recreated every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // =========================== Feed ===========================

  /** Loads reaction counts for a batch of posts and merges them in, so earlier pages keep theirs. */
  const fetchReactionSummaries = async (postIds: string[]) => {
    if (postIds.length === 0) return;
    const { data, error } = await supabase.rpc("get_post_reaction_summary", { p_post_ids: postIds });
    if (error) { console.error("reactions:", error.message); return; }
    const next: Record<string, ReactionSummary[]> = Object.fromEntries(postIds.map((id) => [id, []]));
    for (const row of data as (ReactionSummary & { post_id: string })[]) {
      // Reactions from before a sticker's art was replaced come as a row of their own.
      const same = row.content_id && next[row.post_id].find((r) => r.content_id === row.content_id);
      if (same) same.reaction_count += Number(row.reaction_count);
      else next[row.post_id].push({ ...row, reaction_count: Number(row.reaction_count) });
    }
    setPostReactions((prev) => ({ ...prev, ...next }));
  };

  const fetchPosts = async (q: FeedQuery, from: number): Promise<Post[] | null> => {
    let query = supabase.from("posts").select(q === "saved" ? `${POST_SELECT}, post_saves!inner(user_id)` : POST_SELECT);
    if (q === "saved") query = query.eq("post_saves.user_id", user!.id);
    if (q === "popular") query = query.order("likes_count", { ascending: false });
    // The id settles the order of posts made at the same moment.
    const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + PAGE_SIZE - 1);
    return failed("load posts", error) ? null : (data as unknown as Post[]);
  };

  // Ignores responses for a tab the person has already left.
  const feedRequestRef = useRef(0);

  useEffect(() => {
    const q = FEED_QUERIES[activeTab];
    if (!user || !q || q === feedQuery) return;
    const requestId = ++feedRequestRef.current;
    setFeedQuery(q);
    setPosts([]);
    setHasMorePosts(false);
    setHasFeedFailed(false);
    setIsFeedLoading(true);
    (async () => {
      const data = await fetchPosts(q, 0);
      if (requestId !== feedRequestRef.current) return;
      setIsFeedLoading(false);
      setHasFeedFailed(!data);
      if (!data) return;
      setPosts(data);
      setHasMorePosts(data.length === PAGE_SIZE);
      await fetchReactionSummaries(data.map((p) => p.id));
    })();
    // Reload only when the tab's query changes; fetchPosts is recreated every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, user, feedQuery]);

  /** Choosing the tab that is already open loads its posts again. */
  const openTab = (tab: ActiveTab) => {
    if (tab === activeTab) setFeedQuery(null);
    setActiveTab(tab);
  };

  /** A new post or share goes on top of the feed; the other tabs have their own order. */
  const addToFeed = (post: Post) => { if (feedQuery === "latest") setPosts((prev) => [post, ...prev]); };

  const loadMorePosts = async () => {
    if (isLoadingMorePosts || !hasMorePosts || !feedQuery) return;
    setIsLoadingMorePosts(true);
    const requestId = feedRequestRef.current;
    // Counting what is still there, not pages, so a deleted post or removed bookmark skips nothing.
    const loaded = feedQuery === "saved" ? posts.filter((p) => savedPostIds.has(p.id)) : posts;
    const data = await fetchPosts(feedQuery, loaded.length);
    if (data && requestId === feedRequestRef.current) {
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...data.filter((p) => !seen.has(p.id))];
      });
      setHasMorePosts(data.length === PAGE_SIZE);
      await fetchReactionSummaries(data.map((p) => p.id));
    }
    setIsLoadingMorePosts(false);
  };

  /** Applies a change to a post wherever it is shown: in the feed and in the open dialog. */
  const patchPost = (postId: string, change: (p: Post) => Partial<Post>) => {
    const apply = (p: Post): Post => (p.id === postId ? { ...p, ...change(p) } : p);
    setPosts((prev) => prev.map(apply));
    setViewPost((prev) => prev && apply(prev));
  };

  // Drops a second click on the same control while the first is still being saved.
  const inFlight = useRef(new Set<string>());
  const once = async (key: string, run: () => Promise<void>) => {
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    try { await run(); } finally { inFlight.current.delete(key); }
  };

  const openPostById = async (postId: string) => {
    const { data, error } = await supabase.from("posts").select(POST_SELECT).eq("id", postId).maybeSingle();
    if (failed("open that post", error)) return;
    if (!data) { notify("That post has been deleted.", "info"); return; }
    setViewPost(data as unknown as Post);
    fetchReactionSummaries([postId]);
  };

  const handleCreatePost = async () => {
    if (isPosting || (!newPostContent.trim() && !newPostImage)) return;
    setIsPosting(true);
    try {
      let image_url: string | null = null;
      if (newPostImage) {
        const path = `${user!.id}/${crypto.randomUUID()}.${newPostImage.name.split(".").pop()}`;
        const { error } = await supabase.storage.from("post_images").upload(path, newPostImage);
        if (failed("upload your image, so nothing was posted", error)) return;
        image_url = supabase.storage.from("post_images").getPublicUrl(path).data.publicUrl;
      }
      const { data, error } = await supabase.from("posts")
        .insert({ author_id: user!.id, content: newPostContent.trim() || null, image_url })
        .select(POST_SELECT).single();
      if (failed("post your update", error)) return;
      addToFeed(data as unknown as Post);
      setNewPostContent("");
      setNewPostImage(null);
    } finally {
      setIsPosting(false);
    }
  };

  const handleEditPost = async (post: Post, text: string) => {
    const change = post.is_share ? { share_comment: text || null } : { content: text };
    const { error } = await supabase.from("posts").update(change).eq("id", post.id);
    if (failed("save your changes", error)) return false;
    patchPost(post.id, () => change);
    return true;
  };

  const handleDeletePost = async (post: Post) => {
    const { data, error } = await supabase.from("posts").delete().eq("id", post.id).select("id");
    if (failed("delete the post", error)) return;
    if (!data?.length) { notify("Couldn’t delete the post: it is not yours, or it is already gone.", "error"); return; }
    setPosts((prev) => prev.filter((p) => p.id !== post.id).map((p) => (p.shared_post_id === post.id ? { ...p, shared_post_id: null, shared_post: null } : p)));
    setViewPost((prev) => (prev?.id === post.id ? null : prev));
    const path = post.image_url?.split("/post_images/")[1];
    if (path) {
      const removed = await supabase.storage.from("post_images").remove([decodeURIComponent(path)]);
      if (removed.error || !removed.data?.length) notify("The post is deleted, but its picture could not be removed from storage.", "error");
    }
  };

  const handleShare = async (post: Post, comment: string) => {
    // Sharing a share points at the original; the database enforces the same.
    const originalId = post.shared_post_id ?? post.id;
    const { data, error } = await supabase.from("posts")
      .insert({ author_id: user!.id, shared_post_id: originalId, share_comment: comment || null })
      .select(POST_SELECT).single();
    if (failed("share the post", error)) return false;
    addToFeed(data as unknown as Post);
    notify("Shared to the news feed.");
    // Counts each person once per post, so a repeat share is not an error.
    const counted = await supabase.from("post_shares").upsert({ user_id: user!.id, post_id: originalId }, { onConflict: "post_id,user_id", ignoreDuplicates: true }).select("id");
    if (counted.error) console.error("share count:", counted.error.message);
    if (counted.data?.length) patchPost(originalId, (p) => ({ shares_count: (p.shares_count || 0) + 1 }));
    return true;
  };

  const handleLike = (postId: string) => once(`like-${postId}`, async () => {
    const liked = likedPostIds.has(postId);
    const { error } = liked
      ? await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", user!.id)
      : await supabase.from("post_likes").insert({ user_id: user!.id, post_id: postId });
    if (failed("save your like", error)) return;
    setLikedPostIds((prev) => withId(prev, postId, !liked));
    patchPost(postId, (p) => ({ likes_count: Math.max(0, p.likes_count + (liked ? -1 : 1)) }));
  });

  const handleToggleSave = (postId: string) => once(`save-${postId}`, async () => {
    const saved = savedPostIds.has(postId);
    const { error } = saved
      ? await supabase.from("post_saves").delete().eq("post_id", postId).eq("user_id", user!.id)
      : await supabase.from("post_saves").insert({ user_id: user!.id, post_id: postId });
    if (!failed(saved ? "remove the bookmark" : "save the post", error)) setSavedPostIds((prev) => withId(prev, postId, !saved));
  });

  const handleReact = (postId: string, sticker: Perk) => once(`react-${postId}`, async () => {
    const already = (myReactions[postId] ?? []).includes(sticker.id);
    setIsReacting(postId);
    const { error } = already
      ? await supabase.from("post_reactions").delete().eq("post_id", postId).eq("user_id", user!.id).eq("content_id", sticker.id)
      : await supabase.rpc("react_to_post", { p_post_id: postId, p_content_id: sticker.id });
    if (!failed("update your reaction", error)) {
      setMyReactions((prev) => {
        const others = (prev[postId] ?? []).filter((id) => id !== sticker.id);
        return { ...prev, [postId]: already ? others : [...others, sticker.id] };
      });
      await fetchReactionSummaries([postId]);
    }
    setIsReacting(null);
  });

  // =========================== Comments ===========================

  const loadComments = async (postId: string) => {
    const { data, error } = await supabase.from("post_comments").select(COMMENT_SELECT).eq("post_id", postId).order("created_at");
    if (failed("load the comments", error)) return;
    const all = data as Comment[];
    const threads = all.filter((c) => !c.parent_id).map((c) => ({ ...c, replies: all.filter((r) => r.parent_id === c.id) }));
    setComments((prev) => ({ ...prev, [postId]: threads }));
  };

  const handlePostComment = async (postId: string, parentCommentId?: string) => {
    const key = parentCommentId ?? postId;
    const content = commentInputs[key]?.trim();
    if (!content) return false;
    let posted = false;
    await once(`comment-${key}`, async () => {
      const { data, error } = await supabase.from("post_comments")
        .insert({ post_id: postId, user_id: user!.id, content, parent_id: parentCommentId ?? null })
        .select(COMMENT_SELECT).single();
      if (failed("post your comment", error)) return;
      const added = data as Comment;
      // If the comments never loaded, get them all, not just this one.
      if (!comments[postId]) await loadComments(postId);
      else setComments((prev) => {
        const threads = prev[postId] ?? [];
        return {
          ...prev,
          [postId]: parentCommentId
            ? threads.map((c) => (c.id === parentCommentId ? { ...c, replies: [...(c.replies ?? []), added] } : c))
            : [...threads, { ...added, replies: [] }],
        };
      });
      setCommentInputs((prev) => ({ ...prev, [key]: "" }));
      patchPost(postId, (p) => ({ comments_count: (p.comments_count || 0) + 1 }));
      posted = true;
    });
    return posted;
  };

  const handleDeleteComment = async (comment: Comment) => {
    const { data, error } = await supabase.from("post_comments").delete().eq("id", comment.id).select("id");
    if (failed("delete the comment", error)) return;
    if (!data?.length) { notify("Couldn’t delete the comment: it is not yours, or it is already gone.", "error"); return; }
    setComments((prev) => ({
      ...prev,
      [comment.post_id]: (prev[comment.post_id] ?? [])
        .filter((c) => c.id !== comment.id)
        .map((c) => ({ ...c, replies: c.replies?.filter((r) => r.id !== comment.id) })),
    }));
    // Replies go with the comment they answer.
    patchPost(comment.post_id, (p) => ({ comments_count: Math.max(0, (p.comments_count || 0) - 1 - (comment.replies?.length ?? 0)) }));
  };

  const handleCommentLike = (commentId: string, postId: string) => once(`comment-like-${commentId}`, async () => {
    const liked = likedCommentIds.has(commentId);
    const { error } = liked
      ? await supabase.from("comment_likes").delete().eq("comment_id", commentId).eq("user_id", user!.id)
      : await supabase.from("comment_likes").insert({ user_id: user!.id, comment_id: commentId });
    if (failed("save your like", error)) return;
    setLikedCommentIds((prev) => withId(prev, commentId, !liked));
    const bump = (c: Comment): Comment => ({
      ...c,
      likes_count: c.id === commentId ? Math.max(0, (c.likes_count || 0) + (liked ? -1 : 1)) : c.likes_count,
      replies: c.replies?.map(bump),
    });
    setComments((prev) => ({ ...prev, [postId]: (prev[postId] ?? []).map(bump) }));
  });

  // =========================== Profile and network ===========================

  const handleUpdateProfile = async () => {
    if (!profileForm) return;
    const { error } = await supabase.from("profiles").update(profileForm).eq("id", user!.id);
    if (failed("save your profile", error)) return;
    notify("Profile updated.");
    setProfileForm(null);
    await refreshProfile(user!.id);
  };

  /** Pick which badge shows next to your name everywhere. Pass null to clear it. */
  const handleSetFeaturedBadge = async (badgeId: string | null) => {
    const { error } = await supabase.rpc("set_featured_badge", { p_badge_id: badgeId });
    if (!failed("change your featured badge", error)) await refreshProfile(user!.id);
  };

  const handleAvatarUpload = async (file: File) => {
    const path = `${user!.id}/avatar.${file.name.split(".").pop()}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (failed("upload your photo", uploadError)) return;
    // The file keeps its name, so the version makes browsers fetch the new one.
    const avatar_url = `${supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    const { error } = await supabase.from("profiles").update({ avatar_url }).eq("id", user!.id);
    if (!failed("save your photo", error)) await refreshProfile(user!.id);
  };

  const handleConnect = (colleagueId: string) => once(`connect-${colleagueId}`, async () => {
    const { data, error } = await supabase.from("connections").insert({ requester_id: user!.id, recipient_id: colleagueId }).select(CONNECTION_SELECT).single();
    if (failed("send the connection request", error)) return;
    setConnections((prev) => [...prev, data as Connection]);
    notify("Connection request sent.");
  });

  // The database removes the matching notification once a request is answered.
  const forgetRequest = (connId: string) => setNotifications((prev) => prev.filter((n) => !(n.type === "connection_request" && n.source_id === connId)));

  const handleAccept = (connId: string) => once(`accept-${connId}`, async () => {
    const { data, error } = await supabase.from("connections").update({ status: "accepted" }).eq("id", connId).select(CONNECTION_SELECT).single();
    if (failed("accept the request", error)) return;
    setConnections((prev) => [...prev.filter((c) => c.id !== connId), data as Connection]);
    forgetRequest(connId);
  });

  const handleRemoveConnection = async (connId: string, action: string) => {
    const { error } = await supabase.from("connections").delete().eq("id", connId);
    if (failed(action, error)) return;
    setConnections((prev) => prev.filter((c) => c.id !== connId));
    forgetRequest(connId);
  };

  // =========================== Perks and wallet ===========================

  const loadMorePerks = async () => {
    if (isLoadingMorePerks || !hasMorePerks) return;
    setIsLoadingMorePerks(true);
    const { data, error } = await perksPageQuery(perksPage + 1);
    if (!failed("load more perks", error)) {
      setPerks((prev) => [...prev, ...(data as Perk[])]);
      setPerksPage(perksPage + 1);
      setHasMorePerks(data!.length === PERKS_PAGE_SIZE);
    }
    setIsLoadingMorePerks(false);
  };

  const handlePurchase = (perk: Perk) => once("purchase", async () => {
    setIsPurchasing(true);
    const { error } = await supabase.rpc("purchase_perk", { p_perk_id: perk.id });
    if (!failed("unlock this perk", error)) {
      await refreshWallet(user!.id);
      notify(`You unlocked ${perk.title}.`);
    }
    setIsPurchasing(false);
  });

  const handleSendCoins = async (recipientId: string, amount: number, note: string) => {
    const { error } = await supabase.rpc("transfer_coins", { p_recipient_id: recipientId, p_amount: amount, p_note: note });
    if (failed("send the coins", error)) return false;
    notify("Coins sent.");
    setIsSendCoinsModalOpen(false);
    await Promise.all([refreshWallet(user!.id), refreshPeople(user!.id)]);
    return true;
  };

  // =========================== Departments ===========================

  // Ignores members that arrive after another department was opened.
  const openDeptRef = useRef<string | null>(null);

  const fetchDeptMembers = async (deptId: string) => {
    const { data, error } = await supabase.from("department_members").select(`*, user:profiles(${PROFILE_FIELDS})`).eq("department_id", deptId).order("role");
    if (openDeptRef.current === deptId && !failed("load the members", error)) setDeptMembers(data as DepartmentMember[]);
  };

  const handleOpenDept = async (deptId: string | null) => {
    setActiveTab("departments");
    setSelectedDeptId(deptId);
    openDeptRef.current = deptId;
    setDeptMembers([]);
    // Someone may have been approved, moved or removed since the page was opened.
    const refreshed = refreshDepartments(user!.id);
    if (!deptId) return;
    setIsDeptLoading(true);
    await Promise.all([refreshed, fetchDeptMembers(deptId)]);
    if (openDeptRef.current === deptId) setIsDeptLoading(false);
  };

  // A change of membership also changes the department on the profile and possibly its head.
  const refreshAfterDeptChange = () => Promise.all([
    refreshDepartments(user!.id),
    refreshProfile(user!.id),
    refreshNotifications(user!.id),
    selectedDeptId ? fetchDeptMembers(selectedDeptId) : null,
  ]);

  const handleJoinRequest = async (deptId: string) => {
    const { error } = await supabase.from("department_members").insert({ department_id: deptId, user_id: user!.id, status: "pending" });
    if (failed("send your request", error)) return;
    notify("Request sent. You’ll get a notification when it’s approved.");
    await refreshAfterDeptChange();
  };

  const handleLeaveDept = async () => {
    const mine = myMembership ?? myPendingDeptRequest;
    if (!mine || !confirm(myMembership ? "Leave this department?" : "Withdraw your request to join?")) return;
    const { error } = await supabase.from("department_members").delete().eq("id", mine.id);
    if (!failed(myMembership ? "leave the department" : "withdraw your request", error)) await refreshAfterDeptChange();
  };

  const handleApproveMember = async (memberId: string) => {
    const { error } = await supabase.from("department_members").update({ status: "accepted" }).eq("id", memberId);
    if (!failed("approve the request", error)) await refreshAfterDeptChange();
  };

  const handleRemoveMember = async (member: DepartmentMember) => {
    const pending = member.status === "pending";
    const name = member.user?.full_name ?? "this person";
    if (!confirm(pending ? `Decline the request from ${name}?` : `Remove ${name} from the department?`)) return;
    const { error } = await supabase.from("department_members").delete().eq("id", member.id);
    if (!failed(pending ? "decline the request" : "remove the member", error)) await refreshAfterDeptChange();
  };

  // =========================== Notifications ===========================

  const markAllNotificationsAsRead = async () => {
    const { error } = await supabase.from("notifications").update({ is_read: true }).eq("user_id", user!.id).eq("is_read", false);
    if (!failed("mark your notifications as read", error)) setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const handleNotificationClick = async (n: Notification) => {
    if (!n.is_read) {
      const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", n.id);
      if (error) console.error("mark as read:", error.message);
      else setNotifications((prev) => prev.map((p) => (p.id === n.id ? { ...p, is_read: true } : p)));
    }
    switch (n.type) {
      case "post_like":
      case "post_comment":
      case "post_reaction":
        if (n.source_id) await openPostById(n.source_id);
        break;
      case "new_perk": {
        const { data, error } = await supabase.from("internal_content").select("*").eq("id", n.source_id ?? "").maybeSingle();
        if (failed("open that perk", error)) break;
        if (data) setSelectedPerk(data as Perk);
        else notify("That perk is no longer available.", "info");
        break;
      }
      case "transfer":
        setActiveTab("wallet");
        await refreshWallet(user!.id);
        break;
      case "dept_request": {
        const { data, error } = await supabase.from("department_members").select("department_id").eq("id", n.source_id ?? "").maybeSingle();
        if (!failed("open that request", error)) await handleOpenDept(data?.department_id ?? null);
        break;
      }
      case "dept_accepted":
        await handleOpenDept(null);
        break;
      case "signup_request":
        router.push("/admin");
        break;
      default: // connection_accepted, badge_granted
        setActiveTab("profile");
    }
  };

  // Only this browser; the person may still be signed in on their phone.
  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (!failed("log you out", error)) router.push("/login");
  };

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas" role="status" aria-label="Loading Townhall">
        <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-xl bg-primary-600 text-xl font-semibold text-white shadow-md">T</div>
        <p className="text-sm text-muted">Loading your workspace…</p>
      </div>
    );
  }

  const contextValue: DashboardContextValue = {
    user, profile, isAdmin: profile?.role === "admin", balance: Number(profile?.balance ?? 0), allUsers,
    activeTab, setActiveTab: openTab, isOn, isDataLoading, handleLogout,
    posts, isFeedLoading, hasFeedFailed, hasMorePosts, isLoadingMorePosts, loadMorePosts,
    newPostContent, setNewPostContent, newPostImage, setNewPostImage, isPosting, handleCreatePost,
    handleEditPost, handleShare, handleDeletePost, savedPostIds, handleToggleSave, likedPostIds, handleLike,
    shareModalPost, setShareModalPost, viewPost, setViewPost, openPostById,
    comments, loadComments, commentInputs, setCommentInputs, handlePostComment, handleDeleteComment, likedCommentIds, handleCommentLike,
    myReactions, postReactions, stickerCatalog, isReacting, handleReact,
    profileForm, setProfileForm, handleUpdateProfile, handleAvatarUpload, myBadges, handleSetFeaturedBadge,
    connections, selectedProfile, setSelectedProfile, handleConnect, handleAccept, handleRemoveConnection,
    perks, hasMorePerks, isLoadingMorePerks, loadMorePerks, myInventory, perkLinks, selectedPerk, setSelectedPerk,
    isPurchasing, handlePurchase, transactions, isSendCoinsModalOpen, setIsSendCoinsModalOpen, handleSendCoins,
    departments, myMembership, myPendingDeptRequest, selectedDept: departments.find((d) => d.id === selectedDeptId) ?? null,
    deptMembers, isDeptLoading, handleOpenDept, handleJoinRequest, handleLeaveDept, handleApproveMember, handleRemoveMember,
    notifications, markAllNotificationsAsRead, handleNotificationClick,
  };

  const iconButton = "flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-surface-2 hover:text-fg";

  return (
    <DashboardContext.Provider value={contextValue}>
      <div className="min-h-screen bg-canvas font-sans text-fg">
        <header className="sticky top-0 z-50 border-b border-edge bg-surface/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <button type="button" onClick={() => { openTab("feed"); window.scrollTo({ top: 0 }); }} className="flex items-center gap-3 rounded-lg" aria-label="Townhall home">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 text-lg font-semibold text-white shadow-sm">T</span>
              <span className="hidden text-lg font-semibold tracking-tight text-fg sm:block">Townhall</span>
            </button>

            <GlobalSearch isMobileOpen={isMobileSearchOpen} onDone={() => setIsMobileSearchOpen(false)} />

            <div className="flex items-center sm:gap-2">
              {contextValue.isAdmin && (
                <button
                  type="button"
                  onClick={() => router.push("/admin")}
                  aria-label="Admin Panel"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-primary-700 transition-colors hover:bg-primary-50 sm:mr-1 sm:h-auto sm:w-auto sm:rounded-lg sm:border sm:border-primary-200 sm:bg-primary-50 sm:px-3 sm:py-1.5 sm:text-xs sm:font-semibold sm:hover:bg-primary-100"
                >
                  <ShieldCheck className="h-5 w-5 sm:hidden" aria-hidden />
                  <span className="hidden sm:inline">Admin Panel</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMobileSearchOpen((v) => !v)}
                aria-label={isMobileSearchOpen ? "Close search" : "Open search"}
                aria-expanded={isMobileSearchOpen}
                className={cn(iconButton, "md:hidden", isMobileSearchOpen ? "bg-surface-2 text-fg" : "text-muted")}
              >
                <Search className="h-5 w-5" aria-hidden />
              </button>
              <ThemeToggle />
              <NotificationsMenu />
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                title="Log out"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
              >
                <LogOut className="h-5 w-5" aria-hidden />
              </button>
              <button type="button" onClick={() => setActiveTab("profile")} aria-label="My profile" className="ml-1 rounded-full transition-transform duration-200 hover:scale-105">
                <Avatar src={profile?.avatar_url} name={profile?.full_name} size="md" />
              </button>
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 p-4 pb-24 sm:p-6 sm:pb-24 lg:grid-cols-12 lg:pb-6">
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-[4.25rem] space-y-6">
              <nav aria-label="Sections" className="select-none space-y-1 rounded-2xl border border-edge bg-surface p-3 shadow-sm">
                {["news_feed", "popular_posts", "saved_posts"].some(isOn) && <p className="eyebrow px-3 pb-1 pt-1">Feed</p>}
                {isOn("news_feed") && <NavItem icon={Newspaper} label="News Feed" active={activeTab === "feed"} onClick={() => openTab("feed")} />}
                {isOn("popular_posts") && <NavItem icon={BarChart2} label="Popular" active={activeTab === "feed_popular"} onClick={() => openTab("feed_popular")} />}
                {isOn("saved_posts") && <NavItem icon={Bookmark} label="Saved" active={activeTab === "saved_posts"} onClick={() => openTab("saved_posts")} />}
                {["people", "departments", "wallet"].some(isOn) && <p className="eyebrow px-3 pb-1 pt-4">Workspace</p>}
                {isOn("people") && <NavItem icon={User} label="My Profile" active={activeTab === "profile"} onClick={() => setActiveTab("profile")} />}
                {isOn("departments") && <NavItem icon={Users} label="Departments" active={activeTab === "departments"} onClick={() => handleOpenDept(null)} />}
                {isOn("wallet") && <NavItem icon={Wallet} label="Wallet" active={activeTab === "wallet"} onClick={() => setActiveTab("wallet")} />}
              </nav>
              {isOn("wallet") && <LeaderboardWidget />}
            </div>
          </aside>

          <main className="min-w-0 space-y-6 lg:col-span-6">
            {FEED_QUERIES[activeTab] && (appFeatures ? <NewsFeed /> : <><PostSkeleton /><PostSkeleton /></>)}
            {activeTab === "profile" && <ProfileSection />}
            {activeTab === "departments" && <DepartmentsSection />}
            {activeTab === "wallet" && <WalletSection />}
          </main>

          <aside className="space-y-6 lg:col-span-3">
            {isOn("wallet") && (
              <>
                <WalletWidget />
                <div className="lg:hidden"><LeaderboardWidget /></div>
                <OfficePerksWidget />
              </>
            )}
            {isOn("people") && <NetworkWidget />}
          </aside>
        </div>

        <MobileTabBar />

        {/* Later ones open on top of earlier ones. */}
        <PostModal />
        <ProfileModal />
        <PerkModal />
        <SendCoinsModal />
        <ShareModal />
      </div>
    </DashboardContext.Provider>
  );
}
