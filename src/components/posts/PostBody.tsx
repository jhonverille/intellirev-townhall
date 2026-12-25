"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { PostText } from "@/components/posts/PostText";
import { UserName } from "@/components/UserName";
import { Avatar } from "@/components/ui/Avatar";
import { formatDateTime } from "@/lib/format";
import type { Post } from "@/types";

/** Author, date and, for a share, whose post it is. */
export function PostHeader({ post }: { post: Post }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar src={post.author?.avatar_url} name={post.author?.full_name} size="lg" />
      <div className="min-w-0">
        <p className="text-sm text-fg-2">
          <UserName profile={post.author} className="font-semibold text-fg" />
          {post.is_share && " shared a post"}
        </p>
        <p className="mt-0.5 font-mono text-2xs uppercase text-muted">{formatDateTime(post.created_at)}</p>
      </div>
    </div>
  );
}

function PostImage({ post, onOpen }: { post: Post; onOpen?: () => void }) {
  if (!post.image_url) return null;
  const image = <img src={post.image_url} alt={`Picture posted by ${post.author?.full_name ?? "a colleague"}`} className="h-auto max-h-96 w-full object-contain" />;
  const frame = "mt-3 block w-full overflow-hidden rounded-xl border border-edge-soft bg-fg/5";
  return onOpen ? <button type="button" onClick={onOpen} className={`${frame} transition-opacity hover:opacity-95`}>{image}</button> : <div className={frame}>{image}</div>;
}

/** What the post says: its text and picture, or for a share the comment and the original. */
export function PostBody({ post, showImage = true }: { post: Post; showImage?: boolean }) {
  const { viewPost, setViewPost, openPostById } = useDashboard();
  if (!post.is_share) {
    return (
      <>
        <PostText text={post.content} />
        {showImage && <PostImage post={post} onOpen={viewPost ? undefined : () => setViewPost(post)} />}
      </>
    );
  }
  const original = post.shared_post;
  return (
    <>
      <PostText text={post.share_comment} />
      <div className="mt-3 rounded-2xl border border-edge bg-canvas px-5 py-4">
        {original ? (
          <>
            <PostHeader post={original} />
            <div className="mt-3">
              <PostText text={original.content} />
              <PostImage post={original} onOpen={() => openPostById(original.id)} />
            </div>
          </>
        ) : (
          <p className="text-center text-xs italic text-muted">The original post was deleted.</p>
        )}
      </div>
    </>
  );
}
