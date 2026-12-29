/** Comments between admins (App\AdminTeam\Comment): what needs no screen. */

/** The record whose comments an address asks for (`?comments=5`), or null. */
export const askedComments = (url) => new URL(url, 'http://x').searchParams.get('comments') || null;

/** The same address without that. */
export function withoutAsk(url) {
    const next = new URL(url, 'http://x');
    next.searchParams.delete('comments');
    return `${next.pathname}${next.search}${next.hash}`;
}

export const countAll = (comments) => comments.reduce((sum, c) => sum + 1 + c.replies.length, 0);

/** The list without the hidden ones: a comment being deleted takes its replies along. */
export const withoutHidden = (comments, hidden) => comments
    .filter((c) => !hidden.has(c.id))
    .map((c) => ({ ...c, replies: c.replies.filter((r) => !hidden.has(r.id)) }));
