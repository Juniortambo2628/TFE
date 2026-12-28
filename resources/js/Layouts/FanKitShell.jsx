import React from 'react';
import KitShell from './KitShell';
import { findRecords } from '@/lib/recordSearch';
import { FAN_MENU, FAN_TABS } from '@/Components/Fan/menu';
import TournamentSwitcher from '@/Components/Common/TournamentSwitcher';

const SEARCH = { find: findRecords, placeholder: 'Search trips, tickets, tribes, partners and pages' };

/** A fan's dashboard on the OKJT kit's shell, like every other role's. The header has their tournament instead of a role badge. */
export default function FanKitShell({ children }) {
    return (
        <KitShell role="fan" menu={FAN_MENU} tabs={FAN_TABS} homeRoute="fan.dashboard" headerTools={TournamentSwitcher} search={SEARCH}>
            {children}
        </KitShell>
    );
}
