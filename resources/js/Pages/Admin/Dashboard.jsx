import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { AdminSummaryCards } from '@okjt/dashboard';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection, QuickActionTiles, RecordList } from '@/Components/Common/DashboardBlocks';
import AccentCard from '@/Components/Common/AccentCard';
import { AdminBarChart } from '@/Components/Admin/AdminChart';
import { formatDay, formatNumber, titleCase } from '@/lib/utils';

const ACCENT_BY_ID = { wc_2026: '#d4af37', euro_2024: '#3b82f6', afcon_2027: '#16a34a' };
const shortDate = (day) => formatDay(day, { day: undefined }) || '—';

const QUICK_ACTIONS = [
    { route: 'admin.users', icon: 'fa-users', label: 'Users', description: 'Find and manage accounts' },
    { route: 'admin.partners.index', icon: 'fa-handshake', label: 'Partners', description: 'Verify and feature' },
    { route: 'admin.listing-approvals.index', icon: 'fa-shield-alt', label: 'Listing safety', description: 'Check what is on offer' },
    { route: 'admin.content', icon: 'fa-layer-group', label: 'Content', description: 'Edit the public pages' },
    { route: 'admin.analytics', icon: 'fa-chart-line', label: 'Analytics', description: 'See reach over time' },
    { route: 'admin.settings', icon: 'fa-cog', label: 'Settings', description: 'Site name and contacts' },
];

/**
 * Admin dashboard: connection metrics only. Money moves on the partner's
 * platform, not ours; every figure here is reach on TFE. Fans, partners,
 * schools and staff are counted by User::ofKind(), so the figure at the top
 * and the chart under it cannot disagree (Sprint 56).
 *
 * The first page on Components/Common/DashboardPage (kit migration phase 4).
 */
export default function Dashboard({ stats = {}, recentUsers = [], recentPartners = [], usersByRole = [], userGrowth = [] }) {
    const { auth, tournament_list: tournaments = [] } = usePage().props;
    const signupsThisWeek = userGrowth.reduce((sum, d) => sum + (d.Signups || 0), 0);

    const figures = [
        { label: 'Registered fans', value: stats.total_fans, hint: `${stats.new_fans_today || 0} new today` },
        { label: 'Verified partners', value: stats.verified_partners, hint: `${stats.total_partners || 0} on the platform` },
        { label: 'Active listings', value: stats.total_listings, hint: 'Live across partners' },
        { label: 'Tribes', value: stats.total_tribes, hint: 'Fan communities' },
        { label: 'Feed posts', value: stats.total_posts, hint: 'Across the feed' },
    ].map((f) => ({ ...f, value: formatNumber(f.value || 0) }));

    return (
        <AdminLayout title="Admin Dashboard">
            <DashboardPage
                hero={{
                    title: `Welcome back, ${auth.user?.name?.split(' ')[0] || 'Admin'}!`,
                    subtitle: 'Fans, partners and what is on offer across TFE.',
                    breadcrumbs: [{ label: 'Dashboard' }],
                }}
                summary={<AdminSummaryCards cards={figures} />}
                card={{ title: 'At a glance' }}
                toolbar={{
                    actions: [
                        { id: 'analytics', label: 'Open analytics', icon: 'fa-chart-line', href: route('admin.analytics', undefined, false), variant: 'primary' },
                        { id: 'safety', label: 'Listing safety', icon: 'fa-shield-alt', href: route('admin.listing-approvals.index', undefined, false) },
                        { id: 'messages', label: 'Messages', icon: 'fa-envelope', href: route('admin.messages', undefined, false) },
                    ],
                }}
            >
                <div className="dash-blocks">
                    <DashboardSection title="Quick actions">
                        <QuickActionTiles actions={QUICK_ACTIONS.map((a) => ({ ...a, href: route(a.route) }))} />
                    </DashboardSection>

                    <div className="dash-blocks__pair">
                        <DashboardSection title="Recent fan sign-ups" href={route('admin.users', { role: 'fan' })} actionLabel="All fans">
                            <RecordList
                                empty="No fans yet"
                                emptyIcon="fa-users"
                                rows={recentUsers.map((u) => ({
                                    id: u.id,
                                    href: route('admin.users', { search: u.email }),
                                    icon: 'fa-user',
                                    title: u.name,
                                    text: u.email,
                                    end: u.created_at,
                                }))}
                            />
                        </DashboardSection>
                        <DashboardSection title="New partners" href={route('admin.partners.index')} actionLabel="All partners">
                            <RecordList
                                empty="No partners yet"
                                emptyIcon="fa-handshake"
                                rows={recentPartners.map((p) => ({
                                    id: p.id,
                                    href: route('admin.partners.edit', p.user_id),
                                    icon: 'fa-handshake',
                                    title: p.name,
                                    text: `${titleCase((p.partner_type || '').replaceAll('_', ' '))} · ${p.created_at}`,
                                    end: (
                                        <span className={`tfe-pill ${p.verified ? 'tfe-pill--approved' : 'tfe-pill--pending'}`}>
                                            {p.verified ? 'Verified' : 'Unverified'}
                                        </span>
                                    ),
                                }))}
                            />
                        </DashboardSection>
                    </div>

                    <div className="dash-blocks__pair">
                        <DashboardSection title="Who is on the platform">
                            <AdminBarChart data={usersByRole} index="Tier" category="Users" colour="emerald" />
                        </DashboardSection>
                        <DashboardSection title="New fan sign-ups" note={`${signupsThisWeek} in the last 7 days`}>
                            <AdminBarChart data={userGrowth} index="date" category="Signups" colour="cyan" />
                        </DashboardSection>
                    </div>

                    {tournaments.length > 0 && (
                        <DashboardSection title="Tournaments" href={route('admin.tournaments.index')} actionLabel="All tournaments">
                            <div className="dash-row" tabIndex={0} role="region" aria-label="Tournaments">
                                {tournaments.map((t) => {
                                    const days = t.start_date && t.end_date
                                        ? Math.max(1, Math.round((new Date(t.end_date) - new Date(t.start_date)) / 86400000))
                                        : null;
                                    return (
                                        <div key={t.id}>
                                            <AccentCard
                                                LinkComponent={Link}
                                                href={route('admin.tournaments.edit', t.id)}
                                                accent={ACCENT_BY_ID[t.id] || '#dc143c'}
                                                artwork={t.trophy_image ? { src: t.trophy_image } : undefined}
                                                status={titleCase(t.status)}
                                                title={t.name}
                                                pills={t.hosts || []}
                                                meta={[
                                                    { label: 'Dates', value: `${shortDate(t.start_date)} → ${shortDate(t.end_date)}` },
                                                    { label: 'Length', value: days ? `${days} days` : '—' },
                                                ]}
                                                cta={{ label: 'Manage', icon: 'fas fa-arrow-right' }}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </DashboardSection>
                    )}
                </div>
            </DashboardPage>
        </AdminLayout>
    );
}
