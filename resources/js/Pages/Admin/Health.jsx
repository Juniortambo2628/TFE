import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardPage from '@/Components/Common/DashboardPage';
import { FactList } from '@/Components/Common/DashboardBlocks';
import { formatDateTime } from '@/lib/utils';

const STATUS = { ok: ['approved', 'Working'], warning: ['pending', 'Needs a look'], error: ['rejected', 'Not working'] };

function Result({ status, message }) {
    const [tone, words] = STATUS[status] || STATUS.warning;
    return (
        <span className="flex items-start justify-between gap-4 text-sm">
            <span className="min-w-0">{message}</span>
            <span className={`tfe-pill tfe-pill--${tone} shrink-0`}>{words}</span>
        </span>
    );
}

/**
 * Whether TFE is well: the database, email, the queue, the scheduler and last
 * night's backup. The checks are the kit's (Okjt\Kit\Health), drawn with TFE's
 * own pieces: the kit's AdminHealthPanel is for light pages.
 */
export default function Health({ report }) {
    const [checking, setChecking] = useState(false);
    const again = () => router.reload({ only: ['report'], onStart: () => setChecking(true), onFinish: () => setChecking(false) });

    return (
        <AdminLayout title="Health">
            <DashboardPage
                hero={{ title: 'Health', subtitle: 'Whether everything TFE runs on is working, and when the last backup was made.', breadcrumbs: [{ label: 'Health' }] }}
                card={{ title: 'Checks', description: `Checked ${formatDateTime(report.timestamp)}` }}
                toolbar={{ actions: [{ id: 'again', label: checking ? 'Checking…' : 'Check again', icon: 'fa-sync-alt', onClick: again, variant: 'primary', disabled: checking }] }}
            >
                <div aria-live="polite">
                    <FactList facts={Object.values(report.checks).map((check) => [check.label, <Result key={check.label} {...check} />])} />
                </div>
            </DashboardPage>
        </AdminLayout>
    );
}
