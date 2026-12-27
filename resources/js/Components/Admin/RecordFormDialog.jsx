import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import TfeModal from '@/Components/Common/TfeModal';
import ImageUpload from '@/Components/Common/ImageUpload';
import { FieldGrid } from '@/Components/Common/FormFields';

const FORM = 'admin-record-form';

const blank = (field) => (field.type === 'check' ? false : field.type === 'image' ? null : '');

/**
 * Add or edit one record (an article, an event, an ad, an announcement) from
 * a list of its fields. Mount it only while it is open, with the record's id
 * as its `key`: the form reads its values on first mount.
 *
 * @param {string} label   what it is ("News article")
 * @param {object} [record] the one being edited; none: a new one
 * @param {Array}  fields  FormFields' own, and `initial` for a new record. An image field gets a tab
 *                         of its own; its `current(record)` is the picture it has now.
 * @param {{ store: string, update: string }} routes  route names
 */
export default function RecordFormDialog({ label, record = null, fields, routes, onClose }) {
    const [tab, setTab] = useState('details');
    const image = fields.find((f) => f.type === 'image');
    const plain = fields.filter((f) => f !== image);
    const form = useForm(
        Object.fromEntries(fields.map((f) => [f.name, f === image ? null : record?.[f.name] ?? f.initial ?? blank(f)])),
    );
    const { setData, post, transform, processing, errors, isDirty } = form;

    const save = (e) => {
        e.preventDefault();
        // A picture needs a real POST, and PHP only reads files on one, so an
        // edit says PUT in the form. No new picture: say nothing about it.
        transform((values) => {
            const sent = { ...values, ...(record && { _method: 'put' }) };
            if (image && !sent[image.name]) delete sent[image.name];
            for (const f of plain) if (f.type === 'check') sent[f.name] = sent[f.name] ? 1 : 0;
            return sent;
        });
        post(record ? route(routes.update, record.id) : route(routes.store), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: onClose,
            // Show the tab the first fault is on.
            onError: (found) => setTab(image && Object.keys(found).every((k) => k === image.name) ? 'image' : 'details'),
        });
    };

    return (
        <TfeModal
            open
            onClose={onClose}
            size="lg"
            label={label}
            title={record ? record.title || `Edit ${label.toLowerCase()}` : `New ${label.toLowerCase()}`}
            activeTab={tab}
            onTabChange={setTab}
            tabs={[
                { id: 'details', label: 'Details', icon: 'fas fa-circle-info' },
                ...(image ? [{ id: 'image', label: image.label, icon: 'fas fa-image' }] : []),
            ]}
            footer={(
                <>
                    <button type="button" className="tfe-btn" onClick={onClose} disabled={processing}>Cancel</button>
                    <button type="submit" form={FORM} className="tfe-btn tfe-btn--filled" disabled={processing || (record && !isDirty)}>
                        {processing ? 'Saving…' : record ? 'Save changes' : `Add ${label.toLowerCase()}`}
                    </button>
                </>
            )}
        >
            <form id={FORM} onSubmit={save}>
                <div hidden={tab !== 'details'}>
                    <FieldGrid form={form} fields={plain} prefix="record" />
                </div>
                {image && (
                    <div className="tfe-form-field" hidden={tab !== 'image'}>
                        <ImageUpload
                            value={record && image.current ? image.current(record) : null}
                            onFile={(file) => setData(image.name, file)}
                            onClear={() => setData(image.name, null)}
                        />
                        {errors[image.name] && <p className="tfe-form-error">{errors[image.name]}</p>}
                    </div>
                )}
            </form>
        </TfeModal>
    );
}
