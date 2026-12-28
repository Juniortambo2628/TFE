import React, { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection } from '@/Components/Common/DashboardBlocks';
import LandingCard from '@/Components/Common/LandingCard';
import PageHero from '@/Components/Common/PageHero';
import SettingField from '@/Components/Admin/SettingField';

/**
 * The wording and pictures of the public pages. Every field saves itself
 * (SettingField); a blank one goes back to the built-in text. Tournament
 * pictures are under Tournaments, fans' posts under Posts.
 */

const HERO_PAGES = [
    { slug: 'about', label: 'About', icon: 'fa-circle-info' },
    { slug: 'features', label: 'Features', icon: 'fa-star' },
    { slug: 'services', label: 'Services', icon: 'fa-bell-concierge' },
    { slug: 'news', label: 'News', icon: 'fa-newspaper' },
    { slug: 'contact', label: 'Contact', icon: 'fa-envelope' },
];

const HERO_FIELDS = [
    { field: 'eyebrow', label: 'Small heading', type: 'text' },
    { field: 'title', label: 'Title', type: 'text' },
    { field: 'tagline', label: 'Tagline', type: 'textarea' },
    { field: 'background', label: 'Background picture', type: 'image', hint: '1920×800, landscape' },
    { field: 'cta_label', label: 'Button text', type: 'text' },
    { field: 'cta_href', label: 'Button link', type: 'text' },
];

const CARD_FIELDS = [
    { field: 'image', label: 'Picture', type: 'image', hint: 'Square or 4:3' },
    { field: 'title', label: 'Title', type: 'text' },
    { field: 'subtitle', label: 'Subtitle', type: 'text' },
    { field: 'description', label: 'Description', type: 'textarea', rows: 4 },
];

// The parts of config/landing_v2.php, in page order. Each field is saved as
// `landing_v2_{dot.path}`.
const WORDING = [
    { group: 'Landing page', icon: 'fa-house', parts: {
        hero: 'Top of the page', audiences_heading: 'Who it is for: heading', audiences: 'Who it is for', facts: 'Figures',
        questions: 'Question cards', explorer: 'Inside TFE', journey: 'How a trip runs', partners: 'Partners', trips: 'Trips',
        community: 'Community', faq: 'Questions', closing: 'Last call to action', about: 'About TFE',
    } },
    { group: 'Walkthroughs', icon: 'fa-route', parts: {
        'walkthroughs.fans': 'For fans', 'walkthroughs.partners': 'For partners', 'walkthroughs.schools': 'For schools',
    } },
    { group: 'Page wording', icon: 'fa-pen', parts: {
        'pages.about': 'About', 'pages.features': 'Features', 'pages.services': 'Services', 'pages.news': 'News', 'pages.contact': 'Contact',
        'pages.partners': 'Partners', 'pages.hub': 'Partner page', 'pages.tournament': 'Tournament', 'pages.listing': 'Listing',
        'pages.learn': 'Learning Hub', 'pages.tribes': 'Tribes',
    } },
];

export default function Content({ settings = {}, heroDefaults = {}, sectionCards = [], landingFields = [] }) {
    // What is being typed, by setting key, so the preview follows it before
    // it is saved. Pictures save as they are picked.
    const [draft, setDraft] = useState({});
    const follow = (key) => (value) => setDraft((d) => ({ ...d, [key]: value }));
    const live = (key, fallback) => draft[key] ?? (settings[key] || fallback || '');

    const heroSection = ({ slug, label, icon }) => {
        const setting = (field) => `page_hero_${slug}_${field}`;
        const builtIn = (field) => heroDefaults?.[slug]?.[field] || '';
        const value = (field) => live(setting(field), builtIn(field));
        return {
            id: `hero-${slug}`,
            label,
            title: `${label}: top of the page`,
            icon,
            group: 'Top of the page',
            description: 'Leave a field empty to use the built-in text.',
            render: () => (
                <>
                    <div className="admin-hero-preview">
                        <PageHero
                            titleAs="div"
                            eyebrow={value('eyebrow')}
                            title={value('title') || label}
                            tagline={value('tagline')}
                            background={value('background')}
                            cta={value('cta_label') ? { label: value('cta_label'), href: value('cta_href') || '#' } : undefined}
                        />
                    </div>
                    {HERO_FIELDS.map((f) => (
                        <SettingField
                            key={f.field}
                            group="page_hero"
                            settingKey={`${slug}_${f.field}`}
                            label={f.label}
                            type={f.type}
                            hint={f.hint}
                            value={settings[setting(f.field)] || ''}
                            defaultValue={builtIn(f.field) || null}
                            placeholder={builtIn(f.field)}
                            onChange={f.type === 'image' ? undefined : follow(setting(f.field))}
                        />
                    ))}
                </>
            ),
        };
    };

    const cardsSection = ({ slug, label, cards }) => ({
        id: `cards-${slug}`,
        label,
        title: `${label}: cards`,
        icon: 'fa-table-cells-large',
        group: 'Cards',
        count: cards.length,
        description: `The cards on the ${label} page.`,
        render: () => cards.map((card) => {
            const value = (field) => live(card.fields[field].setting_key, card.fields[field].default);
            return (
                <div className="dash-group" key={card.index}>
                    <DashboardSection title={value('title') || card.label} note={`Card ${card.index + 1}`}>
                        <div className="dash-edit">
                            <div>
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
                                            onChange={f.type === 'image' ? undefined : follow(meta.setting_key)}
                                        />
                                    );
                                })}
                            </div>
                            <LandingCard image={value('image')} title={value('title') || card.label} subtitle={value('subtitle')} tags={card.tags} />
                        </div>
                    </DashboardSection>
                </div>
            );
        }),
    });

    const wordingSections = WORDING.flatMap(({ group, icon, parts }) => Object.entries(parts).map(([key, label]) => ({
        id: key.replace('.', '-'),
        label,
        title: `${group}: ${label}`,
        icon,
        group,
        description: 'Leave a field empty to use the built-in text.',
        render: () => landingFields.filter((f) => f.group === key).map((f) => (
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
        )),
    })));

    return (
        <AdminLayout title="Content">
            <DashboardPage
                hero={{ title: 'Content', subtitle: 'The wording and pictures of the public pages.', breadcrumbs: [{ label: 'Content' }] }}
                toolbar={{ actions: [{ id: 'site', label: 'Open the site', icon: 'fa-arrow-up-right-from-square', onClick: () => window.open('/', '_blank', 'noopener') }] }}
                sectionsTitle="Pages"
                sections={[...HERO_PAGES.map(heroSection), ...sectionCards.map(cardsSection), ...wordingSections]}
            />
        </AdminLayout>
    );
}
