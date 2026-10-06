"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import { Share2, History } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { supabase } from "@/lib/supabase";
import { POST_SELECT } from "@/lib/queries";
import { StickerText } from "@/components/StickerText";

import { notify } from "@/lib/notify";

export function ShareModal() {
  const {
    user,
    shareModalPost,
    setShareModalPost,
    isSharingPost,
    setIsSharingPost,
    handleShare,
    setPosts,
  } = useDashboard();

  const [shareComment, setShareComment] = React.useState("");

  if (!shareModalPost) return null;

  const handleShareToFeed = async () => {
    if (!shareModalPost?.id) {
      notify("Unable to find post ID. Please try again.");
      return;
    }
    setIsSharingPost(true);
    try {
      const { data: newPost, error: insertError } = await supabase
        .from("posts")
        .insert({
          author_id: user!.id,
          content: shareModalPost.content || "",
          shared_post_id: shareModalPost.id,
          share_comment: shareComment.trim() || null,
        })
        .select(POST_SELECT)
        .single();

      if (!insertError && newPost) {
        // Functional update: handleShare has just bumped shares_count, and a
        // spread of the captured `posts` would overwrite that change.
        setPosts((prev) => [newPost as any, ...prev]);
        await handleShare(shareModalPost.id);
      } else {
        notify("Failed to share post: " + insertError?.message);
      }
    } catch (err: any) {
      notify("An error occurred while sharing: " + err.message);
    } finally {
      setIsSharingPost(false);
      setShareModalPost(null);
      setShareComment("");
    }
  };

  return (
    <Modal onClose={() => setShareModalPost(null)} labelledBy="share-post-title" size="md" className="overflow-hidden">
        {/* Header */}
        <div className="flex items-center px-6 py-4 pr-14 border-b border-edge-soft">
          <h3 id="share-post-title" className="text-lg font-semibold text-fg flex items-center gap-2">
            <Share2 className="w-5 h-5 text-primary-600" aria-hidden /> Share Post
          </h3>
        </div>

        {/* Post Preview */}
        <div className="px-6 py-4 border-b border-edge-soft bg-canvas mx-6 mt-4 rounded-2xl">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 bg-primary-100 rounded-lg flex items-center justify-center text-2xs font-semibold text-primary-700">
              {shareModalPost.author?.full_name?.charAt(0)}
            </div>
            <p className="text-xs font-semibold text-fg-2">{shareModalPost.author?.full_name}</p>
          </div>
          <p className="text-sm text-fg-2 line-clamp-3 leading-relaxed"><StickerText text={shareModalPost.content} /></p>
        </div>

        {/* Comment Field */}
        <div className="px-6 pt-4">
          <p className="text-2xs font-bold text-muted uppercase tracking-widest mb-2">Add a comment (optional)</p>
          <textarea
            value={shareComment}
            onChange={(e) => setShareComment(e.target.value)}
            rows={3}
            placeholder="Say something about this post..."
            className="w-full bg-canvas border border-edge rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
          />
        </div>

        {/* Actions */}
        <div className="px-6 py-4 flex gap-3">
          <button
            disabled={isSharingPost}
            onClick={handleShareToFeed}
            className={`flex-1 ${
              isSharingPost ? "bg-faint cursor-not-allowed" : "bg-primary-600 hover:bg-primary-700"
            } text-white py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95 flex items-center justify-center gap-2`}
          >
            {isSharingPost ? (
              <span className="flex items-center gap-2">
                <History className="w-4 h-4 animate-spin" /> Processing...
              </span>
            ) : (
              <>
                <Share2 className="w-4 h-4" /> Share to Feed
              </>
            )}
          </button>
          <button
            onClick={() => {
              navigator.clipboard.writeText(`${window.location.origin}/post/${shareModalPost.id}`);
              setShareModalPost(null);
            }}
            className="flex-1 bg-surface-2 hover:bg-surface-3 text-fg-2 py-2.5 rounded-xl text-sm font-semibold transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            📋 Copy Link
          </button>
        </div>
    </Modal>
  );
}
