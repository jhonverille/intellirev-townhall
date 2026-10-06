"use client";

import React, { useEffect } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { X, ThumbsUp, MessageCircle, Share2, Send } from "lucide-react";
import { Comment } from "@/types";
import { UserName } from "@/components/UserName";
import { PostReactionBar, StickerPicker } from "@/components/PostReactions";
import { StickerText } from "@/components/StickerText";

export function PostImageModal() {
  const {
    profile,
    viewImagePost,
    setViewImagePost,
    expandedComments,
    isCommentLoading,
    commentInputs,
    setCommentInputs,
    handleLike,
    likedPostIds,
    setShareModalPost,
    handlePostComment,
    likedCommentIds,
    handleCommentLike,
    replyingToCommentId,
    setReplyingToCommentId,
    toggleComments,
  } = useDashboard();

  useEffect(() => {
    // When the modal opens, ensure comments are loaded
    if (viewImagePost && !expandedComments[viewImagePost.id]) {
      toggleComments(viewImagePost.id);
    }
  }, [viewImagePost?.id]);

  useEffect(() => {
    if (!viewImagePost) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewImagePost(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [viewImagePost, setViewImagePost]);

  if (!viewImagePost) return null;

  const postComments = expandedComments[viewImagePost.id] || [];
  const isLoading = isCommentLoading[viewImagePost.id];

  if (!viewImagePost.image_url) {
    return (
      <div
        className="fixed inset-0 bg-overlay backdrop-blur-sm z-[60] flex items-center justify-center p-4 md:p-8 animate-in fade-in duration-200"
        onClick={() => setViewImagePost(null)}
      >
        <div
          className="w-full max-w-2xl bg-surface rounded-2xl shadow-2xl flex flex-col max-h-[85vh] relative overflow-hidden animate-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={() => setViewImagePost(null)}
            aria-label="Close"
            className="absolute top-4 right-4 text-muted hover:text-fg hover:bg-surface-3 p-1.5 rounded-full transition-colors z-10"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Header */}
          <div className="px-5 py-4 border-b border-edge-soft flex items-center gap-3 shrink-0 pr-12 bg-canvas/50">
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center text-sm font-bold border border-edge text-primary-700 shrink-0 overflow-hidden">
              {viewImagePost.author?.avatar_url ? (
                <img src={viewImagePost.author.avatar_url} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                viewImagePost.author?.full_name?.split(" ").map((n: string) => n[0]).join("") || "👤"
              )}
            </div>
            <div>
              <p className="font-semibold text-fg text-sm">{viewImagePost.author?.full_name || "Unknown User"}</p>
              <p className="text-muted text-xs">
                {new Date(viewImagePost.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>

          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
            {/* Post Content */}
            <div className="px-5 py-5 border-b border-edge-soft">
              <p className="text-sm text-fg-2 leading-relaxed whitespace-pre-wrap break-words"><StickerText text={viewImagePost.content} /></p>
            </div>

            {/* Comments List */}
            <div className="px-5 py-4 space-y-5">
              {isLoading && (
                <p className="text-center text-2xs text-muted font-semibold uppercase tracking-widest animate-pulse">Loading comments...</p>
              )}

              {!isLoading && postComments.length === 0 && (
                <div className="text-center py-8">
                  <div className="w-12 h-12 bg-canvas rounded-full flex items-center justify-center mx-auto mb-3">
                    <MessageCircle className="w-5 h-5 text-faint" />
                  </div>
                  <p className="text-sm font-medium text-muted">No comments yet</p>
                  <p className="text-xs text-muted mt-1">Start the conversation.</p>
                </div>
              )}

              {postComments.map((comment: Comment) => (
                <div key={comment.id} className="space-y-3">
                  {/* Parent Comment */}
                  <div className="flex gap-3">
                    <div className="w-10 h-10 bg-surface-2 rounded-full flex items-center justify-center text-xs font-bold text-primary-600 shrink-0 border border-edge overflow-hidden">
                      {comment.user?.avatar_url ? (
                        <img src={comment.user.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        comment.user?.full_name?.charAt(0) || "👤"
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-fg"><UserName profile={comment.user} badgeSize="xs" /></p>
                      <p className="text-xs text-fg-2 mt-0.5 leading-relaxed break-words"><StickerText text={comment.content} size="sm" /></p>
                      <div className="flex items-center gap-3 mt-1.5 text-2xs font-semibold text-muted">
                        <span className="text-muted font-normal">
                          {new Date(comment.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).replace(',', '')}
                        </span>
                        <button onClick={() => handleCommentLike(comment.id, viewImagePost.id)} className={`hover:text-primary-600 transition-colors ${likedCommentIds.has(comment.id) ? "text-primary-600" : ""}`}>
                          Like {comment.likes_count > 0 && `(${comment.likes_count})`}
                        </button>
                        <button onClick={() => setReplyingToCommentId(replyingToCommentId === comment.id ? null : comment.id)} className="hover:text-primary-600 transition-colors">
                          Reply
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Replies */}
                  {comment.replies && comment.replies.length > 0 && (
                    <div className="pl-11 space-y-3">
                      {comment.replies.map((reply: Comment) => (
                        <div key={reply.id} className="flex gap-3">
                          <div className="w-8 h-8 bg-surface-2 rounded-full flex items-center justify-center text-2xs font-bold text-primary-600 shrink-0 border border-edge overflow-hidden">
                            {reply.user?.avatar_url ? (
                              <img src={reply.user.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                              reply.user?.full_name?.charAt(0) || "👤"
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-2xs font-semibold text-fg"><UserName profile={reply.user} badgeSize="xs" /></p>
                            <p className="text-xs text-fg-2 mt-0.5 leading-relaxed break-words"><StickerText text={reply.content} size="sm" /></p>
                            <div className="flex items-center gap-3 mt-1.5 text-2xs font-semibold text-muted">
                              <span className="text-muted font-normal">
                                {new Date(reply.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).replace(',', '')}
                              </span>
                              <button onClick={() => handleCommentLike(reply.id, viewImagePost.id)} className={`hover:text-primary-600 transition-colors ${likedCommentIds.has(reply.id) ? "text-primary-600" : ""}`}>
                                Like {reply.likes_count > 0 && `(${reply.likes_count})`}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Reply Input */}
                  {replyingToCommentId === comment.id && (
                    <div className="pl-11 flex gap-3 mt-2 animate-in fade-in slide-in-from-top-1 duration-200">
                      <div className="flex-1 relative">
                        <input
                          type="text"
                          placeholder="Write a reply..."
                          className="w-full bg-canvas border border-edge rounded-full px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500 pr-8 shadow-sm"
                          value={commentInputs[comment.id] || ""}
                          onChange={(e) => setCommentInputs((prev) => ({ ...prev, [comment.id]: e.target.value }))}
                          onKeyDown={(e) => e.key === "Enter" && handlePostComment(viewImagePost.id, comment.id)}
                          autoFocus
                        />
                        <button
                          onClick={() => handlePostComment(viewImagePost.id, comment.id)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-primary-600 hover:text-primary-800 transition-colors"
                        >
                          <Send className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Action Bar (Like, Share) */}
          <div className="px-5 py-3 border-t border-edge-soft flex items-center justify-between shrink-0 bg-canvas/30">
            <div className="flex gap-4">
              <button
                onClick={() => handleLike(viewImagePost.id)}
                className={`flex items-center gap-1.5 text-sm font-semibold transition-colors ${likedPostIds.has(viewImagePost.id) ? "text-primary-600" : "text-fg-2 hover:text-primary-600"}`}
              >
                <ThumbsUp className={`w-5 h-5 ${likedPostIds.has(viewImagePost.id) ? "fill-primary-600" : ""}`} />
              </button>
              <StickerPicker postId={viewImagePost.id} compact />
              <button
                onClick={() => setShareModalPost(viewImagePost)}
                className="flex items-center gap-1.5 text-fg-2 hover:text-primary-600 text-sm font-semibold transition-colors"
              >
                <Share2 className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <PostReactionBar postId={viewImagePost.id} />
              <div className="text-xs font-semibold text-muted">
                {viewImagePost.likes_count || 0} likes • {viewImagePost.shares_count || 0} shares
              </div>
            </div>
          </div>

          {/* Add Comment Input */}
          <div className="p-4 border-t border-edge-soft bg-canvas shrink-0">
            <div className="flex gap-3">
              <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center text-sm font-bold text-primary-700 shrink-0 border border-primary-200 overflow-hidden">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  profile?.full_name?.charAt(0) || "👤"
                )}
              </div>
              <div className="flex-1 relative">
                <input
                  type="text"
                  placeholder="Add a comment..."
                  className="w-full bg-surface border border-edge rounded-full px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500 pr-10 shadow-sm"
                  value={commentInputs[viewImagePost.id] || ""}
                  onChange={(e) => setCommentInputs((prev) => ({ ...prev, [viewImagePost.id]: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && handlePostComment(viewImagePost.id)}
                />
                <button
                  onClick={() => handlePostComment(viewImagePost.id)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-primary-600 hover:text-primary-800 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 bg-black/95 backdrop-blur-sm z-[60] flex flex-col md:flex-row animate-in fade-in duration-200"
      onClick={() => setViewImagePost(null)}
    >
      {/* Mobile Close Button */}
      <button
        onClick={() => setViewImagePost(null)}
        aria-label="Close"
        className="md:hidden absolute top-4 left-4 z-[70] w-10 h-10 flex items-center justify-center bg-overlay text-white rounded-full hover:bg-surface/20 transition-colors"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Left pane: Image */}
      <div className="flex-1 flex items-center justify-center p-4 md:p-8 h-[50vh] md:h-full">
        {viewImagePost.image_url ? (
          <img
            src={viewImagePost.image_url}
            alt="Full size post attachment"
            className="w-full h-full object-contain pointer-events-none"
          />
        ) : (
          <div className="text-white/50 text-sm">No image available</div>
        )}
      </div>

      {/* Right pane: Details and Comments */}
      <div
        className="w-full md:w-[400px] h-[50vh] md:h-full bg-surface flex flex-col shadow-2xl relative shrink-0 rounded-t-3xl md:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Desktop Close Button */}
        <button
          onClick={() => setViewImagePost(null)}
          aria-label="Close"
          className="hidden md:flex absolute top-4 -left-12 z-[70] w-10 h-10 items-center justify-center bg-surface/10 text-white rounded-full hover:bg-surface/20 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header: Author & Timestamp */}
        <div className="px-5 py-4 border-b border-edge-soft flex items-center gap-3 shrink-0">
          <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center text-sm font-bold border border-edge text-primary-700 shrink-0 overflow-hidden">
            {viewImagePost.author?.avatar_url ? (
              <img src={viewImagePost.author.avatar_url} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              viewImagePost.author?.full_name?.split(" ").map((n: string) => n[0]).join("") || "👤"
            )}
          </div>
          <div>
            <p className="font-semibold text-fg text-sm">{viewImagePost.author?.full_name || "Unknown User"}</p>
            <p className="text-muted text-xs">
              {new Date(viewImagePost.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
          {/* Post Content */}
          <div className="px-5 py-4 border-b border-edge-soft">
            <p className="text-sm text-fg-2 leading-relaxed whitespace-pre-wrap break-words"><StickerText text={viewImagePost.content} /></p>
          </div>

          {/* Comments List */}
          <div className="px-5 py-4 space-y-5">
            {isLoading && (
              <p className="text-center text-2xs text-muted font-semibold uppercase tracking-widest animate-pulse">Loading comments...</p>
            )}

            {!isLoading && postComments.length === 0 && (
              <div className="text-center py-8">
                <div className="w-12 h-12 bg-canvas rounded-full flex items-center justify-center mx-auto mb-3">
                  <MessageCircle className="w-5 h-5 text-faint" />
                </div>
                <p className="text-sm font-medium text-muted">No comments yet</p>
                <p className="text-xs text-muted mt-1">Start the conversation.</p>
              </div>
            )}

            {postComments.map((comment: Comment) => (
              <div key={comment.id} className="space-y-3">
                {/* Parent Comment */}
                <div className="flex gap-3">
                  <div className="w-10 h-10 bg-surface-2 rounded-full flex items-center justify-center text-xs font-bold text-primary-600 shrink-0 border border-edge overflow-hidden">
                    {comment.user?.avatar_url ? (
                      <img src={comment.user.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      comment.user?.full_name?.charAt(0) || "👤"
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-fg"><UserName profile={comment.user} badgeSize="xs" /></p>
                    <p className="text-xs text-fg-2 mt-0.5 leading-relaxed break-words"><StickerText text={comment.content} size="sm" /></p>
                    <div className="flex items-center gap-3 mt-1.5 text-2xs font-semibold text-muted">
                      <span className="text-muted font-normal">
                        {new Date(comment.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).replace(',', '')}
                      </span>
                      <button onClick={() => handleCommentLike(comment.id, viewImagePost.id)} className={`hover:text-primary-600 transition-colors ${likedCommentIds.has(comment.id) ? "text-primary-600" : ""}`}>
                        Like {comment.likes_count > 0 && `(${comment.likes_count})`}
                      </button>
                      <button onClick={() => setReplyingToCommentId(replyingToCommentId === comment.id ? null : comment.id)} className="hover:text-primary-600 transition-colors">
                        Reply
                      </button>
                    </div>
                  </div>
                </div>

                {/* Replies */}
                {comment.replies && comment.replies.length > 0 && (
                  <div className="pl-11 space-y-3">
                    {comment.replies.map((reply: Comment) => (
                      <div key={reply.id} className="flex gap-3">
                        <div className="w-8 h-8 bg-surface-2 rounded-full flex items-center justify-center text-2xs font-bold text-primary-600 shrink-0 border border-edge overflow-hidden">
                          {reply.user?.avatar_url ? (
                            <img src={reply.user.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            reply.user?.full_name?.charAt(0) || "👤"
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-2xs font-semibold text-fg"><UserName profile={reply.user} badgeSize="xs" /></p>
                          <p className="text-xs text-fg-2 mt-0.5 leading-relaxed break-words"><StickerText text={reply.content} size="sm" /></p>
                          <div className="flex items-center gap-3 mt-1.5 text-2xs font-semibold text-muted">
                            <span className="text-muted font-normal">
                              {new Date(reply.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).replace(',', '')}
                            </span>
                            <button onClick={() => handleCommentLike(reply.id, viewImagePost.id)} className={`hover:text-primary-600 transition-colors ${likedCommentIds.has(reply.id) ? "text-primary-600" : ""}`}>
                              Like {reply.likes_count > 0 && `(${reply.likes_count})`}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply Input */}
                {replyingToCommentId === comment.id && (
                  <div className="pl-11 flex gap-3 mt-2 animate-in fade-in slide-in-from-top-1 duration-200">
                    <div className="flex-1 relative">
                      <input
                        type="text"
                        placeholder="Write a reply..."
                        className="w-full bg-canvas border border-edge rounded-full px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500 pr-8 shadow-sm"
                        value={commentInputs[comment.id] || ""}
                        onChange={(e) => setCommentInputs((prev) => ({ ...prev, [comment.id]: e.target.value }))}
                        onKeyDown={(e) => e.key === "Enter" && handlePostComment(viewImagePost.id, comment.id)}
                        autoFocus
                      />
                      <button
                        onClick={() => handlePostComment(viewImagePost.id, comment.id)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-primary-600 hover:text-primary-800 transition-colors"
                      >
                        <Send className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Action Bar (Like, Share) */}
        <div className="px-5 py-3 border-t border-edge-soft flex items-center justify-between shrink-0">
          <div className="flex gap-4">
            <button
              onClick={() => handleLike(viewImagePost.id)}
              className={`flex items-center gap-1.5 text-sm font-semibold transition-colors ${likedPostIds.has(viewImagePost.id) ? "text-primary-600" : "text-fg-2 hover:text-primary-600"}`}
            >
              <ThumbsUp className={`w-5 h-5 ${likedPostIds.has(viewImagePost.id) ? "fill-primary-600" : ""}`} />
            </button>
            <StickerPicker postId={viewImagePost.id} compact />
            <button
              onClick={() => setShareModalPost(viewImagePost)}
              className="flex items-center gap-1.5 text-fg-2 hover:text-primary-600 text-sm font-semibold transition-colors"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <PostReactionBar postId={viewImagePost.id} />
            <div className="text-xs font-semibold text-muted">
              {viewImagePost.likes_count || 0} likes • {viewImagePost.shares_count || 0} shares
            </div>
          </div>
        </div>

        {/* Add Comment Input */}
        <div className="p-4 border-t border-edge-soft bg-canvas shrink-0">
          <div className="flex gap-3">
            <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center text-sm font-bold text-primary-700 shrink-0 border border-primary-200 overflow-hidden">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                profile?.full_name?.charAt(0) || "👤"
              )}
            </div>
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Add a comment..."
                className="w-full bg-surface border border-edge rounded-full px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500 pr-10 shadow-sm"
                value={commentInputs[viewImagePost.id] || ""}
                onChange={(e) => setCommentInputs((prev) => ({ ...prev, [viewImagePost.id]: e.target.value }))}
                onKeyDown={(e) => e.key === "Enter" && handlePostComment(viewImagePost.id)}
              />
              <button
                onClick={() => handlePostComment(viewImagePost.id)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-primary-600 hover:text-primary-800 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
