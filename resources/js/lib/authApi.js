import { router } from '@inertiajs/react';

/** The kit's auth API paths, on TFE's own routes. */
const ROUTES = {
    '/login': 'login',
    '/forgot-password': 'password.email',
    '/reset-password': 'password.store',
};

/** Laravel's errors as the kit reads them: a list for each field, and the first as the message. */
export function refusal(errors = {}) {
    const lists = Object.fromEntries(Object.entries(errors).map(([field, message]) => [field, [message].flat()]));
    return { response: { data: { errors: lists, message: Object.values(lists)[0]?.[0] || 'Something went wrong. Please try again.' } } };
}

/**
 * What the kit's sign-in pages call. It answers like their API but makes an
 * Inertia visit, so the server's redirect (two-factor, the page the person was
 * going to, their role's dashboard) is followed as it always was.
 */
export const authApi = {
    post: (path, data) => new Promise((resolve, reject) => {
        router.post(route(ROUTES[path]), data, {
            onSuccess: (page) => resolve({ data: {}, message: page.props.status }),
            onError: (errors) => reject(refusal(errors)),
            // No answer at all: the first two have settled it otherwise.
            onFinish: () => reject(refusal()),
        });
    }),
};
