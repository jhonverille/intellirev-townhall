"use client";

import React, { createContext, useContext } from "react";
import { Profile, Post, Perk, Department, DepartmentMember, LedgerLog, Notification, Comment, UserBadge, ReactionSummary } from "@/types";
import type { User } from "@supabase/supabase-js";

export type ActiveTab = 'feed' | 'profile' | 'departments' | 'saved_posts' | 'my_articles' | 'feed_recent' | 'feed_popular' | 'feed_discover' | 'wallet';

export interface DashboardContextValue {
  // Auth
  user: User | null;
  profile: Profile | null;
  balance: number;
  setBalance: (b: number) => void;

  // Feed
  posts: Post[];
  setPosts: React.Dispatch<React.SetStateAction<Post[]>>;
  newPostContent: string;
  setNewPostContent: (v: string) => void;
  newPostImage: File | null;
  setNewPostImage: (v: File | null) => void;
  isPosting: boolean;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  savedPostIds: Set<string>;
  setSavedPostIds: (s: Set<string>) => void;
  likedPostIds: Set<string>;
  setLikedPostIds: (s: Set<string>) => void;
  likedCommentIds: Set<string>;
  setLikedCommentIds: (s: Set<string>) => void;
  sharedPostIds: Set<string>;
  setSharedPostIds: (s: Set<string>) => void;
  expandedPosts: Set<string>;
  setExpandedPosts: (s: Set<string>) => void;

  // Post interactions
  expandedComments: Record<string, Comment[]>;
  setExpandedComments: React.Dispatch<React.SetStateAction<Record<string, Comment[]>>>;
  commentInputs: Record<string, string>;
  setCommentInputs: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  isCommentLoading: Record<string, boolean>;
  shareModalPost: Post | null;
  setShareModalPost: (p: Post | null) => void;
  viewImagePost: Post | null;
  setViewImagePost: (p: Post | null) => void;
  isSharingPost: boolean;
  setIsSharingPost: (v: boolean) => void;
  replyingToCommentId: string | null;
  setReplyingToCommentId: (v: string | null) => void;

  // Handlers
  handleCreatePost: () => Promise<void>;
  handleLike: (postId: string) => Promise<void>;
  handleToggleSave: (postId: string) => Promise<void>;
  handleShare: (postId: string, shareText?: string) => Promise<void>;
  toggleComments: (postId: string) => Promise<void>;
  handlePostComment: (postId: string, parentCommentId?: string) => Promise<void>;
  handleCommentLike: (commentId: string, postId: string) => Promise<void>;
  handleEditPost: (postId: string, newContent: string) => Promise<void>;
  handleDeletePost: (postId: string) => Promise<void>;

  // Profile
  isEditingProfile: boolean;
  setIsEditingProfile: (v: boolean) => void;
  profileForm: {
    full_name: string;
    department: string;
    bio: string;
    job_title: string;
    location: string;
    skills: string;
    interests: string;
  };
  setProfileForm: React.Dispatch<React.SetStateAction<any>>;
  handleUpdateProfile: () => Promise<void>;
  handleAvatarUpload: (file: File) => Promise<void>;
  myConnections: any[];
  setMyConnections: (v: any[]) => void;

  // Network
  colleagues: any[];
  setColleagues: (v: any[]) => void;
  pendingRequests: any[];
  setPendingRequests: (v: any[]) => void;
  selectedProfile: Profile | null;
  setSelectedProfile: (p: Profile | null) => void;
  handleConnect: (id: string) => Promise<void>;
  handleAccept: (connId: string) => Promise<void>;
  handleDecline: (connId: string) => Promise<void>;

  // Marketplace / Perks
  perks: Perk[];
  purchases: string[];
  setPurchases: (v: string[]) => void;
  exchangeItems: any[];
  setExchangeItems: (v: any[]) => void;
  isPurchasing: string | null;
  handlePurchase: (perk: Perk) => Promise<void>;
  transactions: LedgerLog[];
  allTransactions: LedgerLog[];
  allUsers: Profile[];
  isSendCoinsModalOpen: boolean;
  setIsSendCoinsModalOpen: (v: boolean) => void;
  handleSendCoins: (recipientId: string, amount: number, note: string) => Promise<void>;
  isListExchangeItemModalOpen: boolean;
  setIsListExchangeItemModalOpen: (v: boolean) => void;
  handleListInventoryItem: (contentId: string, price: number) => Promise<void>;
  isBuyingItem: string | null;
  handleBuyExchangeItem: (item: any) => Promise<void>;
  myInventory: any[];
  myBadges: UserBadge[];
  handleSetFeaturedBadge: (badgeId: string | null) => Promise<void>;

  // Sticker reactions
  myReactions: Record<string, string>;             // postId -> content_id of the sticker used
  postReactions: Record<string, ReactionSummary[]>; // postId -> aggregated breakdown
  stickerCatalog: Perk[];                           // full sticker shop, for the picker's Shop tab
  isReacting: string | null;                        // postId currently being reacted to
  handleReact: (postId: string, sticker: Perk) => Promise<void>;
  handleRemoveReaction: (postId: string) => Promise<void>;

  // Departments
  departments: Department[];
  myMembership: DepartmentMember | null;
  setMyMembership: (v: DepartmentMember | null) => void;
  myPendingDeptRequest: any;
  setMyPendingDeptRequest: (v: any) => void;
  selectedDept: Department | null;
  setSelectedDept: (d: Department | null) => void;
  deptMembers: DepartmentMember[];
  isDeptLoading: boolean;
  handleOpenDept: (dept: Department) => Promise<void>;
  handleJoinRequest: (deptId: string) => Promise<void>;
  handleLeaveDept: () => Promise<void>;
  handleApproveMember: (memberId: string) => Promise<void>;
  handleRemoveMember: (memberId: string) => Promise<void>;

  // Navigation
  appFeatures: Record<string, boolean>;
  expandedMenus: Record<string, boolean>;
  setExpandedMenus: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;

  // Notifications
  notifications: Notification[];
  unreadCount: number;
  markAllNotificationsAsRead: () => Promise<void>;

  // Search
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (v: boolean) => void;
  searchResults: { profiles: any[]; posts: any[]; perks: any[]; marketplace: any[] };
  isSearching: boolean;

  // Pagination — Posts
  postsPage: number;
  hasMorePosts: boolean;
  /** True while the initial dashboard data (posts, perks, colleagues…) is being fetched. */
  isDataLoading: boolean;
  isLoadingMorePosts: boolean;
  loadMorePosts: () => Promise<void>;

  // Pagination — Perks
  perksPage: number;
  hasMorePerks: boolean;
  isLoadingMorePerks: boolean;
  loadMorePerks: () => Promise<void>;

  // Misc
  handleLogout: () => Promise<void>;
  fetchProfile: (userId: string) => Promise<void>;
}

export const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used within a DashboardProvider");
  return ctx;
}
