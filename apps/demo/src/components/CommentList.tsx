import { UserAvatar } from "./UserAvatar";

export type CommentRow = {
  comment: {
    _id: string;
    body: string;
    createdAt: number;
  };
  author: {
    _id: string;
    name: string;
    avatarColor: string;
  } | null;
};

/**
 * Comment thread. Benchmark T4 touches avatar + author display here.
 */
export function CommentList({ rows }: { rows: CommentRow[] }) {
  if (rows.length === 0) {
    return <p className="muted">No comments yet.</p>;
  }

  return (
    <ul className="comment-list">
      {rows.map(({ comment, author }) => (
        <li key={comment._id} className="comment-row">
          <UserAvatar
            name={author?.name ?? "Unknown"}
            color={author?.avatarColor ?? "#9ca3af"}
            size={32}
          />
          <div>
            <div className="comment-head">
              <strong>{author?.name ?? "Unknown"}</strong>
              <span className="muted">
                {new Date(comment.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="comment-body">{comment.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
