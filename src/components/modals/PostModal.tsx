"use client";

import React from "react";
import { Share2 } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { CommentInput, CommentList } from "@/components/posts/Comments";
import { PostBody, PostHeader } from "@/components/posts/PostBody";
import { ReactionRow } from "@/components/PostReactions";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/cn";

/** One post with its comments, opened from its picture, a search result or a notification. */
export function PostModal() {
  const { viewPost: post, setViewPost, setShareModalPost } = useDashboard();
  if (!post) return null;

  return (
    <Modal onClose={() => setViewPost(null)} label={`Post by ${post.author?.full_name ?? "a colleague"}`} size={post.image_url ? "xl" : "lg"} className="flex max-h-[90vh] sm:max-h-[90vh] flex-col overflow-hidden md:flex-row">
      {post.image_url && (
        <div className="flex max-h-[35vh] min-w-0 items-center justify-center bg-black/90 md:max-h-[90vh] md:flex-1">
          <img src={post.image_url} alt={`Picture posted by ${post.author?.full_name ?? "a colleague"}`} className="max-h-[35vh] w-full object-contain md:max-h-[90vh]" />
        </div>
      )}
      <div className={cn("flex min-h-0 w-full flex-1 flex-col", post.image_url && "md:w-96 md:flex-none")}>
        <div className="shrink-0 border-b border-edge-soft px-5 py-4 pr-14"><PostHeader post={post} /></div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="border-b border-edge-soft px-5 py-4 text-sm leading-relaxed text-fg-2"><PostBody key={post.id} post={post} showImage={false} /></div>
          <div className="bg-canvas/50 px-5 py-4"><CommentList key={post.id} postId={post.id} /></div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-edge-soft px-5 py-3">
          <ReactionRow post={post} size="sm" />
          <button type="button" onClick={() => setShareModalPost(post)} disabled={post.is_share && !post.shared_post} className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-fg-2 transition-colors hover:text-primary-600 disabled:opacity-50">
            <Share2 className="h-4 w-4" aria-hidden /> Share{post.shares_count > 0 && ` (${post.shares_count})`}
          </button>
        </div>
        <div className="shrink-0 border-t border-edge-soft bg-canvas p-4"><CommentInput postId={post.id} /></div>
      </div>
    </Modal>
  );
}
