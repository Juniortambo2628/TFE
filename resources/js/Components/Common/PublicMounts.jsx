import React, { useEffect } from 'react';
import TripPlannerDialog from '@/Components/Common/TripPlannerDialog';
import PublicTabBar from '@/Components/PublicTabBar';
import InstallPrompt from '@/Components/Common/InstallPrompt';
import { openTripPlanner } from '@/lib/tripPlanner';

/**
 * What every public page mounts once, whichever frame draws it (Header, or
 * the site kit's Layouts/SiteFrame): the trip planner any CTA opens with
 * openTripPlanner(), the phone tab bar and the install prompt.
 */
export default function PublicMounts({ menuOpen, onToggleMenu, menuId }) {
    // `?plan=1` opens the trip planner: the installed app's "Plan a trip"
    // shortcut (manifest.webmanifest) lands here. After the dialog has
    // mounted, so its listener is there to hear it.
    useEffect(() => {
        if (new URLSearchParams(window.location.search).get('plan') !== '1') return undefined;
        const t = setTimeout(() => openTripPlanner(), 0);
        return () => clearTimeout(t);
    }, []);

    return (
        <>
            <TripPlannerDialog />
            <PublicTabBar menuOpen={menuOpen} onToggleMenu={onToggleMenu} menuId={menuId} />
            <InstallPrompt />
        </>
    );
}
