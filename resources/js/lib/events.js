/** The kinds of event as the fan's side panel lists them; the stored types vary ("match", "match_event", "Tournament"). */
export const EVENT_KINDS = [
    { id: 'match', label: 'Match events', icon: 'fa-futbol', types: ['match', 'tournament'] },
    { id: 'watch', label: 'Watch parties', icon: 'fa-tv', types: ['watch_party'] },
    { id: 'festival', label: 'Fan festivals', icon: 'fa-music', types: ['fan_fest', 'festival'] },
    { id: 'meetup', label: 'Meetups', icon: 'fa-users', types: ['meetup', 'community'] },
];

export const eventKind = (event) => {
    const type = String(event?.type || '').toLowerCase();
    return EVENT_KINDS.find((k) => k.types.some((t) => type.includes(t))) || null;
};
