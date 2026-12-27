import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import ConfirmationDialog from '@/Components/ConfirmationDialog';

/** "Delete X?" for the record in `target` ({ url, title, text }); null: closed. */
export default function DeleteRecord({ target, onClose }) {
    const [working, setWorking] = useState(false);
    return (
        <ConfirmationDialog
            open={!!target}
            onOpenChange={(open) => !open && onClose()}
            title={`Delete ${target?.title}?`}
            description={target?.text || 'This cannot be undone.'}
            confirmText="Delete"
            variant="destructive"
            isLoading={working}
            onConfirm={() => router.delete(target.url, {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setWorking(true),
                onFinish: () => { setWorking(false); onClose(); },
            })}
        />
    );
}
