import React, { lazy, Suspense } from 'react';
import { usePage } from '@inertiajs/react';

const FanKitShell = lazy(() => import('./FanKitShell'));
const InstitutionKitShell = lazy(() => import('./InstitutionKitShell'));

/**
 * The persistent layout for every Fan/ and Institution/ page (app.jsx).
 *
 * An institution plans its trips on fan pages (the Budget Calculator,
 * Itineraries, the Match Schedule), so the menu follows the ACCOUNT, not the
 * page. Being one layout component for both page groups is what keeps the
 * shell mounted when an institution moves between them.
 */
export default function FanShell({ children }) {
    const { auth } = usePage().props;
    const Shell = auth?.user?.account_type === 'institution' ? InstitutionKitShell : FanKitShell;
    return <Suspense fallback={null}><Shell>{children}</Shell></Suspense>;
}
