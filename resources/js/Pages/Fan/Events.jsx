import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import FanLayout from '@/Layouts/FanLayout';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import TfeModal from '@/Components/Common/TfeModal';
import { FactList } from '@/Components/Common/DashboardBlocks';
import useUndoableRemoval from '@/hooks/useUndoableRemoval';
import { useTournament } from '@/Context/TournamentContext';
import { EVENT_KINDS, eventKind } from '@/lib/events';
import { formatDay } from '@/lib/utils';

const when = (e) => `${formatDay(e.date, { weekday: 'short' })}${e.time ? ` · ${e.time}` : ''}`;
const kindLabel = (e) => eventKind(e)?.label || 'Event';

/** What is on around the tournament: by kind in the side panel, and Going on the toolbar once one is picked. */
export default function Events({ events = [], userRsvps = [] }) {
    const { tournament } = useTournament();
    const [show, setShow] = useState('all');
    const [search, setSearch] = useState('');
    const [open, setOpen] = useState(null);
    // Undo instead of "are you sure?" (Sprint 69): the place is only given up
    // when the toast's window closes.
    const { isHidden: isCancelling, remove: cancelLater } = useUndoableRemoval();

    const isGoing = (e) => userRsvps.includes(e.id) && !isCancelling(e.id);
    const go = (e) => router.post(route('fan.events.rsvp', e.id), { status: 'attending' }, { preserveScroll: true, preserveState: true });
    const cancel = (e) => cancelLater(e.id, { message: 'You are no longer going', url: route('fan.events.rsvp.cancel', e.id) });

    const q = search.trim().toLowerCase();
    const inView = (e, view) => view === 'all' || (view === 'going' ? isGoing(e) : eventKind(e)?.id === view);
    const rows = events.filter((e) => inView(e, show) && (!q || `${e.title} ${e.location || ''} ${e.description || ''}`.toLowerCase().includes(q)));
    const count = (view) => events.filter((e) => inView(e, view)).length;

    const actions = (e) => [
        isGoing(e)
            ? { id: 'cancel', label: 'I can’t go', icon: 'fa-xmark', onClick: () => cancel(e) }
            : { id: 'go', label: 'I’m going', icon: 'fa-check', variant: 'primary', onClick: () => go(e) },
        { id: 'open', label: 'Details', icon: 'fa-circle-info', onClick: () => setOpen(e) },
    ];

    return (
        <FanLayout title="Events">
            <RecordsPage
                hero={{ title: 'Events', subtitle: `Watch parties, festivals and meetups around ${tournament?.short_name || 'the tournament'}.`, breadcrumbs: [{ label: 'Events' }] }}
                label="Events"
                rows={rows}
                columns={[
                    { id: 'title', label: 'Event', primary: true, render: (e) => <NameCell name={e.title} sub={e.location} icon={eventKind(e)?.icon || 'fa-calendar'} /> },
                    { id: 'kind', label: 'Kind', width: '10rem', render: kindLabel },
                    { id: 'when', label: 'When', width: '12rem', phone: true, render: when },
                    { id: 'going', label: 'You', width: '8rem', render: (e) => (isGoing(e) ? <Pill tone="approved">Going</Pill> : null) },
                ]}
                record={(e) => ({ label: e.title, actions: actions(e) })}
                card={(e) => ({
                    title: e.title,
                    eyebrow: kindLabel(e),
                    desc: e.description,
                    artwork: { icon: `fas ${eventKind(e)?.icon || 'fa-calendar'}` },
                    status: isGoing(e) ? 'Going' : undefined,
                    meta: [{ label: 'When', value: when(e) }, { label: 'Where', value: e.location || 'To be announced' }],
                })}
                search={{ value: search, onChange: setSearch, placeholder: 'Search events' }}
                panel={{
                    id: 'events',
                    title: 'Events',
                    icon: 'fa-calendar',
                    items: [
                        { id: 'all', label: 'Everything', icon: 'fa-list', count: events.length },
                        { id: 'going', label: 'I’m going', icon: 'fa-check', count: count('going') },
                        ...EVENT_KINDS.map((k) => ({ id: k.id, label: k.label, icon: k.icon, group: 'Kind', count: count(k.id) })),
                    ],
                    activeId: show,
                    onChange: setShow,
                }}
                empty={{ icon: 'fa-calendar', title: events.length ? 'Nothing matches' : 'No events yet', body: events.length ? 'Pick “Everything”, or clear the search.' : 'New events show up here and in your notifications.' }}
            >
                {open && (
                    <TfeModal
                        open
                        onClose={() => setOpen(null)}
                        label={kindLabel(open)}
                        title={open.title}
                        footer={(
                            <>
                                <button type="button" className="tfe-btn" onClick={() => setOpen(null)}>Close</button>
                                {isGoing(open)
                                    ? <button type="button" className="tfe-btn" onClick={() => { cancel(open); setOpen(null); }}>I can’t go</button>
                                    : <button type="button" className="tfe-btn tfe-btn--filled" onClick={() => { go(open); setOpen(null); }}>I’m going</button>}
                            </>
                        )}
                    >
                        {open.description && <p className="dash-text">{open.description}</p>}
                        <FactList facts={[
                            ['Date', formatDay(open.date, { weekday: 'long', month: 'long' })],
                            ['Time', open.time],
                            ['Where', open.location || 'To be announced'],
                        ]} />
                    </TfeModal>
                )}
            </RecordsPage>
        </FanLayout>
    );
}
