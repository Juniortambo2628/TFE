import React from 'react';
import { Link } from '@inertiajs/react';
import AccentCard from '@/Components/Common/AccentCard';
import CapacityBar from '@/Components/Common/CapacityBar';

/** One listing with its photo, facts and what is left of it. */
export default function ListingCard({ listing: l, accent, ...card }) {
    return (
        <AccentCard
            LinkComponent={Link}
            href={route('listings.show', l.id)}
            accent={accent}
            cover={l.hero_image || undefined}
            title={l.name}
            desc={l.description || undefined}
            cta={{ label: l.is_sold_out ? 'Sold out' : 'View details', icon: l.is_sold_out ? null : 'fas fa-arrow-right' }}
            {...card}
        >
            {l.capacity > 0 && <CapacityBar sold={l.sold_count} capacity={l.capacity} pct={l.availability_pct} />}
        </AccentCard>
    );
}
