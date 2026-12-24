"use client";

import React, { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { StickerPicker } from "@/components/PostReactions";
import { appendShortcode, StickerText } from "@/components/StickerText";
import { UserName } from "@/components/UserName";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { Comment } from "@/types";

/** The comments under a post, with replies. Loads the latest each time it is opened. */
export function CommentList({ postId }: { postId: string }) {
  const { comments, loadComments } = useDashboard();
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const threads = comments[postId];

  useEffect(() => {
    setIsLoading(true);
    loadComments(postId).finally(() => setIsLoading(false));
    // Loads once per post; loadComments is recreated every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  if (!threads) return isLoading ? <p className="animate-pulse text-center text-xs font-medium text-muted">Loading comments…</p> : null;
  if (threads.length === 0) return <p className="py-2 text-center text-xs font-medium text-muted">No comments yet. Be the first!</p>;
  return (
    <div className="space-y-4">
      {threads.map((comment) => (
        <div key={comment.id} className="space-y-3">
          <CommentItem comment={comment} onReply={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)} />
          {!!comment.replies?.length && (
            <div className="space-y-3 pl-11">{comment.replies.map((reply) => <CommentItem key={reply.id} comment={reply} />)}</div>
          )}
          {replyingTo === comment.id && <div className="pl-11"><CommentInput postId={postId} parentId={comment.id} onPosted={() => setReplyingTo(null)} /></div>}
        </div>
      ))}
    </div>
  );
}

function CommentItem({ comment, onReply }: { comment: Comment; onReply?: () => void }) {
  const { user, isAdmin, likedCommentIds, handleCommentLike, handleDeleteComment } = useDashboard();
  const liked = likedCommentIds.has(comment.id);
  const replies = comment.replies?.length ?? 0;
  const action = "transition-colors hover:text-primary-600";
  return (
    <div className="flex gap-3">
      <Avatar src={comment.user?.avatar_url} name={comment.user?.full_name} size={onReply ? "md" : "sm"} />
      <div className="min-w-0 flex-1">
        <div className="inline-block min-w-[150px] max-w-full rounded-2xl border border-edge-soft bg-surface px-4 py-2.5 shadow-sm">
          <p className="text-xs font-semibold text-fg"><UserName profile={comment.user} badgeSize="xs" /></p>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-fg-2"><StickerText text={comment.content} size="sm" /></p>
        </div>
        <div className="ml-2 mt-1 flex flex-wrap items-center gap-x-4 text-2xs font-semibold text-muted">
          <button type="button" onClick={() => handleCommentLike(comment.id, comment.post_id)} aria-pressed={liked} className={cn(action, liked && "text-primary-600")}>
            Like{comment.likes_count > 0 && ` (${comment.likes_count})`}
          </button>
          {onReply && <button type="button" onClick={onReply} className={action}>Reply</button>}
          {(comment.user_id === user?.id || isAdmin) && (
            <button
              type="button"
              onClick={() => { if (confirm(replies ? `Delete this comment and its ${replies === 1 ? "reply" : `${replies} replies`}?` : "Delete this comment?")) handleDeleteComment(comment); }}
              className="transition-colors hover:text-red-600 dark:hover:text-red-400"
            >
              Delete
            </button>
          )}
          <span className="font-normal">{formatDateTime(comment.created_at)}</span>
        </div>
      </div>
    </div>
  );
}

/** Box for writing a comment, or a reply when `parentId` is given. */
export function CommentInput({ postId, parentId, onPosted }: { postId: string; parentId?: string; onPosted?: () => void }) {
  const { profile, commentInputs, setCommentInputs, handlePostComment } = useDashboard();
  const key = parentId ?? postId;
  const value = commentInputs[key] ?? "";
  const setValue = (v: string) => setCommentInputs((prev) => ({ ...prev, [key]: v }));
  const submit = async () => { if (await handlePostComment(postId, parentId)) onPosted?.(); };
  const label = parentId ? "Write a reply" : "Write a comment";
  return (
    <div className="flex items-center gap-3">
      <Avatar src={profile?.avatar_url} name={profile?.full_name} size={parentId ? "sm" : "md"} />
      <div className="relative flex-1">
        <input
          type="text"
          aria-label={label}
          placeholder={`${label}…`}
          maxLength={2000}
          autoFocus={!!parentId}
          className="w-full rounded-full border border-edge bg-surface px-4 py-2 pr-[4.5rem] text-xs shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) submit(); }}
        />
        <div className="absolute inset-y-0 right-9 flex items-center"><StickerPicker align="right" onInsert={(code) => setValue(appendShortcode(value, code))} /></div>
        <button type="button" onClick={submit} disabled={!value.trim()} aria-label={parentId ? "Send reply" : "Send comment"} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-primary-600 transition-colors hover:text-primary-800 disabled:text-faint">
          <Send className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
