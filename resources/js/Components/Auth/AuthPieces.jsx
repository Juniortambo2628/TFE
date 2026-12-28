/**
 * What TFE's sign-in pages need and the kit's have no part for: a select, a
 * tick box, a quiet note, and the Back / Next row of a sign-up in steps.
 * Kit candidate: `AuthSelect` and `AuthCheck` beside `AuthField`.
 */

export function AuthSelect({ id, label, error, children, ...props }) {
    return (
        <div>
            <label htmlFor={id} className="block text-xs font-semibold text-body mb-2">{label}</label>
            <select id={id} className="tfe-auth-select" aria-invalid={error ? 'true' : undefined} aria-describedby={error ? `${id}-error` : undefined} {...props}>
                {children}
            </select>
            {error && <p id={`${id}-error`} className="tfe-auth-error">{error}</p>}
        </div>
    );
}

export function AuthCheck({ id, checked, onChange, error, children }) {
    return (
        <div>
            <label className="tfe-auth-check" htmlFor={id}>
                <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-describedby={error ? `${id}-error` : undefined} />
                <span>{children}</span>
            </label>
            {error && <p id={`${id}-error`} className="tfe-auth-error">{error}</p>}
        </div>
    );
}

export function AuthNote({ icon, children }) {
    return (
        <p className="tfe-auth-note">
            {icon && <i className={icon} aria-hidden="true" />}
            <span>{children}</span>
        </p>
    );
}

/** Back beside the main button. On a phone the row stays at the bottom of the screen. */
export function StepButtons({ children }) {
    return <div className="tfe-auth-steps">{children}</div>;
}
