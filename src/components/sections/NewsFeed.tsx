"use client";

import React, { useMemo, useState } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { PostSkeleton } from "@/components/ui/Skeleton";
import {
  ThumbsUp, MessageCircle, Share2, Send, MoreVertical,
  Bookmark, ChevronDown, Pencil, Trash2, Check, X as XIcon
} from "lucide-react";
import { Post, Comment } from "@/types";
import { UserName } from "@/components/UserName";
import { PostReactionBar, StickerPicker } from "@/components/PostReactions";
import { StickerText, appendShortcode } from "@/components/StickerText";

export function NewsFeed() {
  const {
    user,
    profile,
    posts,
    activeTab,
    savedPostIds,
    likedPostIds,
    likedCommentIds,
    expandedPosts,
    setExpandedPosts,
    expandedComments,
    commentInputs,
    setCommentInputs,
    isCommentLoading,
    newPostContent,
    setNewPostContent,
    newPostImage,
    setNewPostImage,
    isPosting,
    replyingToCommentId,
    setReplyingToCommentId,
    handleCreatePost,
    handleLike,
    handleToggleSave,
    toggleComments,
    handlePostComment,
    handleCommentLike,
    setShareModalPost,
    hasMorePosts,
    isLoadingMorePosts,
    isDataLoading,
    loadMorePosts,
    handleEditPost,
    handleDeletePost,
    setViewImagePost,
  } = useDashboard();

  // Post action menu state
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  // Discover shuffle is computed separately so it only re-runs when `posts`
  // changes — not on unrelated state changes like saving/liking a post.
  const shuffledPosts = useMemo(() => {
    const base = [...posts];
    for (let i = base.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [base[i], base[j]] = [base[j], base[i]];
    }
    return base;
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (activeTab === "saved_posts") {
      return posts.filter((p) => savedPostIds.has(p.id));
    }
    if (activeTab === "feed_popular") {
      return [...posts].sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
    }
    if (activeTab === "feed_discover") {
      return shuffledPosts;
    }
    if (activeTab === "my_articles") {
      return posts.filter((p) => p.author_id === user?.id);
    }
    return posts;
  }, [posts, activeTab, savedPostIds, user?.id, shuffledPosts]);

  return (
    <>
      {/* Welcome Card */}
      <div className="bg-surface rounded-2xl border border-edge p-6 shadow-sm flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-fg tracking-tight">
            Good Morning, <span className="text-primary-600">{profile?.full_name?.split(" ")[0] || "Employee"}</span> 👋
          </h2>
          <p className="text-muted mt-1">Ready to explore what&apos;s new in the office today?</p>
        </div>
        <div className="hidden sm:block">
          <div className="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-3 py-1 rounded-full text-2xs font-bold border border-emerald-100 dark:border-emerald-500/30 tracking-tighter uppercase">
            ONLINE: {profile?.role || "STAKEHOLDER"}
          </div>
        </div>
      </div>

      {/* Create Post */}
      <div className="bg-surface rounded-2xl border border-edge p-5 shadow-sm space-y-4">
        <div className="flex gap-4">
          <div className="w-12 h-12 bg-primary-100 text-primary-700 rounded-full flex items-center justify-center text-sm font-semibold border border-primary-200 overflow-hidden shrink-0">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              profile?.full_name?.split(" ").map((n: string) => n[0]).join("") || "👤"
            )}
          </div>
          <input
            type="text"
            placeholder="Share an update or milestone..."
            className="flex-1 bg-canvas border border-edge rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all text-fg shadow-inner"
            value={newPostContent}
            onChange={(e) => setNewPostContent(e.target.value)}
          />
        </div>
        <div className="flex justify-between items-center pt-2 border-t border-edge-soft">
          <div className="flex gap-4 items-center">
            <label className="text-muted text-sm font-medium hover:text-primary-600 flex items-center gap-1 transition-colors cursor-pointer">
              📸 {newPostImage ? "Image Selected" : "Image"}
              <input 
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) setNewPostImage(e.target.files[0]);
                }} 
              />
            </label>
            {newPostImage && (
              <button onClick={() => setNewPostImage(null)} className="text-xs text-red-500 hover:underline">Remove</button>
            )}
            <StickerPicker
              compact
              align="left"
              onInsert={(code) => setNewPostContent(appendShortcode(newPostContent, code))}
            />
          </div>
          <button
            onClick={handleCreatePost}
            disabled={isPosting || (!newPostContent.trim() && !newPostImage)}
            className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-2 rounded-xl text-sm font-semibold transition-all shadow-md active:scale-95 disabled:opacity-50"
          >
            {isPosting ? "Posting..." : "Post Update"}
          </button>
        </div>
      </div>

      {/* Posts */}
      <div className="space-y-6">
        {posts.length === 0 && isDataLoading && (
          <>
            <PostSkeleton />
            <PostSkeleton />
            <PostSkeleton />
          </>
        )}
        {posts.length === 0 && !isDataLoading && (
          <div className="bg-surface rounded-2xl border border-edge p-12 text-center shadow-sm">
            <p className="text-sm font-medium text-fg">Nothing here yet</p>
            <p className="mt-1 text-sm text-muted">Be the first to share an update with your colleagues.</p>
          </div>
        )}

        {filteredPosts.length === 0 && posts.length > 0 && (
          <div className="bg-surface rounded-2xl border border-edge p-12 text-center shadow-sm">
            <p className="text-muted font-medium font-semibold uppercase tracking-widest text-2xs">No matches found in this category.</p>
          </div>
        )}

        {filteredPosts.map((post: Post) => {
          const isSharedPost = !!post.shared_post_id;
          let sharedData: any = post.shared_post || post.shared_post_id;
          if (Array.isArray(sharedData) && sharedData.length > 0) sharedData = sharedData[0];
          const hasSharedData = !!sharedData && typeof sharedData === "object" && sharedData.id;

          return (
            <div key={post.id} className="relative bg-surface rounded-2xl border border-edge shadow-sm hover:shadow-md transition-shadow overflow-hidden">
              {/* Shared Post Header */}
              {isSharedPost ? (
                <div className="px-6 pt-5 pb-3 flex items-center justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 bg-surface-2 rounded-full flex items-center justify-center text-xs font-bold border border-edge text-primary-700 shrink-0 overflow-hidden">
                      {post.author?.avatar_url ? (
                        <img src={post.author.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        post.author?.full_name?.split(" ").map((n: string) => n[0]).join("") || "👤"
                      )}
                    </div>
                    <div>
                      <p className="text-sm text-fg-2 leading-snug">
                        <UserName profile={post.author} className="font-semibold text-fg" />
                        {" shared "}
                        {hasSharedData ? (
                          <UserName profile={sharedData.author} className="font-semibold text-primary-600" />
                        ) : (
                          <span className="text-muted italic">a post</span>
                        )}
                        {"'s post"}
                      </p>
                      <p className="text-2xs text-muted mt-0.5">
                        {new Date(post.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                      {post.share_comment && (
                        <p className="text-sm text-fg-2 mt-2 leading-relaxed"><StickerText text={post.share_comment} /></p>
                      )}
                    </div>
                  </div>
                  <button className="text-muted hover:text-fg">
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="px-6 pt-5 pb-3 flex items-center justify-between">
                  <div className="flex gap-3 items-center">
                    <div className="w-12 h-12 bg-surface-2 rounded-lg flex items-center justify-center text-sm font-bold border border-edge text-primary-700 overflow-hidden shrink-0">
                      {post.author?.avatar_url ? (
                        <img src={post.author.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        post.author?.full_name?.split(" ").map((n: string) => n[0]).join("") || "👤"
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-fg">{post.author?.full_name || "Unknown User"}</p>
                      <p className="text-muted text-2xs">
                        {new Date(post.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                  {/* Only show menu for the current user's own posts */}
                  {post.author_id === user?.id && (
                    <div className="relative">
                      <button
                        onClick={() => setOpenMenuPostId(openMenuPostId === post.id ? null : post.id)}
                        className="text-muted hover:text-fg p-1 rounded-full hover:bg-surface-3 transition-colors"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>
                      {openMenuPostId === post.id && (
                        <>
                          {/* Invisible overlay to close menu on outside click */}
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => setOpenMenuPostId(null)}
                          />
                          <div className="absolute right-0 top-8 z-20 bg-surface rounded-xl border border-edge shadow-lg overflow-hidden w-36 animate-in fade-in zoom-in-95 duration-100">
                            <button
                              onClick={() => {
                                setEditingPostId(post.id);
                                setEditContent(post.content);
                                setOpenMenuPostId(null);
                              }}
                              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-fg-2 hover:bg-surface-2 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5 text-muted" /> Edit
                            </button>
                            <button
                              onClick={() => {
                                setOpenMenuPostId(null);
                                if (confirm("Delete this post? This cannot be undone.")) {
                                  handleDeletePost(post.id);
                                }
                              }}
                              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/20 dark:hover:bg-red-500/15 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Embedded Original Post (for shares) */}
              {isSharedPost && (
                <div className="mx-5 mb-3 rounded-2xl border border-edge bg-canvas overflow-hidden">
                  {hasSharedData ? (
                    <>
                      <div className="px-5 pt-4 pb-2 flex gap-3 items-center">
                        <div className="w-11 h-11 bg-primary-100 rounded-full flex items-center justify-center text-xs font-bold text-primary-700 border border-primary-200 shrink-0 overflow-hidden">
                          {sharedData.author?.avatar_url ? (
                            <img src={sharedData.author.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            sharedData.author?.full_name?.split(" ").map((n: string) => n[0]).join("") || "👤"
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-fg"><UserName profile={sharedData.author} /></p>
                          <p className="text-2xs text-muted">
                            {new Date(sharedData.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                      </div>
                      <div className="px-5 pb-4 text-sm text-fg-2 leading-relaxed">
                        <p className={expandedPosts.has(sharedData.id) ? "" : "line-clamp-4"}><StickerText text={sharedData.content} /></p>
                        {!expandedPosts.has(sharedData.id) && (sharedData.content?.length || 0) > 200 && (
                          <button
                            onClick={() => setExpandedPosts(new Set([...Array.from(expandedPosts), sharedData.id]))}
                            className="text-primary-600 text-xs font-semibold mt-1 hover:underline"
                          >
                            Read more
                          </button>
                        )}
                        {sharedData.image_url && (
                          <div
                            className="mt-3 rounded-xl overflow-hidden border border-edge-soft bg-fg/5 cursor-pointer hover:opacity-95 transition-opacity"
                            onClick={() => setViewImagePost(sharedData)}
                          >
                            <img src={sharedData.image_url} alt="Shared post attachment" className="w-full h-auto object-contain max-h-64" />
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="px-5 py-6 text-center">
                      <p className="text-xs text-muted italic">This shared content is currently unavailable.</p>
                    </div>
                  )}
                </div>
              )}

              {/* Normal Post Content */}
              {!isSharedPost && (
                <div className="px-6 pb-2 text-fg-2 text-sm leading-relaxed">
                  {editingPostId === post.id ? (
                    /* Inline edit mode */
                    <div className="space-y-2">
                      <textarea
                        rows={4}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full bg-canvas border border-primary-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none text-fg"
                        autoFocus
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => { setEditingPostId(null); setEditContent(""); }}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-fg-2 bg-surface-2 hover:bg-surface-3 rounded-lg transition-colors"
                        >
                          <XIcon className="w-3 h-3" /> Cancel
                        </button>
                        <button
                          onClick={async () => {
                            if (!editContent.trim()) return;
                            await handleEditPost(post.id, editContent.trim());
                            setEditingPostId(null);
                            setEditContent("");
                          }}
                          disabled={!editContent.trim()}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Normal read mode */
                    <>
                      <p className={expandedPosts.has(post.id) ? "" : "line-clamp-6"}><StickerText text={post.content} /></p>
                      {!expandedPosts.has(post.id) && (post.content?.length || 0) > 300 && (
                        <button
                          onClick={() => setExpandedPosts(new Set([...Array.from(expandedPosts), post.id]))}
                          className="text-primary-600 text-xs font-semibold mt-1 hover:underline"
                        >
                          Read more
                        </button>
                      )}
                      {post.image_url && (
                        <div
                          className="mt-3 rounded-xl overflow-hidden border border-edge-soft bg-fg/5 cursor-pointer hover:opacity-95 transition-opacity"
                          onClick={() => setViewImagePost(post)}
                        >
                          <img src={post.image_url} alt="Post attachment" className="w-full h-auto object-contain max-h-96" />
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Stats Row */}
              <div className="px-6 py-2 flex items-center justify-between gap-4 border-t border-edge-soft">
                <PostReactionBar postId={post.id} />
                <div className="flex items-center gap-4 ml-auto">
                  <span className="text-2xs text-muted flex items-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5" /> {post.comments_count || 0} Comments
                  </span>
                  <span className="text-2xs text-muted flex items-center gap-1">
                    <Share2 className="w-3.5 h-3.5" /> {post.shares_count || 0} Shares
                  </span>
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex items-center border-t border-edge-soft">
                <button
                  onClick={() => handleLike(post.id)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold transition-colors hover:bg-surface-2 ${likedPostIds.has(post.id) ? "text-primary-600" : "text-muted hover:text-primary-600"}`}
                >
                  <ThumbsUp className={`w-4 h-4 ${likedPostIds.has(post.id) ? "fill-primary-600" : ""}`} />
                  {post.likes_count || "Like"}
                </button>
                <div className="w-px h-8 bg-surface-2" />
                <StickerPicker postId={post.id} />
                <div className="w-px h-8 bg-surface-2" />
                <button
                  onClick={() => toggleComments(post.id)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold transition-colors hover:bg-surface-2 ${expandedComments[post.id] ? "text-primary-600" : "text-muted hover:text-primary-600"}`}
                >
                  <MessageCircle className="w-4 h-4" /> Comment
                </button>
                <div className="w-px h-8 bg-surface-2" />
                <button
                  onClick={() => setShareModalPost(post)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 text-muted hover:bg-surface-2 hover:text-primary-600 text-sm font-semibold transition-colors"
                >
                  <Share2 className="w-4 h-4" /> Share
                </button>
              </div>

              {/* Save Button */}
              <div className="absolute top-4 right-12">
                <button onClick={() => handleToggleSave(post.id)}>
                  <Bookmark className={`w-4 h-4 ${savedPostIds.has(post.id) ? "fill-amber-600 text-amber-600 dark:text-amber-400" : "text-muted hover:text-amber-600 dark:hover:text-amber-400 transition-colors"}`} />
                </button>
              </div>

              {/* Comment Section */}
              {expandedComments[post.id] && (
                <div className="px-6 pb-5 pt-3 border-t border-edge-soft bg-canvas/50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="space-y-4 mb-4">
                    {expandedComments[post.id].map((comment: Comment) => (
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
                          <div className="flex-1">
                            <div className="bg-surface rounded-2xl px-4 py-2.5 shadow-sm border border-edge-soft inline-block min-w-[200px]">
                              <p className="text-xs font-semibold text-fg"><UserName profile={comment.user} badgeSize="xs" /></p>
                              <p className="text-xs text-fg-2 mt-0.5 leading-relaxed"><StickerText text={comment.content} size="sm" /></p>
                            </div>
                            <div className="flex items-center gap-4 mt-1 ml-2 text-2xs font-semibold text-muted">
                              <button onClick={() => handleCommentLike(comment.id, post.id)} className={`hover:text-primary-600 transition-colors ${likedCommentIds.has(comment.id) ? "text-primary-600" : ""}`}>
                                Like {comment.likes_count > 0 && `(${comment.likes_count})`}
                              </button>
                              <button onClick={() => setReplyingToCommentId(replyingToCommentId === comment.id ? null : comment.id)} className="hover:text-primary-600 transition-colors">
                                Reply
                              </button>
                              <span className="text-muted font-normal">{new Date(comment.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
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
                                <div className="flex-1">
                                  <div className="bg-surface rounded-2xl px-3 py-2 shadow-sm border border-edge-soft inline-block min-w-[150px]">
                                    <p className="text-2xs font-semibold text-fg"><UserName profile={reply.user} badgeSize="xs" /></p>
                                    <p className="text-xs text-fg-2 mt-0.5 leading-relaxed"><StickerText text={reply.content} size="sm" /></p>
                                  </div>
                                  <div className="flex items-center gap-4 mt-1 ml-2 text-2xs font-semibold text-muted">
                                    <button onClick={() => handleCommentLike(reply.id, post.id)} className={`hover:text-primary-600 transition-colors ${likedCommentIds.has(reply.id) ? "text-primary-600" : ""}`}>
                                      Like {reply.likes_count > 0 && `(${reply.likes_count})`}
                                    </button>
                                    <span className="text-muted font-normal">{new Date(reply.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Reply Input */}
                        {replyingToCommentId === comment.id && (
                          <div className="pl-11 flex gap-3 mt-2 animate-in fade-in slide-in-from-top-1 duration-200">
                            <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center text-2xs font-bold text-primary-700 shrink-0 border border-primary-200 overflow-hidden">
                              {profile?.avatar_url ? (
                                <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                              ) : (
                                profile?.full_name?.charAt(0) || "👤"
                              )}
                            </div>
                            <div className="flex-1 relative">
                              <input
                                type="text"
                                placeholder="Write a reply..."
                                className="w-full bg-surface border border-edge rounded-full px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500 pr-8 shadow-sm"
                                value={commentInputs[comment.id] || ""}
                                onChange={(e) => setCommentInputs((prev) => ({ ...prev, [comment.id]: e.target.value }))}
                                onKeyDown={(e) => e.key === "Enter" && handlePostComment(post.id, comment.id)}
                                autoFocus
                              />
                              <button
                                onClick={() => handlePostComment(post.id, comment.id)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-primary-600 hover:text-primary-800 transition-colors"
                              >
                                <Send className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                    {isCommentLoading[post.id] && (
                      <p className="text-center text-2xs text-muted font-semibold uppercase tracking-widest animate-pulse">Loading comments...</p>
                    )}
                    {expandedComments[post.id].length === 0 && !isCommentLoading[post.id] && (
                      <p className="text-center text-2xs text-muted font-semibold uppercase tracking-widest py-2">No comments yet — be the first!</p>
                    )}
                  </div>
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
                        placeholder="Write a comment..."
                        className="w-full bg-surface border border-edge rounded-full px-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500 pr-16 shadow-sm"
                        value={commentInputs[post.id] || ""}
                        onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))}
                        onKeyDown={(e) => e.key === "Enter" && handlePostComment(post.id)}
                      />
                      <div className="absolute right-9 top-1/2 -translate-y-1/2">
                        <StickerPicker
                          compact
                          align="right"
                          onInsert={(code) =>
                            setCommentInputs((prev) => ({ ...prev, [post.id]: appendShortcode(prev[post.id] || "", code) }))
                          }
                        />
                      </div>
                      <button
                        onClick={() => handlePostComment(post.id)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-primary-600 hover:text-primary-800 transition-colors"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Load More Posts */}
      {(hasMorePosts || isLoadingMorePosts) && (
        <div className="flex justify-center pt-2 pb-4">
          <button
            onClick={loadMorePosts}
            disabled={isLoadingMorePosts}
            className="bg-surface border border-edge hover:border-primary-400 hover:bg-primary-50 text-fg-2 hover:text-primary-700 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isLoadingMorePosts ? (
              <>
                <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600" />
                Loading…
              </>
            ) : (
              "Load More Posts"
            )}
          </button>
        </div>
      )}
    </>
  );
}
