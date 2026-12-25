"use client";

import React from "react";
import { ImagePlus } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { PostCard } from "@/components/posts/PostCard";
import { StickerPicker } from "@/components/PostReactions";
import { appendShortcode } from "@/components/StickerText";
import { Avatar } from "@/components/ui/Avatar";
import { PostSkeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { notify } from "@/lib/notify";

const MAX_IMAGE_MB = 10; // the limit of the post_images storage bucket

function Composer() {
  const { profile, newPostContent, setNewPostContent, newPostImage, setNewPostImage, isPosting, handleCreatePost } = useDashboard();
  return (
    <div className="space-y-4 rounded-2xl border border-edge bg-surface p-5 shadow-sm">
      <div className="flex gap-4">
        <Avatar src={profile?.avatar_url} name={profile?.full_name} size="lg" />
        <textarea
          rows={Math.min(8, Math.max(2, newPostContent.split("\n").length))}
          aria-label="Share an update"
          placeholder="Share an update or milestone…"
          maxLength={5000}
          className="flex-1 resize-none rounded-xl border border-edge bg-canvas px-4 py-2 text-sm text-fg transition-all focus:outline-none focus:ring-2 focus:ring-primary-500"
          value={newPostContent}
          onChange={(e) => setNewPostContent(e.target.value)}
        />
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-edge-soft pt-3">
        <div className="flex min-w-0 items-center gap-3">
          <label className="flex min-w-0 cursor-pointer items-center gap-1.5 text-sm font-medium text-muted transition-colors focus-within:text-primary-600 hover:text-primary-600">
            <ImagePlus className="h-5 w-5 shrink-0" aria-hidden />
            <span className="truncate">{newPostImage ? newPostImage.name : "Image"}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && file.size > MAX_IMAGE_MB * 1024 * 1024) notify(`That image is too large. The limit is ${MAX_IMAGE_MB} MB.`, "error");
                else if (file) setNewPostImage(file);
                e.target.value = "";
              }}
            />
          </label>
          {newPostImage && <button type="button" onClick={() => setNewPostImage(null)} className="text-xs text-red-600 dark:text-red-400 hover:underline">Remove</button>}
          <StickerPicker onInsert={(code) => setNewPostContent(appendShortcode(newPostContent, code))} />
        </div>
        <button
          type="button"
          onClick={handleCreatePost}
          disabled={isPosting || (!newPostContent.trim() && !newPostImage)}
          className="shrink-0 rounded-xl bg-ink px-6 py-2 text-sm font-medium uppercase tracking-wider text-ink-fg transition-all hover:bg-primary-600 active:scale-95 disabled:opacity-50"
        >
          {isPosting ? "Posting…" : "Post"}
        </button>
      </div>
    </div>
  );
}

export function NewsFeed() {
  const { profile, posts, activeTab, setActiveTab, savedPostIds, isFeedLoading, hasFeedFailed, hasMorePosts, isLoadingMorePosts, loadMorePosts, isOn } = useDashboard();
  const isSaved = activeTab === "saved_posts";
  const isPopular = activeTab === "feed_popular";
  // Removing a bookmark takes the post off the Saved tab at once.
  const shown = isSaved ? posts.filter((p) => savedPostIds.has(p.id)) : posts;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <>
      <div className="border-b border-edge pb-6">
        <p className="eyebrow text-primary-600">{new Date().toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</p>
        <h2 className="mt-3 text-balance text-5xl text-fg xl:text-6xl">
          {isSaved ? "Saved posts" : isPopular ? "Popular posts" : `${greeting}, ${profile?.full_name?.split(" ")[0] || "there"}`}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {isSaved ? "Posts you bookmarked to come back to." : isPopular ? "The most-liked posts across the company." : "Here’s what’s new across the company."}
        </p>
      </div>

      {/* From `lg` the sidebar has both. */}
      {!isSaved && isOn("news_feed") && isOn("popular_posts") && (
        <div className="flex gap-1 rounded-xl border border-edge bg-surface p-1 shadow-sm lg:hidden">
          {([["feed", "Latest"], ["feed_popular", "Popular"]] as const).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={cn("flex-1 rounded-lg py-2 text-sm font-medium transition-colors", activeTab === tab ? "bg-primary-50 text-primary-700" : "text-muted hover:text-fg")}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {activeTab === "feed" && <Composer />}

      {isFeedLoading && <><PostSkeleton /><PostSkeleton /><PostSkeleton /></>}
      {hasFeedFailed && (
        <div className="rounded-2xl border border-edge bg-surface p-12 text-center shadow-sm">
          <p className="text-sm font-medium text-fg">The posts didn’t load</p>
          <button type="button" onClick={() => setActiveTab(activeTab)} className="mt-3 rounded-lg bg-ink px-4 py-2 text-sm font-medium uppercase tracking-wider text-ink-fg transition-colors hover:bg-primary-600">Try again</button>
        </div>
      )}
      {!isFeedLoading && !hasFeedFailed && !hasMorePosts && shown.length === 0 && (
        <div className="rounded-2xl border border-edge bg-surface p-12 text-center shadow-sm">
          <p className="text-sm font-medium text-fg">Nothing here yet</p>
          <p className="mt-1 text-sm text-muted">{isSaved ? "Use the bookmark on a post to keep it here." : "Be the first to share an update with your colleagues."}</p>
        </div>
      )}
      {shown.map((post) => <PostCard key={post.id} post={post} />)}

      {hasMorePosts && (
        <div className="flex justify-center pb-4 pt-2">
          <button type="button" onClick={loadMorePosts} disabled={isLoadingMorePosts} className="rounded-xl border border-edge bg-surface px-6 py-2.5 text-sm font-medium uppercase tracking-wider text-fg-2 shadow-sm transition-all hover:border-primary-400 hover:bg-primary-50 hover:text-primary-700 disabled:cursor-not-allowed disabled:opacity-60">
            {isLoadingMorePosts ? "Loading…" : "Load more posts"}
          </button>
        </div>
      )}
    </>
  );
}
