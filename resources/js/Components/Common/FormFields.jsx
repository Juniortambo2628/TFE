import React from 'react';
import ImageUpload from '@/Components/Common/ImageUpload';

/**
 * A dashboard form from a list of its fields, on the shared field classes.
 *
 *   <form id="shop" onSubmit={save}>
 *     <FieldGrid form={useForm({…})} fields={[{ name, label, … }]} />
 *   </form>
 *   … footer: <SaveBar form="shop" processing dirty />
 *
 * A field: { name, label, type: text|textarea|select|date|number|email|url|tel|color|datetime-local|password|file|check|image,
 *            options?, required?, placeholder?, help?, wide?, rows?, min?, max?, step?, autoComplete?, hidden? }
 * An image field takes the picture it has now as `current`, `onClear` and,
 * with `gallery`, `onPick(url)`.
 */
export function FieldGrid({ form, fields, columns = 2, prefix = 'f' }) {
    return (
        <div className={`tfe-form-grid tfe-form-grid--${columns}`}>
            {fields.filter((f) => f && !f.hidden).map((f) => (
                <Field
                    key={f.name}
                    field={f}
                    id={`${prefix}-${f.name}`}
                    value={form.data[f.name]}
                    error={form.errors[f.name]}
                    onChange={(value) => form.setData(f.name, value)}
                />
            ))}
        </div>
    );
}

export function Field({ field, id, value, error, onChange }) {
    const { type = 'text' } = field;
    const note = (error || field.help) && (
        <p id={`${id}-note`} className={error ? 'tfe-form-error' : 'tfe-form-help'}>{error || field.help}</p>
    );
    const wide = field.wide ? ' tfe-form-field--wide' : '';

    if (type === 'check') {
        return (
            <div className={`tfe-form-field${wide}`}>
                <label className="tfe-check" htmlFor={id}>
                    <input id={id} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} aria-describedby={note ? `${id}-note` : undefined} />
                    <span>{field.label}</span>
                </label>
                {note}
            </div>
        );
    }
    if (type === 'image') {
        return (
            <div className={`tfe-form-field${wide}`} role="group" aria-label={field.label}>
                <span className="tfe-form-label">{field.label}</span>
                <ImageUpload
                    value={field.current}
                    variant={field.variant}
                    hint={field.hint}
                    gallery={field.gallery}
                    onPick={field.onPick}
                    onFile={onChange}
                    onClear={() => { onChange(null); field.onClear?.(); }}
                />
                {note}
            </div>
        );
    }

    if (type === 'file') {
        return (
            <div className={`tfe-form-field${wide}`}>
                <label className="tfe-form-label" htmlFor={id}>{field.label}</label>
                <input id={id} type="file" className="tfe-input" accept={field.accept} onChange={(e) => onChange(e.target.files[0] || null)} aria-describedby={note ? `${id}-note` : undefined} />
                {note}
            </div>
        );
    }

    const shared = {
        id,
        value: value ?? '',
        required: field.required,
        disabled: field.disabled,
        placeholder: field.placeholder,
        'aria-describedby': note ? `${id}-note` : undefined,
        'aria-invalid': error ? true : undefined,
        onChange: (e) => onChange(e.target.value),
    };
    return (
        <div className={`tfe-form-field${wide}`}>
            <label className="tfe-form-label" htmlFor={id}>{field.label}</label>
            {type === 'textarea' && <textarea className="tfe-textarea" rows={field.rows || 5} maxLength={field.maxLength} {...shared} />}
            {type === 'select' && (
                <select className="tfe-select" {...shared}>
                    {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            )}
            {!['textarea', 'select'].includes(type) && (
                <input
                    type={type}
                    className={type === 'color' ? 'tfe-color-swatch' : 'tfe-input'}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    maxLength={field.maxLength}
                    autoComplete={field.autoComplete}
                    {...shared}
                />
            )}
            {note}
        </div>
    );
}

/** The foot of a card that is a form: whether anything is unsaved, and Save (it submits the form with id `form`). */
export function SaveBar({ form, processing, dirty, label = 'Save changes' }) {
    return (
        <div className="dash-save">
            <span role="status">{dirty ? 'You have unsaved changes.' : 'Everything is saved.'}</span>
            <button type="submit" form={form} className="tfe-btn tfe-btn--filled" disabled={processing || !dirty}>
                {processing ? 'Saving…' : label}
            </button>
        </div>
    );
}
