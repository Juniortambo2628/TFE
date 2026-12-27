import { router } from '@inertiajs/react';
import { formatKickoff } from '@/lib/utils';

/** The side panel that picks one of a ticketing partner's matches (Pricing, Hospitality). */
export function matchPanel({ routeName, fixtures, selectedId, count }) {
    return {
        id: 'matches',
        title: 'Matches',
        icon: 'fa-futbol',
        subtitle: `${fixtures.length} on sale`,
        items: fixtures.map((f) => ({
            id: String(f.id),
            label: f.label,
            description: formatKickoff(f.kickoff_at),
            icon: 'fa-futbol',
            count: count?.(f),
        })),
        activeId: selectedId ? String(selectedId) : undefined,
        onChange: (id) => router.get(route(routeName), { ticket: id }, { preserveScroll: true, preserveState: false }),
    };
}
