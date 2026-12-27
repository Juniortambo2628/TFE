import React, { useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import AccentCard from '@/Components/Common/AccentCard';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FieldGrid, SaveBar } from '@/Components/Common/FormFields';
import { EmptyRecords, Figures } from '@/Components/Common/RecordsPage';
import StadiumImageCard from '@/Components/Admin/StadiumImageCard';
import { assetPath } from '@/lib/assets';
import { statusLabel, titleCase } from '@/lib/utils';

const FORM = 'tournament-edit';

const PICTURES = [
    { name: 'trophy_image', label: 'Trophy', hint: 'Transparent PNG, portrait' },
    { name: 'hero_image', label: 'Landing page background', hint: '1920×800, landscape' },
    { name: 'organizer_card_bg', label: 'Card background', hint: 'The organiser’s brand picture' },
];

/**
 * One tournament: its wording, colour, pictures and venue photos.
 * config/tournaments.php is the default for every field; an empty one means
 * "use the default", which is how TournamentService reads it.
 */
export default function TournamentEdit({ tournament, fields, isFeatured, venues = [], hasCatalogue }) {
    const { flash } = usePage().props;
    const [refreshing, setRefreshing] = useState(false);
    const accent = fields.accent.value || fields.accent.resolved || '#dc143c';
    // A picture is null (untouched), a file (new) or '' (back to the default).
    const form = useForm({
        tagline: fields.tagline.value || '',
        accent,
        trophy_image: null,
        hero_image: null,
        organizer_card_bg: null,
    });
    const { data, setData } = form;

    const shown = (name) => {
        const path = (data[name] === '' ? null : fields[name].value) || fields[name].default;
        return path ? assetPath(path) : null;
    };

    const save = (e) => {
        e.preventDefault();
        form.transform((values) => {
            const sent = { tagline: values.tagline };
            // Untouched, the colour stays the default's, not a copy of it.
            if (values.accent !== accent) sent.accent = values.accent;
            for (const { name } of PICTURES) {
                if (values[name]) sent[name] = values[name];
                else if (values[name] === '') sent[`clear_${name}`] = 1;
            }
            return sent;
        });
        form.post(route('admin.tournaments.update', tournament.id), {
            forceFormData: true,
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                const saved = { ...data, trophy_image: null, hero_image: null, organizer_card_bg: null };
                form.setDefaults(saved);
                form.setData(saved);
            },
        });
    };

    const refresh = () => router.post(route('admin.tournaments.refresh'), { tournament: tournament.id }, {
        preserveScroll: true,
        preserveState: true,
        onStart: () => setRefreshing(true),
        onFinish: () => setRefreshing(false),
    });

    const section = (id, label, icon, description, list, columns) => ({
        id,
        label,
        icon,
        description,
        render: () => (
            <form id={FORM} onSubmit={save}>
                <FieldGrid form={form} fields={list} prefix="tournament" columns={columns} />
            </form>
        ),
        footer: <SaveBar form={FORM} processing={form.processing} dirty={form.isDirty} />,
    });

    return (
        <AdminLayout title={tournament.name}>
            <DashboardPage
                hero={{
                    title: tournament.name,
                    subtitle: [statusLabel(tournament.status), (tournament.hosts || []).join(', ')].filter(Boolean).join(' · '),
                    breadcrumbs: [{ label: 'Tournaments', href: route('admin.tournaments.index', undefined, false) }, { label: tournament.short_name || tournament.name }],
                }}
                summary={<Figures items={[
                    { label: 'Teams', value: tournament.num_teams || '—' },
                    { label: 'Venues', value: venues.length || '—' },
                    isFeatured && { label: 'Shown to visitors', value: 'Featured' },
                ]} />}
                toolbar={{
                    actions: [
                        { id: 'view', label: 'Open public page', icon: 'fa-arrow-up-right-from-square', onClick: () => window.open(tournament.public_url, '_blank', 'noopener') },
                        { id: 'refresh', label: refreshing ? 'Refreshing…' : 'Refresh from Wikipedia', icon: 'fa-rotate', disabled: refreshing, onClick: refresh },
                    ],
                }}
                sectionsTitle="Tournament"
                panel={{
                    content: (
                        <AccentCard
                            LinkComponent="div"
                            accent={data.accent}
                            title={tournament.name}
                            eyebrow={tournament.short_name || tournament.id}
                            desc={data.tagline || fields.tagline.default}
                            status={titleCase(tournament.status)}
                            bgImage={shown('organizer_card_bg') || undefined}
                            artwork={shown('trophy_image') ? { src: shown('trophy_image'), alt: '', variant: 'float' } : { icon: 'fas fa-trophy' }}
                        />
                    ),
                }}
                sections={[
                    section('branding', 'Branding', 'fa-palette', 'Leave the tagline empty to use the built-in one.', [
                        { name: 'tagline', label: 'Tagline', placeholder: fields.tagline.default || '', wide: true, help: 'Under the name on the landing page’s card.' },
                        { name: 'accent', label: 'Colour', type: 'color', help: 'The card’s glow, and the host country on the map.' },
                    ]),
                    section('pictures', 'Pictures', 'fa-image', 'Take one away to go back to the built-in picture.', PICTURES.map((p) => ({
                        ...p,
                        type: 'image',
                        current: shown(p.name),
                        onClear: () => setData(p.name, ''),
                        help: fields[p.name].value ? 'Your own picture.' : 'The built-in picture.',
                    }))),
                    {
                        id: 'venues',
                        label: 'Venue photos',
                        icon: 'fa-location-dot',
                        count: venues.length,
                        description: hasCatalogue ? 'Each stadium’s photo, everywhere it is shown.' : 'Stadiums from Wikipedia.',
                        render: () => (venues.length ? (
                            <div className="dash-cards">
                                {venues.map((venue) => <StadiumImageCard key={venue.slug} venue={venue} tournamentId={tournament.id} />)}
                            </div>
                        ) : <EmptyRecords icon="fa-location-dot" title="No venues yet" body="Use “Refresh from Wikipedia” on the toolbar." />),
                    },
                ]}
            >
                {flash?.tournament_refresh_output && <pre className="admin-refresh-output">{flash.tournament_refresh_output}</pre>}
            </DashboardPage>
        </AdminLayout>
    );
}
