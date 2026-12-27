import React from 'react';
import '../../../css/dashboard-blocks.css';

export const DEFAULT_AVATAR = '/assets/img/avatars/default-avatar.png';

/** Comments or replies: [{ id, author|user, created_at, content, image_url?, can_delete? }]. */
export default function CommentList({ comments, empty, onDelete }) {
    if (!comments.length) return <p className="dash-note">{empty}</p>;
    return (
        <ul className="dash-comments">
            {comments.map((c) => (
                <li key={c.id}>
                    {c.user && <img src={c.user.avatar || DEFAULT_AVATAR} alt="" loading="lazy" />}
                    <div>
                        <p className="dash-comments__by">
                            <strong>{c.user?.name || c.author?.name || c.author}</strong> <span>{c.created_at}</span>
                            {c.can_delete && onDelete && (
                                <button type="button" onClick={() => onDelete(c.id)} aria-label="Delete this reply" title="Delete">
                                    <i className="fas fa-trash" aria-hidden="true" />
                                </button>
                            )}
                        </p>
                        <p className="dash-comments__text">{c.content}</p>
                        {c.image_url && <img src={c.image_url} alt="" className="dash-comments__image" loading="lazy" />}
                    </div>
                </li>
            ))}
        </ul>
    );
}

/** The foot of a thread: one line to answer in. `form` is a useForm with `content`. */
export function ReplyBar({ form, onSubmit, label = 'Reply', placeholder = 'Write a reply…' }) {
    return (
        <form className="dash-reply" onSubmit={onSubmit}>
            <input
                type="text"
                className="tfe-input"
                aria-label={placeholder.replace('…', '')}
                placeholder={placeholder}
                value={form.data.content}
                onChange={(e) => form.setData('content', e.target.value)}
                aria-invalid={form.errors.content ? true : undefined}
                title={form.errors.content}
                required
            />
            <button type="submit" className="tfe-btn tfe-btn--filled" disabled={form.processing || !form.data.content.trim()}>
                {form.processing ? 'Sending…' : label}
            </button>
        </form>
    );
}
