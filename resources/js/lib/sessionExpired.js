// What to say when the server answers 419: the session, and its CSRF token,
// ended while the page was open.

export function sessionExpiredToast(load = () => import('sonner')) {
    return load()
        .then(({ toast }) => toast.error('Your session expired — please refresh the page to continue.', { duration: 8000 }))
        .catch(() => { /* the toast is optional */ });
}

/**
 * The same for Inertia visits. Inertia's own answer is a dialog holding the raw
 * error page, which covers toasts, so it is stopped where a toast can show.
 * Pages without a toaster (the public ones) keep the dialog.
 */
export function installSessionExpired(router, { hasToaster, notify = sessionExpiredToast } = {}) {
    const canToast = hasToaster ?? (() => !!document.querySelector('section[aria-label^="Notifications"]'));

    return router.on('httpException', (event) => {
        if (event.detail?.response?.status !== 419 || !canToast()) return;
        event.preventDefault();
        notify();
    });
}
