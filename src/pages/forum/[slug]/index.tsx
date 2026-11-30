import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSelector } from "react-redux";
import useSWR from "swr";
import { Avatar, Button, Skeleton, addToast } from "@heroui/react";
import { ArrowLeft, Lock, MessageSquare, Eye, Pin } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { RootState } from "@/lib/redux/store";
import {
  getForumTopic,
  getForumComments,
  createForumComment,
  updateForumComment,
  deleteForumComment,
  toggleForumVote,
} from "@/routes/api";
import { CommunityComment, CommunityTopicDetail } from "@/types/Community";
import CommunityCommentCard from "@/components/Community/CommunityCommentCard";
import AddCommentForm from "@/components/Community/AddCommentForm";
import VoteButton from "@/components/Community/VoteButton";
import LandingLayout from "@/layouts/landing";
import { NextPageWithLayout } from "@/types";

type CommentPayload = { forum_topic_id: number; body: string; parent_id?: number };

/** Apply `fn` to the comment (or nested reply) with the given id. */
function updateCommentTree(
  list: CommunityComment[],
  id: number,
  fn: (c: CommunityComment) => CommunityComment,
): CommunityComment[] {
  return list.map((c) => {
    if (c.id === id) return fn(c);
    if (c.replies?.length) return { ...c, replies: updateCommentTree(c.replies, id, fn) };
    return c;
  });
}

function TopicSkeleton() {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 flex flex-col gap-4">
      <Skeleton className="h-4 w-24 rounded" />
      <Skeleton className="h-7 w-3/4 rounded" />
      <div className="flex items-center gap-3">
        <Skeleton className="w-10 h-10 rounded-full" />
        <Skeleton className="h-3 w-32 rounded" />
      </div>
      <Skeleton className="h-4 w-full rounded" />
      <Skeleton className="h-4 w-full rounded" />
      <Skeleton className="h-4 w-2/3 rounded" />
    </div>
  );
}

