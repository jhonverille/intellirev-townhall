"use client";

import React, { useState } from "react";
import { Share2 } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { StickerText } from "@/components/StickerText";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import type { Post } from "@/types";

export function ShareModal() {
  const { shareModalPost: post } = useDashboard();
  return post && <ShareDialog key={post.id} post={post} />;
}

/** Exists only while it is open, so a comment never carries over to another post. */
function ShareDialog({ post }: { post: Post }) {
  const { setShareModalPost, handleShare } = useDashboard();
  const [comment, setComment] = useState("");
  const [isSharing, setIsSharing] = useState(false);
  const original = post.shared_post ?? post;

  const share = async () => {
    setIsSharing(true);
    if (await handleShare(post, comment.trim())) setShareModalPost(null);
    setIsSharing(false);
  };

  return (
    <Modal onClose={() => setShareModalPost(null)} labelledBy="share-post-title">
      <div className="border-b border-edge-soft px-6 py-4 pr-14">
        <h3 id="share-post-title" className="flex items-center gap-2 text-lg font-semibold text-fg"><Share2 className="h-5 w-5 text-primary-600" aria-hidden /> Share post</h3>
      </div>
      <div className="space-y-4 p-6">
        <div className="rounded-2xl border border-edge-soft bg-canvas px-5 py-4">
          <div className="mb-2 flex items-center gap-2">
            <Avatar src={original.author?.avatar_url} name={original.author?.full_name} size="sm" />
            <p className="text-xs font-semibold text-fg-2">{original.author?.full_name}</p>
          </div>
          <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-fg-2">
            {original.content ? <StickerText text={original.content} /> : original.image_url ? "A picture" : ""}
          </p>
        </div>
        <label className="block text-xs font-medium text-muted">
          Add a comment (optional)
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000} placeholder="Say something about this post…" className="mt-2 w-full resize-none rounded-xl border border-edge bg-canvas px-4 py-3 text-sm font-normal text-fg focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </label>
        <button type="button" onClick={share} disabled={isSharing} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-primary-700 active:scale-95 disabled:opacity-60">
          <Share2 className="h-4 w-4" aria-hidden /> {isSharing ? "Sharing…" : "Share to feed"}
        </button>
      </div>
    </Modal>
  );
}
