import { FC, memo, useState } from "react";
import { Card, CardBody, Divider, Avatar, Button, Textarea } from "@heroui/react";
import { formatDistanceToNow } from "date-fns";
import { CommunityComment } from "@/types/Community";
import VoteButton from "./VoteButton";
import { Reply, Trash2, Edit2 } from "lucide-react";

interface CommunityCommentCardProps {
  comment: CommunityComment;
  isNested?: boolean;
  /** Logged-in user's id; edit/delete controls show only on that user's own comments and replies. */
  currentUserId?: number | null;
  /** Called with the id of the comment or reply that was voted on. */
  onVote?: (commentId: number) => void;
  onReply?: (parentId: number) => void;
  onEdit?: (id: number, body: string) => void;
  onDelete?: (id: number) => void;
  /** Id of the comment whose vote request is in flight. */
  votingId?: number | null;
  isLoggedIn?: boolean;
}

const CommunityCommentCard: FC<CommunityCommentCardProps> = memo(
  ({
    comment,
    isNested = false,
    currentUserId = null,
    onVote,
    onReply,
    onEdit,
    onDelete,
    votingId = null,
    isLoggedIn = false,
  }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editBody, setEditBody] = useState(comment.body);
    const isOwner = currentUserId != null && comment.author?.id === currentUserId;
    const isLoading = votingId === comment.id;

    const handleSaveEdit = () => {
      if (editBody.trim() && editBody.trim() !== comment.body) {
        onEdit?.(comment.id, editBody.trim());
      }
      setIsEditing(false);
    };

    return (
      <Card className={`border-2 border-gray-100 shadow-none ${isNested ? "ml-6 mt-3" : ""}`}>
        <CardBody className="gap-3">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 flex-1">
              <Avatar
                src={comment.author.profile_image}
                name={comment.author.name}
                size="sm"
              />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{comment.author.name}</div>
                <div className="text-xs text-gray-600">
                  {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                </div>
              </div>
            </div>
            {isOwner && (
              <div className="flex gap-1">
                <Button
                  isIconOnly
                  variant="light"
                  size="sm"
                  onClick={() => setIsEditing(!isEditing)}
                >
                  <Edit2 size={14} />
                </Button>
                <Button
                  isIconOnly
                  variant="light"
                  size="sm"
                  className="text-danger"
                  onClick={() => onDelete?.(comment.id)}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            )}
          </div>

          {/* Body */}
          {isEditing ? (
            <div className="gap-2 flex flex-col">
              <Textarea
                value={editBody}
                onValueChange={setEditBody}
                minRows={3}
                placeholder="Edit your comment..."
              />
              <div className="flex gap-2 justify-end">
                <Button size="sm" variant="bordered" onClick={() => setIsEditing(false)}>
                  Cancel
                </Button>
                <Button size="sm" color="primary" onClick={handleSaveEdit}>
                  Save
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-800 break-words whitespace-pre-wrap">{comment.body}</p>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-3">
              <VoteButton
                count={comment.upvotes_count}
                hasVoted={comment.has_voted}
                loading={isLoading}
                disabled={!isLoggedIn}
                onVote={() => onVote?.(comment.id)}
                tooltipMessage="Login to upvote"
              />
              {isLoggedIn && !isNested && (
                <Button
                  isIconOnly
                  variant="light"
                  size="sm"
                  onClick={() => onReply?.(comment.id)}
                >
                  <Reply size={14} />
                </Button>
              )}
            </div>
          </div>
        </CardBody>

        {/* Nested Replies */}
        {comment.replies && comment.replies.length > 0 && (
          <div className="ml-6 mt-3 space-y-3">
            <Divider />
            {comment.replies.map((reply) => (
              <CommunityCommentCard
                key={reply.id}
                comment={reply}
                isNested
                currentUserId={currentUserId}
                onVote={onVote}
                onEdit={onEdit}
                onDelete={onDelete}
                votingId={votingId}
                isLoggedIn={isLoggedIn}
              />
            ))}
          </div>
        )}
      </Card>
    );
  },
);

CommunityCommentCard.displayName = "CommunityCommentCard";

export default CommunityCommentCard;
