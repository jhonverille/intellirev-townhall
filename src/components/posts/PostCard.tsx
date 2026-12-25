"use client";

import React, { useState } from "react";
import { Bookmark, Check, MessageCircle, MoreVertical, Pencil, Share2, Trash2, X } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { CommentInput, CommentList } from "@/components/posts/Comments";
import { PostBody, PostHeader } from "@/components/posts/PostBody";
import { ReactionRow } from "@/components/PostReactions";
import { cn } from "@/lib/cn";
import type { Post } from "@/types";

export function PostCard({ post }: { post: Post }) {
  const { user, isAdmin, savedPostIds, handleToggleSave, handleEditPost, handleDeletePost, setShareModalPost, isOn } = useDashboard();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [editText, setEditText] = useState<string | null>(null); // null unless editing
  const [isSaving, setIsSaving] = useState(false);
  const [showComments, setShowComments] = useState(false);

  const isMine = post.author_id === user?.id;
  const saved = savedPostIds.has(post.id);
  // A share may lose its comment, but a post must keep some text or its picture.
  const canSave = !!editText?.trim() || post.is_share || !!post.image_url;
  const iconButton = "rounded p-1.5 text-muted transition-colors hover:bg-surface-3 hover:text-fg";

  const saveEdit = async () => {
    setIsSaving(true);
    if (await handleEditPost(post, editText!.trim())) setEditText(null);
    setIsSaving(false);
  };

  return (
    <article className="rounded-2xl border border-edge bg-surface">
      <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
        <PostHeader post={post} />
        <div className="flex shrink-0 items-center">
          {isOn("saved_posts") && <button type="button" onClick={() => handleToggleSave(post.id)} aria-pressed={saved} aria-label={saved ? "Remove bookmark" : "Save post"} title={saved ? "Remove bookmark" : "Save post"} className={iconButton}>
            <Bookmark className={cn("h-4 w-4", saved && "fill-amber-600 text-amber-600 dark:text-amber-400")} aria-hidden />
          </button>}
          {(isMine || isAdmin) && (
            <div className="relative">
              <button type="button" onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="Post options" aria-expanded={isMenuOpen} className={iconButton}>
                <MoreVertical className="h-5 w-5" aria-hidden />
              </button>
              {isMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setIsMenuOpen(false)} aria-hidden />
                  <div className="absolute right-0 top-9 z-20 w-40 overflow-hidden rounded-xl border border-edge bg-surface shadow-lg animate-in fade-in zoom-in-95 duration-100">
                    {isMine && (
                      <button type="button" onClick={() => { setEditText((post.is_share ? post.share_comment : post.content) ?? ""); setIsMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-fg-2 transition-colors hover:bg-surface-2">
                        <Pencil className="h-3.5 w-3.5 text-muted" aria-hidden /> Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        if (confirm(`Delete ${isMine ? "this post" : `this post by ${post.author?.full_name}`}? This cannot be undone.`)) handleDeletePost(post);
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="px-5 pb-3 text-sm leading-relaxed text-fg-2 sm:px-6">
        {editText !== null && (
          <div className="mb-3 space-y-2">
            <textarea
              rows={4}
              autoFocus
              aria-label="Edit your post"
              maxLength={post.is_share ? 1000 : 5000}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="w-full resize-y rounded-xl border border-primary-300 bg-canvas px-4 py-3 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditText(null)} className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-fg-2 transition-colors hover:bg-surface-3"><X className="h-3 w-3" aria-hidden /> Cancel</button>
              <button type="button" onClick={saveEdit} disabled={isSaving || !canSave} className="flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-ink-fg transition-colors hover:bg-primary-600 disabled:opacity-50"><Check className="h-3 w-3" aria-hidden /> Save</button>
            </div>
          </div>
        )}
        {/* While editing, the text is in the box above; the picture or original stays visible. */}
        <PostBody post={editText === null ? post : { ...post, content: null, share_comment: null }} />
      </div>

      <div className="border-t border-edge-soft px-5 py-3"><ReactionRow post={post} /></div>

      <div className="flex items-center border-t border-edge-soft">
        <button type="button" onClick={() => setShowComments(!showComments)} aria-expanded={showComments} className={cn("flex flex-1 items-center justify-center gap-2 py-3 text-xs font-medium uppercase tracking-wider transition-colors hover:bg-surface-2 hover:text-primary-600", showComments ? "text-primary-600" : "text-muted")}>
          <MessageCircle className="h-4 w-4" aria-hidden /> Comment{post.comments_count > 0 && ` (${post.comments_count})`}
        </button>
        <div className="h-11 w-px bg-edge-soft" />
        <button type="button" onClick={() => setShareModalPost(post)} disabled={post.is_share && !post.shared_post} className="flex flex-1 items-center justify-center gap-2 py-3 text-xs font-medium uppercase tracking-wider text-muted transition-colors hover:bg-surface-2 hover:text-primary-600 disabled:cursor-not-allowed disabled:opacity-50">
          <Share2 className="h-4 w-4" aria-hidden /> Share{post.shares_count > 0 && ` (${post.shares_count})`}
        </button>
      </div>

      {showComments && (
        <div className="space-y-4 rounded-b-2xl border-t border-edge-soft bg-canvas/50 px-5 pb-5 pt-4 animate-in fade-in slide-in-from-top-2 duration-200 sm:px-6">
          <CommentList postId={post.id} />
          <CommentInput postId={post.id} />
        </div>
      )}
    </article>
  );
}