const ForumTopicPage: NextPageWithLayout = () => {
  const router = useRouter();
  const slug = typeof router.query.slug === "string" ? router.query.slug : null;
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const currentUserId = useSelector((state: RootState) => state.auth.user?.id ?? null);

  // Each fetch of this endpoint increments the topic's view count, so don't
  // refetch on window focus / reconnect.
  const { data: topicRes, isLoading } = useSWR(
    slug ? `forum/topic/${slug}` : null,
    () => getForumTopic(slug as string),
    { revalidateOnFocus: false, revalidateOnReconnect: false, revalidateIfStale: false },
  );

  const [topic, setTopic] = useState<CommunityTopicDetail | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [posting, setPosting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [votingTopic, setVotingTopic] = useState(false);
  const [votingCommentId, setVotingCommentId] = useState<number | null>(null);

  useEffect(() => {
    if (topicRes?.success && topicRes.data) {
      setTopic(topicRes.data);
      setComments(topicRes.data.comments?.data ?? []);
      setPage(topicRes.data.comments?.current_page ?? 1);
      setLastPage(topicRes.data.comments?.last_page ?? 1);
    }
  }, [topicRes]);

  const notFound = !isLoading && slug && topicRes && (!topicRes.success || !topicRes.data);

  /** Reload top-level comments (with replies) from page 1 after a change. */
  const reloadComments = async () => {
    if (!topic) return;
    const res = await getForumComments({ topic_id: topic.id, page: 1 });
    if (res?.success && res.data) {
      setComments(Array.isArray(res.data.data) ? res.data.data : []);
      setPage(res.data.current_page ?? 1);
      setLastPage(res.data.last_page ?? 1);
    }
  };

  const loadMore = async () => {
    if (!topic || page >= lastPage) return;
    setLoadingMore(true);
    try {
      const res = await getForumComments({ topic_id: topic.id, page: page + 1 });
      if (res?.success && res.data) {
        const more = Array.isArray(res.data.data) ? res.data.data : [];
        setComments((prev) => [...prev, ...more.filter((m) => !prev.some((p) => p.id === m.id))]);
        setPage(res.data.current_page ?? page + 1);
        setLastPage(res.data.last_page ?? lastPage);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const handleTopicVote = async () => {
    if (!topic || !isLoggedIn) return;
    setVotingTopic(true);
    try {
      const res = await toggleForumVote({ votable_type: "topic", votable_id: topic.id });
      if (res?.success && res.data) {
        setTopic({ ...topic, has_voted: res.data.voted, upvotes_count: res.data.upvotes_count });
      } else {
        addToast({ title: res?.message || "Could not register your vote", color: "danger" });
      }
    } finally {
      setVotingTopic(false);
    }
  };

  const handleCommentVote = async (commentId: number) => {
    if (!isLoggedIn) return;
    setVotingCommentId(commentId);
    try {
      const res = await toggleForumVote({ votable_type: "comment", votable_id: commentId });
      const result = res?.success ? res.data : null;
      if (result) {
        setComments((prev) =>
          updateCommentTree(prev, commentId, (c) => ({
            ...c,
            has_voted: result.voted,
            upvotes_count: result.upvotes_count,
          })),
        );
      } else {
        addToast({ title: res?.message || "Could not register your vote", color: "danger" });
      }
    } finally {
      setVotingCommentId(null);
    }
  };

  const handlePostComment = async (data: CommentPayload) => {
    setPosting(true);
    try {
      const res = await createForumComment(data);
      if (res?.success) {
        addToast({ title: data.parent_id ? "Reply posted" : "Comment posted", color: "success" });
        setReplyingTo(null);
        setTopic((t) => (t ? { ...t, comments_count: t.comments_count + 1 } : t));
        await reloadComments();
      } else {
        addToast({ title: res?.message || "Failed to post comment", color: "danger" });
      }
    } finally {
      setPosting(false);
    }
  };

  const handleEditComment = async (id: number, body: string) => {
    const res = await updateForumComment(id, body);
    if (res?.success) {
      setComments((prev) => updateCommentTree(prev, id, (c) => ({ ...c, body })));
      addToast({ title: "Comment updated", color: "success" });
    } else {
      addToast({ title: res?.message || "Failed to update comment", color: "danger" });
    }
  };

  const handleDeleteComment = async (id: number) => {
    if (!window.confirm("Delete this comment?")) return;
    const res = await deleteForumComment(id);
    if (res?.success) {
      addToast({ title: "Comment deleted", color: "success" });
      setTopic((t) => (t ? { ...t, comments_count: Math.max(0, t.comments_count - 1) } : t));
      await reloadComments();
    } else {
      addToast({ title: res?.message || "Failed to delete comment", color: "danger" });
    }
  };

  return (
    <div className="max-w-screen-md mx-auto px-4 sm:px-6 py-8">
      <Head>
        <title>{topic ? `${topic.title} | Community` : "Community"}</title>
      </Head>

      <Link
        href="/community"
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-primary mb-5"
      >
        <ArrowLeft size={16} />
        Back to Community
      </Link>

      {isLoading || (!topic && !notFound) ? (
        <TopicSkeleton />
      ) : notFound || !topic ? (
        <div className="bg-white border border-gray-200 rounded-xl flex flex-col items-center justify-center py-20 text-center px-4">
          <MessageSquare size={40} className="text-gray-200 mb-3" />
          <p className="text-sm font-medium text-gray-600">This discussion could not be found</p>
          <p className="text-xs text-gray-400 mt-1">It may have been removed or the link is incorrect.</p>
          <Button as={Link} href="/community" size="sm" color="primary" variant="flat" className="mt-4">
            Browse discussions
          </Button>
        </div>
      ) : (
        <>
          {/* ── Topic ── */}
          <article className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-2 flex-wrap mb-3">
              {topic.category && (
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold text-white leading-none"
                  style={{ backgroundColor: topic.category.color ?? "#6b7280" }}
                >
                  {topic.category.name}
                </span>
              )}
              {topic.is_pinned && (
                <span className="inline-flex items-center gap-1 text-xs text-amber-600">
                  <Pin size={12} /> Pinned
                </span>
              )}
              {topic.is_locked && (
                <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                  <Lock size={12} /> Locked
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 break-words">{topic.title}</h1>

            <div className="flex items-center gap-3 mt-4">
              <Avatar src={topic.author?.profile_image} name={topic.author?.name} size="sm" />
              <div className="text-sm">
                <div className="font-medium text-gray-800">{topic.author?.name}</div>
                <div className="text-xs text-gray-500">
                  {formatDistanceToNow(new Date(topic.created_at), { addSuffix: true })}
                </div>
              </div>
            </div>

            <div className="mt-5 text-[15px] leading-relaxed text-gray-800 whitespace-pre-wrap break-words">
              {topic.body}
            </div>

            <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
              <div className="flex items-center gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <MessageSquare size={14} /> {topic.comments_count}
                </span>
                <span className="flex items-center gap-1">
                  <Eye size={14} /> {topic.views_count}
                </span>
              </div>
              <VoteButton
                count={topic.upvotes_count}
                hasVoted={topic.has_voted}
                loading={votingTopic}
                disabled={!isLoggedIn}
                onVote={handleTopicVote}
                tooltipMessage="Login to upvote"
              />
            </div>
          </article>

          {/* ── Comments ── */}
          <section className="mt-8">
            <h2 className="text-base font-semibold text-gray-900 mb-4">
              {topic.comments_count} {topic.comments_count === 1 ? "Reply" : "Replies"}
            </h2>

            {topic.is_locked ? (
              <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 mb-4">
                <Lock size={14} /> This discussion is locked. New replies are disabled.
              </div>
            ) : isLoggedIn ? (
              <div className="mb-5">
                <AddCommentForm
                  topicId={topic.id}
                  isLoading={posting && replyingTo === null}
                  onSubmit={handlePostComment}
                />
              </div>
            ) : (
              <div className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 mb-4">
                Log in to join the discussion.
              </div>
            )}

            {comments.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">
                No replies yet{!topic.is_locked && isLoggedIn ? " — be the first to reply." : "."}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {comments.map((comment) => (
                  <div key={comment.id}>
                    <CommunityCommentCard
                      comment={comment}
                      currentUserId={currentUserId}
                      isLoggedIn={isLoggedIn && !topic.is_locked}
                      votingId={votingCommentId}
                      onVote={handleCommentVote}
                      onReply={(id) => setReplyingTo(replyingTo === id ? null : id)}
                      onEdit={handleEditComment}
                      onDelete={handleDeleteComment}
                    />
                    {replyingTo === comment.id && !topic.is_locked && isLoggedIn && (
                      <div className="ml-6 mt-2">
                        <AddCommentForm
                          topicId={topic.id}
                          parentId={comment.id}
                          isLoading={posting}
                          onSubmit={handlePostComment}
                          placeholder={`Reply to ${comment.author?.name ?? "this comment"}...`}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {page < lastPage && (
              <div className="flex justify-center mt-5">
                <Button variant="flat" size="sm" onPress={loadMore} isLoading={loadingMore}>
                  Load more replies
                </Button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

ForumTopicPage.getLayout = (page) => (
  <LandingLayout showCTABanner={false}>{page}</LandingLayout>
);

export default ForumTopicPage;
