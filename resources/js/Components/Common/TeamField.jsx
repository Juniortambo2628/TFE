import { useState } from 'react';
import { usePage } from '@inertiajs/react';
import TeamPickerDialog from '@/Components/Common/TeamPickerDialog';
import { useTournament } from '@/Context/TournamentContext';
import { useTournamentTeams } from '@/Hooks/useTournamentTeams';

/**
 * The team a fan supports: one line showing the flag, which opens
 * TeamPickerDialog. The flag is what frames their picture.
 */
export default function TeamField({ value, onChange, label = 'Supporting team', error }) {
    const [picking, setPicking] = useState(false);
    const { tournament } = useTournament();
    const teams = [
        ...useTournamentTeams({ assetUrl: usePage().props.assetUrl }).map((t) => ({ name: t.value, flag: t.flag, icon: 'fas fa-futbol' })),
        { name: 'Other', icon: 'fas fa-globe' },
    ];
    const flag = teams.find((t) => t.name === value)?.flag;

    return (
        <div className="tfe-form-field">
            <span className="tfe-form-label" id="team-field">{label}</span>
            <button type="button" className="tfe-team-field" aria-describedby="team-field" onClick={() => setPicking(true)}>
                <span className="tfe-team-field__flag">{flag ? <img src={flag} alt="" /> : <i className="fas fa-futbol" aria-hidden="true" />}</span>
                <span className="tfe-team-field__body">
                    <span className="tfe-team-field__name">{value || 'No team chosen yet'}</span>
                    <span className="tfe-team-field__hint">{tournament?.short_name || 'Tournament'} · frames your picture</span>
                </span>
                <span className="tfe-team-field__cta">{value ? 'Change' : 'Choose'} <i className="fas fa-chevron-right" aria-hidden="true" /></span>
            </button>
            {error && <p className="tfe-form-error">{error}</p>}
            <TeamPickerDialog open={picking} onClose={() => setPicking(false)} teams={teams} value={value} onSelect={onChange} tournament={tournament?.short_name || tournament?.name || ''} />
        </div>
    );
}
