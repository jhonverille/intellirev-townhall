"use client";

import React, { createContext, useContext } from "react";
import type {
  Profile, Post, Perk, Department, DepartmentMember, LedgerLog, Notification, Comment, UserBadge,
  ReactionSummary, InventoryItem, Connection,
} from "@/types";
import type { User } from "@supabase/supabase-js";

export type ActiveTab = 'feed' | 'feed_popular' | 'saved_posts' | 'profile' | 'departments' | 'wallet';

/** What people may change about themselves. Name, job title and department are set by admins. */
export interface ProfileForm {
  bio: string;
  location: string;
  skills: string;
  interests: string;
}

/** Everything the dashboard shares with its parts. State and handlers live in src/app/page.tsx. */
export interface DashboardContextValue {
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  balance: number;
  allUsers: Profile[];                     // every other active employee
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  /** Whether an admin left this menu item switched on. */
  isOn: (feature: string) => boolean;
  /** True until the first load of perks, colleagues and wallet has finished. */
  isDataLoading: boolean;
  handleLogout: () => Promise<void>;

  // Feed
  posts: Post[];
  isFeedLoading: boolean;
  hasFeedFailed: boolean;
  hasMorePosts: boolean;
  isLoadingMorePosts: boolean;
  loadMorePosts: () => Promise<void>;
  newPostContent: string;
  setNewPostContent: (v: string) => void;
  newPostImage: File | null;
  setNewPostImage: (v: File | null) => void;
  isPosting: boolean;
  handleCreatePost: () => Promise<void>;
  /** Both resolve to whether it worked, so the caller can keep the text when it did not. */
  handleEditPost: (post: Post, text: string) => Promise<boolean>;
  handleShare: (post: Post, comment: string) => Promise<boolean>;
  handleDeletePost: (post: Post) => Promise<void>;
  savedPostIds: Set<string>;
  handleToggleSave: (postId: string) => Promise<void>;
  likedPostIds: Set<string>;
  handleLike: (postId: string) => Promise<void>;
  shareModalPost: Post | null;
  setShareModalPost: (p: Post | null) => void;
  viewPost: Post | null;
  setViewPost: (p: Post | null) => void;
  openPostById: (postId: string) => Promise<void>;

  // Comments
  comments: Record<string, Comment[]>;     // postId -> top-level comments with their replies
  loadComments: (postId: string) => Promise<void>;
  commentInputs: Record<string, string>;   // postId or parent comment id -> text being written
  setCommentInputs: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  handlePostComment: (postId: string, parentCommentId?: string) => Promise<boolean>;
  handleDeleteComment: (comment: Comment) => Promise<void>;
  likedCommentIds: Set<string>;
  handleCommentLike: (commentId: string, postId: string) => Promise<void>;

  // Sticker reactions
  myReactions: Record<string, string[]>;            // postId -> content_ids of the stickers I reacted with
  postReactions: Record<string, ReactionSummary[]>; // postId -> aggregated breakdown
  stickerCatalog: Perk[];
  isReacting: string | null;                        // postId currently being reacted to
  /** Toggles the sticker on the post: adds it if absent, removes it if present. */
  handleReact: (postId: string, sticker: Perk) => Promise<void>;

  // Profile
  profileForm: ProfileForm | null;         // null unless the profile is being edited
  setProfileForm: (f: ProfileForm | null) => void;
  handleUpdateProfile: () => Promise<void>;
  handleAvatarUpload: (file: File) => Promise<void>;
  myBadges: UserBadge[];
  handleSetFeaturedBadge: (badgeId: string | null) => Promise<void>;

  // Network
  connections: Connection[];               // mine, both ways, pending and accepted
  selectedProfile: Profile | null;
  setSelectedProfile: (p: Profile | null) => void;
  handleConnect: (id: string) => Promise<void>;
  handleAccept: (connId: string) => Promise<void>;
  /** Declines, withdraws or ends a connection. `action` names it in the error message. */
  handleRemoveConnection: (connId: string, action: string) => Promise<void>;

  // Perks and wallet
  perks: Perk[];
  hasMorePerks: boolean;
  isLoadingMorePerks: boolean;
  loadMorePerks: () => Promise<void>;
  myInventory: InventoryItem[];
  perkLinks: Record<string, string>;       // only for perks this user owns
  selectedPerk: Perk | null;
  setSelectedPerk: (p: Perk | null) => void;
  isPurchasing: boolean;
  handlePurchase: (perk: Perk) => Promise<void>;
  transactions: LedgerLog[];
  isSendCoinsModalOpen: boolean;
  setIsSendCoinsModalOpen: (v: boolean) => void;
  handleSendCoins: (recipientId: string, amount: number, note: string) => Promise<boolean>;

  // Departments
  departments: Department[];
  myMembership: DepartmentMember | null;
  myPendingDeptRequest: DepartmentMember | null;
  selectedDept: Department | null;
  deptMembers: DepartmentMember[];
  isDeptLoading: boolean;
  /** Opens a department, or the list when given null. */
  handleOpenDept: (deptId: string | null) => Promise<void>;
  handleJoinRequest: (deptId: string) => Promise<void>;
  /** Leaves my department, or withdraws my request while it is still pending. */
  handleLeaveDept: () => Promise<void>;
  handleApproveMember: (memberId: string) => Promise<void>;
  handleRemoveMember: (member: DepartmentMember) => Promise<void>;

  // Notifications
  notifications: Notification[];
  markAllNotificationsAsRead: () => Promise<void>;
  handleNotificationClick: (n: Notification) => Promise<void>;
}

export const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used within a DashboardProvider");
  return ctx;
}
