import React, { useEffect, useRef, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import PartnerLayout from '@/Layouts/PartnerLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import { formatMoney, formatNumber, statusLabel } from '@/lib/utils';

/** Messages with fans, one conversation per request: pick it in the side panel, read and reply in the card. */
export default function Communication({ threads = [], stats = {} }) {
    const [search, setSearch] = useState('');
    const [openId, setOpenId] = useState(threads[0]?.budget_id ?? null);
    const thread = threads.find((t) => t.budget_id === openId);
    const end = useRef(null);
    const form = useForm({ body: '' });

    const q = search.trim().toLowerCase();
    const shown = threads.filter((t) => !q || `${t.fan_name} ${t.reference_id}`.toLowerCase().includes(q)
        || t.messages.some((m) => m.body.toLowerCase().includes(q)));

    // Reading a conversation is what marks it read.
    useEffect(() => {
        end.current?.scrollIntoView({ block: 'nearest' });
        if (thread?.unread_count > 0) {
            router.post(route('partner.messages.read', openId), {}, { preserveScroll: true, preserveState: true, async: true });
        }
    }, [openId, thread?.messages.length]);

    const send = (e) => {
        e.preventDefault();
        form.transform((d) => ({ ...d, budget_id: openId }));
        form.post(route('partner.messages.store'), { preserveScroll: true, preserveState: true, onSuccess: () => form.reset('body') });
    };

    return (
        <PartnerLayout title="Messages">
            <DashboardPage
                hero={{ title: 'Messages', subtitle: 'Your conversations with fans, one for each request.', breadcrumbs: [{ label: 'Messages' }] }}
                summary={<Figures items={[
                    { label: 'Conversations', value: formatNumber(stats.total_threads || 0) },
                    { label: 'Not read', value: formatNumber(stats.unread_messages || 0) },
                    { label: 'Waiting for a quote', value: formatNumber(stats.pending_requests || 0) },
                ]} />}
                panel={{
                    id: 'threads',
                    title: 'Conversations',
                    icon: 'fa-inbox',
                    subtitle: `${formatNumber(shown.length)} shown`,
                    items: shown.map((t) => ({
                        id: String(t.budget_id),
                        label: t.fan_name || t.reference_id,
                        description: `${t.reference_id} · ${t.last_message_at}`,
                        icon: 'fa-comments',
                        badge: t.unread_count || undefined,
                    })),
                    activeId: openId ? String(openId) : undefined,
                    onChange: (id) => { setOpenId(Number(id)); form.reset('body'); },
                }}
                toolbar={{
                    search: { value: search, onChange: setSearch, placeholder: 'Search conversations' },
                    actions: thread ? [{ id: 'request', label: 'Open request', icon: 'fa-suitcase', href: route('partner.requests.show', openId, false) }] : [],
                }}
                card={{
                    title: thread ? (thread.fan_name || thread.reference_id) : 'Messages',
                    description: thread && `${thread.reference_id} · ${statusLabel(thread.status)} · ${thread.match_count} ${thread.match_count === 1 ? 'match' : 'matches'} · ${formatMoney(thread.total_cost, thread.currency)}`,
                    footer: thread && (
                        <form className="dash-reply" onSubmit={send}>
                            <input
                                type="text"
                                className="tfe-input"
                                aria-label="Your message"
                                placeholder="Write a message"
                                maxLength={2000}
                                value={form.data.body}
                                onChange={(e) => form.setData('body', e.target.value)}
                            />
                            <button type="submit" className="tfe-btn tfe-btn--filled" disabled={form.processing || !form.data.body.trim()}>
                                <i className="fas fa-paper-plane" aria-hidden="true" /> Send
                            </button>
                        </form>
                    ),
                }}
            >
                {!thread && <EmptyRecords icon="fa-inbox" title="No conversations yet" body="One opens with every request a fan sends you." />}
                {thread && thread.messages.length === 0 && (
                    <EmptyRecords icon="fa-comments" title="No messages yet" body="Say hello, or ask what you need to know for the quote." />
                )}
                {thread && (
                    <ul className="dash-chat">
                        {thread.messages.map((m) => (
                            <li key={m.id} className={m.sender_type === 'partner' ? 'is-mine' : ''}>
                                <p>{m.body}</p>
                                <small title={m.created_at_full}>{m.sender_type === 'partner' ? 'You' : 'Fan'} · {m.created_at}</small>
                            </li>
                        ))}
                        <li ref={end} aria-hidden="true" className="dash-chat__end" />
                    </ul>
                )}
            </DashboardPage>
        </PartnerLayout>
    );
}
