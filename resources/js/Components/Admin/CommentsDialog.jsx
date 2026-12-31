import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { usePermissions } from '@okjt/ui';
import TfeModal from '@/Components/Common/TfeModal';
import { SkeletonText } from '@/Components/Common/Skeleton';
import { adminApi } from '@/lib/adminTeam';
import { countAll, withoutHidden } from '@/lib/adminComments';
import { scheduleUndoable, UNDO_WINDOW_MS } from '@okjt/ui/helpers';
import { formatDateTime } from '@/lib/utils';
import '../../../css/admin-comments.css';

const FORM = 'admin-comment-form';
const failed = (e) => toast.error(e.response?.data?.message || 'That did not go through. Try again.');

function Comment({ comment, onReply, onSave, onDelete }) {
    const [draft, setDraft] = useState(null); // the words while they are being changed
    const save = async (e) => {
        e.preventDefault();
        if (await onSave(comment, draft)) setDraft(null);
    };

    return (
        <div className="admin-comment__item">
            <p className="admin-comment__by">
                <strong>{comment.author?.name || 'Someone who left'}</strong>
                <span>{formatDateTime(comment.created_at)}{comment.edited && ' · edited'}</span>
            </p>
            {draft === null ? <p className="admin-comment__body">{comment.body}</p> : (
                <form onSubmit={save}>
                    <textarea className="tfe-textarea" rows={3} maxLength={5000} required autoFocus aria-label="Your comment" value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <span className="admin-comment__actions">
                        <button type="submit" disabled={!draft.trim()}>Save</button>
                        <button type="button" onClick={() => setDraft(null)}>Cancel</button>
                    </span>
                </form>
            )}
            {draft === null && (onReply || comment.may_edit || comment.may_delete) && (
                <span className="admin-comment__actions">
                    {onReply && <button type="button" onClick={onReply}>Reply</button>}
                    {comment.may_edit && <button type="button" onClick={() => setDraft(comment.body)}>Edit</button>}
                    {comment.may_delete && <button type="button" onClick={() => onDelete(comment)}>Delete</button>}
                </span>
            )}
        </div>
    );
}

/**
 * What the admins say to each other about one record. Those already in the
 * conversation are told of a new comment in the bell, and whoever is picked
 * under "Let know". Mount it only while it is open.
 */
export default function CommentsDialog({ on, id, onClose }) {
    const { canEdit } = usePermissions();
    const queries = useQueryClient();
    const key = ['comments', on, id];
    const { data, error } = useQuery({
        queryKey: key,
        queryFn: async () => (await adminApi.get('/comments', { params: { on, id } })).data,
        refetchInterval: 20000,
        retry: false,
    });
    const [body, setBody] = useState('');
    const [replyTo, setReplyTo] = useState(null);
    const [told, setTold] = useState([]);
    const [sending, setSending] = useState(false);
    const [hidden, setHidden] = useState(() => new Set());
    const box = useRef(null);
    const end = useRef(null);

    const refresh = () => Promise.all([
        queries.invalidateQueries({ queryKey: key }),
        queries.invalidateQueries({ queryKey: ['comment-counts', on] }),
    ]);

    const send = async (e) => {
        e.preventDefault();
        setSending(true);
        try {
            await adminApi.post('/comments', { on, id, body, parent_id: replyTo?.id, tell: told });
            setBody('');
            setReplyTo(null);
            setTold([]);
            await refresh();
            if (!replyTo) end.current?.scrollIntoView({ block: 'nearest' });
        } catch (err) {
            failed(err);
        } finally {
            setSending(false);
        }
    };

    const save = async (comment, words) => {
        try {
            await adminApi.patch(`/comments/${comment.id}`, { body: words });
            await refresh();
            return true;
        } catch (err) {
            failed(err);
            return false;
        }
    };

    // Undo, not "are you sure?": it is sent once the time to undo is over, or
    // when the comments are closed.
    const pending = useRef(new Map());
    useEffect(() => () => pending.current.forEach((job) => job.flush()), []);
    const hide = (comment, yes) => setHidden((was) => {
        const next = new Set(was);
        if (yes) next.add(comment.id); else next.delete(comment.id);
        return next;
    });
    const remove = (comment) => {
        hide(comment, true);
        const job = scheduleUndoable({
            commit: () => {
                pending.current.delete(comment.id);
                adminApi.delete(`/comments/${comment.id}`).then(refresh).catch((err) => { hide(comment, false); failed(err); });
            },
        });
        pending.current.set(comment.id, job);
        toast('Comment deleted', {
            duration: UNDO_WINDOW_MS,
            action: { label: 'Undo', onClick: () => { if (job.undo()) { pending.current.delete(comment.id); hide(comment, false); } } },
        });
    };

    const reply = (comment) => { setReplyTo(comment); box.current?.focus(); };
    const comments = withoutHidden(data?.comments || [], hidden);
    const total = countAll(comments);

    return (
        <TfeModal
            open
            onClose={onClose}
            closeOnBackdrop={!body}
            label="Between admins"
            title={data?.name || (error ? 'Not found' : 'Loading…')}
            tabs={[{ id: 'comments', label: 'Comments', icon: 'fas fa-comment', badge: total || undefined }]}
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose}>Close</button>
                    {canEdit && data && (
                        <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={sending || !body.trim()}>
                            {sending ? 'Sending…' : replyTo ? 'Reply' : 'Comment'}
                        </button>
                    )}
                </>
            )}
        >
            {!data && !error && <SkeletonText lines={4} />}
            {error && <p className="tfe-muted">{error.response?.data?.message || 'The comments could not be loaded. Close this and try again.'}</p>}
            {data && total === 0 && (
                <p className="admin-comment__none">No comments yet. Only admins see what is written here.</p>
            )}
            <ul className="admin-comment">
                {comments.map((comment) => (
                    <li key={comment.id}>
                        <Comment comment={comment} onReply={canEdit ? () => reply(comment) : null} onSave={save} onDelete={remove} />
                        {comment.replies.length > 0 && (
                            <ul>
                                {comment.replies.map((r) => <li key={r.id}><Comment comment={r} onSave={save} onDelete={remove} /></li>)}
                            </ul>
                        )}
                    </li>
                ))}
            </ul>
            {canEdit && data && (
                <form id={FORM} onSubmit={send} className="admin-comment__form">
                    <div className="tfe-form-field">
                        <label className="tfe-form-label" htmlFor="admin-comment-body">
                            {replyTo ? `Reply to ${replyTo.author?.name || 'the comment'}` : 'Add a comment'}
                        </label>
                        <textarea id="admin-comment-body" ref={box} className="tfe-textarea" rows={3} maxLength={5000} required value={body} onChange={(e) => setBody(e.target.value)} />
                        {replyTo && <span className="admin-comment__actions"><button type="button" onClick={() => setReplyTo(null)}>Make it a new comment instead</button></span>}
                    </div>
                    {data.people.length > 0 && (
                        <fieldset className="admin-comment__tell">
                            <legend className="tfe-form-label">Let know</legend>
                            {data.people.map((person) => (
                                <label key={person.id}>
                                    <input
                                        type="checkbox"
                                        checked={told.includes(person.id)}
                                        onChange={(e) => setTold(e.target.checked ? [...told, person.id] : told.filter((t) => t !== person.id))}
                                    />
                                    {person.name}
                                </label>
                            ))}
                        </fieldset>
                    )}
                </form>
            )}
            <span ref={end} />
        </TfeModal>
    );
}
