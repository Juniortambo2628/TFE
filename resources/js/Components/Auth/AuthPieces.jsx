/**
 * What TFE's sign-in pages need and the kit's have no part for: a quiet note,
 * and the Back / Next row of a sign-up in steps.
 */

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
