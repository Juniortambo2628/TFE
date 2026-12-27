import React from 'react';
import Skeleton, { SkeletonCards, SkeletonTable, SkeletonText } from '@/Components/Common/Skeleton';

/** What goes in the card, per variant (`lib/pageSkeleton` picks it). */
const BODY = {
    table: () => <SkeletonTable rows={8} />,
    cards: () => <SkeletonCards count={6} />,
    form: () => (
        <div className="tfe-skeleton-form">
            {[0, 1, 2, 3, 4].map((i) => (
                <div key={i}>
                    <Skeleton height={11} width={120} />
                    <Skeleton height={42} radius={10} />
                </div>
            ))}
        </div>
    ),
    dashboard: () => <><SkeletonText lines={4} /><SkeletonTable rows={5} /></>,
};

/**
 * The placeholder while a dashboard page loads, in the shape every one of
 * them has (DashboardPage): the title, one card, and the side panel.
 */
export default function PageSkeleton({ variant = 'dashboard' }) {
    const Body = BODY[variant] ?? BODY.dashboard;

    return (
        <div className="tfe-skeleton-page" aria-hidden="true">
            <div className="tfe-skeleton-page__top">
                <Skeleton height={28} width={220} />
                <Skeleton height={12} width={300} />
            </div>
            <div className="tfe-skeleton-page__card"><Body /></div>
            <div className="tfe-skeleton-page__panel">
                <Skeleton height={14} width={110} />
                <SkeletonText lines={6} />
            </div>
        </div>
    );
}
