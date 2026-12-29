import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { useQuery } from '@tanstack/react-query';
import RecordsPage from '@/Components/Common/RecordsPage';
import CommentsDialog from '@/Components/Admin/CommentsDialog';
import { adminApi } from '@/lib/adminTeam';
import { askedComments, withoutAsk } from '@/lib/adminComments';

/** Beside a record's name in the list, so nobody has to pick it to learn there are comments. */
function CommentCount({ count }) {
    if (!count) return null;
    return (
        <span className="admin-comment-count" title={`${count} ${count === 1 ? 'comment' : 'comments'}`}>
            <i className="fas fa-comment" aria-hidden="true" /> {count}
            <span className="sr-only">{count === 1 ? ' comment' : ' comments'}</span>
        </span>
    );
}

/**
 * RecordsPage for a list the admins can comment on: "Comments" among what can
 * be done with the picked record, how many there are beside its name, and the
 * comments themselves (App\AdminTeam\Comment). `?comments=5` opens record 5's,
 * which is where the bell leads, whatever page of the list it is on.
 *
 * @param {string}   on           what is listed (a key of Comment::SUBJECTS)
 * @param {Function} [canComment] (row) => boolean, for a list that mixes records
 * The rest goes to RecordsPage.
 */
export default function CommentedRecords({ on, canComment = () => true, record, columns, children, ...page }) {
    const { url } = usePage();
    const asked = askedComments(url);
    const [open, setOpen] = useState(asked);
    useEffect(() => { if (asked) setOpen(asked); }, [asked, url]);

    const { data: counts = {} } = useQuery({
        queryKey: ['comment-counts', on],
        queryFn: async () => (await adminApi.get('/comments/counts', { params: { on } })).data,
        staleTime: 15000,
    });
    const countOf = (row) => (canComment(row) ? counts[row.id] || 0 : 0);

    const close = () => {
        setOpen(null);
        // Reloading the page must not open them again.
        if (askedComments(window.location.href)) window.history.replaceState(window.history.state, '', withoutAsk(window.location.href));
    };

    return (
        <RecordsPage
            {...page}
            columns={columns.map((column) => (column.primary ? {
                ...column,
                render: (row) => (
                    <span className="admin-commented">
                        {column.render(row)}
                        <CommentCount count={countOf(row)} />
                    </span>
                ),
            } : column))}
            record={(row) => {
                const picked = record(row);
                const count = countOf(row);
                return {
                    ...picked,
                    actions: [...picked.actions, {
                        id: 'comments',
                        label: count ? `Comments (${count})` : 'Comments',
                        icon: 'fa-comment',
                        hidden: !canComment(row),
                        onClick: () => setOpen(String(row.id)),
                    }],
                };
            }}
        >
            {children}
            {open && <CommentsDialog key={`${on}-${open}`} on={on} id={open} onClose={close} />}
        </RecordsPage>
    );
}
