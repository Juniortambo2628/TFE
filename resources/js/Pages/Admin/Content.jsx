import React, { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardHero from '@/Components/Common/DashboardHero';
import AdminToolbar from '@/Components/Admin/AdminToolbar';
import SettingField from '@/Components/Admin/SettingField';
import SplitEditorLayout from '@/Components/Common/SplitEditorLayout';
import PageHero from '@/Components/Common/PageHero';
import LandingCard from '@/Components/Common/LandingCard';
import { router } from '@inertiajs/react';
import ConfirmationDialog from '@/Components/ConfirmationDialog';
import ListingGrid from '@/Components/Common/ListingGrid';

/**
 * Content Management — the CMS for public page content.
 *
 * Tabs: Page Heroes (the /about, /features, /services, /news, /contact hero
 * band), Section Cards (the content cards beneath each of those heroes) and
 * Posts moderation.
 *
 * Every editor on this page is a <SettingField>, so an image setting is an
 * upload with a live preview rather than a text box asking an admin to type a
 * file path. Stadium imagery used to be a fourth tab here; it now sits with
 * everything else about a tournament under Admin → Tournaments.
 */

// The standalone public section pages that render the shared PageHero.
const HERO_PAGES = [
    { slug: 'about', label: 'About', icon: 'fas fa-info-circle' },
    { slug: 'features', label: 'Features', icon: 'fas fa-star' },
    { slug: 'services', label: 'Services', icon: 'fas fa-concierge-bell' },
    { slug: 'news', label: 'News', icon: 'fas fa-newspaper' },
    { slug: 'contact', label: 'Contact', icon: 'fas fa-envelope' },
];

// One row per hero field, so the five cards below are a map rather than five
// copies of the same six inputs.
const HERO_FIELDS = [
    { field: 'eyebrow', label: 'Eyebrow', type: 'text' },
    { field: 'title', label: 'Title', type: 'text' },
    { field: 'tagline', label: 'Tagline', type: 'textarea' },
    { field: 'background', label: 'Background image', type: 'image', hint: '1920×800 landscape — JPG, PNG or WebP' },
    { field: 'cta_label', label: 'CTA label', type: 'text' },
    { field: 'cta_href', label: 'CTA link', type: 'text' },
];

const CARD_FIELDS = [
    { field: 'image', label: 'Card image', type: 'image', hint: 'Square or 4:3 — JPG, PNG or WebP' },
    { field: 'title', label: 'Title', type: 'text' },
    { field: 'subtitle', label: 'Subtitle', type: 'text' },
    { field: 'description', label: 'Description', type: 'textarea', rows: 4 },
];

const TABS = [
    { key: 'heroes', label: 'Page Heroes', icon: 'fas fa-image' },
    { key: 'cards', label: 'Section Cards', icon: 'fas fa-th-large' },
    { key: 'posts', label: 'Posts', icon: 'fas fa-newspaper' },
    { key: 'landing', label: 'Landing v2', icon: 'fas fa-flask' },
];

// Landing v2 editor sections, in page order (config/landing_v2.php). Each
// field is an override saved as `landing_v2_{dot.path}`; blank = default.
const LANDING_GROUPS = [
    { key: 'hero', label: 'Hero' },
    { key: 'about', label: 'About panel' },
    { key: 'audiences', label: 'Audience cards' },
    { key: 'facts', label: 'Facts strip' },
    { key: 'sections', label: 'Section nav' },
    { key: 'journey', label: 'How it works' },
    { key: 'explorer', label: 'Inside TFE' },
    { key: 'trips', label: 'Trips' },
    { key: 'partners', label: 'Partners' },
    { key: 'faq', label: 'FAQ' },
    { key: 'closing', label: 'Closing CTA' },
    { key: 'walkthroughs.fans', label: 'Walkthrough: fans' },
    { key: 'walkthroughs.partners', label: 'Walkthrough: partners' },
    { key: 'walkthroughs.schools', label: 'Walkthrough: schools' },
    // The v2 twins of the public pages (/v2/about, /v2/partners, …).
    { key: 'pages.about', label: 'v2 page: About' },
    { key: 'pages.features', label: 'v2 page: Features' },
    { key: 'pages.services', label: 'v2 page: Services' },
    { key: 'pages.news', label: 'v2 page: News' },
    { key: 'pages.contact', label: 'v2 page: Contact' },
    { key: 'pages.partners', label: 'v2 page: Partners' },
    { key: 'pages.hub', label: 'v2 page: Partner hub' },
    { key: 'pages.tournament', label: 'v2 page: Tournament' },
    { key: 'pages.listing', label: 'v2 page: Listing' },
    { key: 'pages.learn', label: 'v2 page: Learning Hub' },
    { key: 'pages.tribes', label: 'v2 page: Tribes' },
];

export default function Content({
    posts = { data: [] },
    settings = {},
    heroDefaults = {},
    sectionCards = [],
    landingFields = [],
}) {
    const [mainTab, setMainTab] = useState('heroes');
    const [search, setSearch] = useState('');
    const [postToDelete, setPostToDelete] = useState(null);
    const [openHero, setOpenHero] = useState(HERO_PAGES[0].slug);
    const [openSection, setOpenSection] = useState(sectionCards[0]?.slug || null);
    const [openLanding, setOpenLanding] = useState(LANDING_GROUPS[0].key);

    // Live-edit drafts, keyed by the SiteSetting key. A field reports its
    // in-progress value here so the split preview updates as the admin types;
    // saved values (settings) and config defaults are the fallbacks.
    const [draft, setDraft] = useState({});
    const onFieldChange = (fullKey) => (v) => setDraft((d) => ({ ...d, [fullKey]: v }));
    const live = (fullKey) => (draft[fullKey] !== undefined ? draft[fullKey] : (settings[fullKey] ?? ''));

    const breadcrumbs = [
        { label: 'Admin', icon: 'fas fa-home', href: route('admin.dashboard') },
        { label: 'Content' },
    ];

    return (
        <AdminLayout title="Content Management">
            <DashboardHero
                role="admin"
                title="Content Management"
                subtitle="Public page heroes, section cards and community posts."
                breadcrumbs={breadcrumbs}
            />

            <div className="admin-tabs mb-4">
                {TABS.map((tab) => (
                    <button
                        key={tab.key}
                        className={`admin-tab ${mainTab === tab.key ? 'active' : ''}`}
                        onClick={() => setMainTab(tab.key)}
                    >
                        <i className={tab.icon}></i> {tab.label}
                    </button>
                ))}
            </div>

            {/* ── Page heroes ─────────────────────────────────────────── */}
            {/* One sub-tab per public page (same picker as Section Cards) so
                the tab shows a single hero editor at a time instead of all
                five stacked. */}
            {mainTab === 'heroes' && (
                <>
                    <div className="feed-tabs mb-4">
                        {HERO_PAGES.map((page) => (
                            <button
                                key={page.slug}
                                type="button"
                                className={`tfe-btn tfe-btn--sm${openHero === page.slug ? ' is-active' : ''}`}
                                onClick={() => setOpenHero(page.slug)}
                            >
                                <i className={`${page.icon} me-2`}></i>
                                {page.label}
                            </button>
                        ))}
                    </div>

                    {HERO_PAGES.filter((page) => page.slug === openHero).map((page) => {
                        const key = (field) => `page_hero_${page.slug}_${field}`;
                        const def = (field) => heroDefaults?.[page.slug]?.[field] || '';
                        const val = (field) => live(key(field)) || def(field);
                        return (
                            <SplitEditorLayout
                                key={page.slug}
                                preview={(
                                    <div className="admin-hero-preview">
                                        <PageHero
                                            titleAs="div"
                                            eyebrow={val('eyebrow')}
                                            title={val('title') || page.label}
                                            tagline={val('tagline')}
                                            background={val('background')}
                                            cta={val('cta_label') ? { label: val('cta_label'), href: val('cta_href') || '#' } : undefined}
                                        />
                                    </div>
                                )}
                            >
                                <section className="tfe-slab">
                                    <div className="tfe-slab__header">
                                        <div>
                                            <h2 className="tfe-slab__title">
                                                <i className={page.icon}></i> {page.label} hero
                                            </h2>
                                            <p className="tfe-slab__title-sub">
                                                Leave a field blank to use the built-in default.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="tfe-slab__body">
                                        {HERO_FIELDS.map((f) => (
                                            <SettingField
                                                key={f.field}
                                                group="page_hero"
                                                settingKey={`${page.slug}_${f.field}`}
                                                label={f.label}
                                                type={f.type}
                                                hint={f.hint}
                                                rows={f.rows}
                                                value={settings[`page_hero_${page.slug}_${f.field}`] || ''}
                                                defaultValue={heroDefaults?.[page.slug]?.[f.field] || null}
                                                placeholder={heroDefaults?.[page.slug]?.[f.field] || ''}
                                                onChange={f.type !== 'image' ? onFieldChange(key(f.field)) : undefined}
                                            />
                                        ))}
                                    </div>
                                </section>
                            </SplitEditorLayout>
                        );
                    })}
                </>
            )}

            {/* ── Landing v2 copy ─────────────────────────────────────── */}
            {mainTab === 'landing' && (
                <>
                    <div className="feed-tabs mb-4">
                        {LANDING_GROUPS.map((g) => (
                            <button
                                key={g.key}
                                type="button"
                                className={`tfe-btn tfe-btn--sm${openLanding === g.key ? ' is-active' : ''}`}
                                onClick={() => setOpenLanding(g.key)}
                            >
                                {g.label}
                            </button>
                        ))}
                    </div>
                    <section className="tfe-slab">
                        <div className="tfe-slab__header">
                            <div>
                                <h2 className="tfe-slab__title">
                                    <i className="fas fa-flask"></i> {LANDING_GROUPS.find((g) => g.key === openLanding)?.label}
                                </h2>
                                <p className="tfe-slab__title-sub">
                                    The wording on the <a href="/" target="_blank" rel="noreferrer">landing page</a>, the public pages and the walkthroughs. Leave a field blank to use the built-in default.
                                </p>
                            </div>
                        </div>
                        <div className="tfe-slab__body">
                            {landingFields.filter((f) => f.group === openLanding).map((f) => (
                                <SettingField
                                    key={f.key}
                                    group="landing_v2"
                                    settingKey={f.key.replace(/^landing_v2_/, '')}
                                    label={f.label}
                                    type={f.multiline ? 'textarea' : 'text'}
                                    value={f.value || ''}
                                    defaultValue={f.default}
                                    placeholder={f.default}
                                />
                            ))}
                        </div>
                    </section>
                </>
            )}

            {/* ── Section cards ───────────────────────────────────────── */}
            {mainTab === 'cards' && (
                <>
                    <div className="feed-tabs mb-4">
                        {sectionCards.map((section) => (
                            <button
                                key={section.slug}
                                type="button"
                                className={`tfe-btn tfe-btn--sm${openSection === section.slug ? ' is-active' : ''}`}
                                onClick={() => setOpenSection(section.slug)}
                            >
                                {section.label}
                                <span className="tfe-pill tfe-pill--info ms-2">{section.cards.length}</span>
                            </button>
                        ))}
                    </div>

                    {sectionCards
                        .filter((section) => section.slug === openSection)
                        .map((section) => {
                            const cardVal = (card, field) => {
                                const meta = card.fields[field];
                                return live(meta.field_key) || meta.default || '';
                            };
                            return (
                                <SplitEditorLayout
                                    key={section.slug}
                                    preview={(
                                        <div className="admin-cards-preview">
                                            {section.cards.map((card) => (
                                                <LandingCard
                                                    key={card.index}
                                                    image={cardVal(card, 'image')}
                                                    title={cardVal(card, 'title') || card.label}
                                                    subtitle={cardVal(card, 'subtitle')}
                                                    tags={card.tags}
                                                />
                                            ))}
                                        </div>
                                    )}
                                >
                                    <div className="admin-editor-stack">
                                        {section.cards.map((card) => (
                                            <section className="tfe-slab" key={card.index}>
                                                <div className="tfe-slab__header">
                                                    <div>
                                                        <h2 className="tfe-slab__title">
                                                            {live(card.fields.title.field_key) || card.fields.title.value || card.label}
                                                        </h2>
                                                        <p className="tfe-slab__title-sub">
                                                            Card {card.index + 1} on /{section.slug}
                                                        </p>
                                                    </div>
                                                    {card.tags?.length > 0 && (
                                                        <span className="tfe-pill tfe-pill--concluded">
                                                            {card.tags.join(' · ')}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="tfe-slab__body">
                                                    {CARD_FIELDS.map((f) => {
                                                        const meta = card.fields[f.field];
                                                        return (
                                                            <SettingField
                                                                key={f.field}
                                                                group="section_card"
                                                                settingKey={meta.field_key}
                                                                label={f.label}
                                                                type={f.type}
                                                                hint={f.hint}
                                                                rows={f.rows}
                                                                value={meta.value}
                                                                defaultValue={meta.default}
                                                                placeholder={meta.default}
                                                                onChange={f.type !== 'image' ? onFieldChange(meta.field_key) : undefined}
                                                            />
                                                        );
                                                    })}
                                                </div>
                                            </section>
                                        ))}
                                    </div>
                                </SplitEditorLayout>
                            );
                        })}
                </>
            )}

            {/* ── Posts ───────────────────────────────────────────────── */}
            {mainTab === 'posts' && (
                <>
                    <AdminToolbar
                        search={search}
                        onSearchChange={setSearch}
                        searchPlaceholder="Search posts..."
                        showSort={false}
                        showViewToggle={false}
                    />

                    <ListingGrid
                        items={(posts.data || []).filter(
                            (p) => !search || (p.content || '').toLowerCase().includes(search.toLowerCase()),
                        )}
                        emptyIcon="fas fa-newspaper"
                        emptyTitle="No posts yet"
                        emptyBody="Community posts will appear here."
                        to={(post) => ({
                            title: post.content?.substring(0, 60) || 'Post',
                            eyebrow: post.author,
                            desc: post.content,
                            accent: '#3b82f6',
                            artwork: { icon: 'fas fa-comment' },
                            meta: [{ label: 'Posted', value: post.created_at }],
                            cornerButton: {
                                icon: 'fas fa-trash',
                                label: 'Delete post',
                                onClick: () => setPostToDelete(post.id),
                            },
                        })}
                        tableView={
                            <table className="tfe-table">
                                <thead>
                                    <tr>
                                        <th>Content</th>
                                        <th>Author</th>
                                        <th>Date</th>
                                        <th style={{ width: 90 }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(posts.data || []).map((post) => (
                                        <tr key={post.id}>
                                            <td>{post.content}</td>
                                            <td>{post.author}</td>
                                            <td>{post.created_at}</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="tfe-btn tfe-btn--sm tfe-btn--icon"
                                                    aria-label="Delete post"
                                                    onClick={() => setPostToDelete(post.id)}
                                                >
                                                    <i className="fas fa-trash"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        }
                    />
                </>
            )}

            <ConfirmationDialog
                open={!!postToDelete}
                onOpenChange={(open) => !open && setPostToDelete(null)}
                title="Delete Post?"
                description="Are you sure you want to delete this post?"
                onConfirm={() => {
                    if (postToDelete) {
                        router.delete(route('admin.content.posts.delete', postToDelete), {
                            onSuccess: () => setPostToDelete(null),
                        });
                    }
                }}
                confirmText="Delete"
                variant="destructive"
            />
        </AdminLayout>
    );
}
