import { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';

const searchOf = (url) => new URLSearchParams(url.split('?')[1] || '').get('search') || '';

/**
 * A list's search box, started from `?search=` in the address, which is how
 * the header search opens a list on one record. Picking another record while
 * the list is open changes the address and not the page, so it follows it.
 */
export default function useUrlSearch() {
    const { url } = usePage();
    const asked = searchOf(url);
    const [search, setSearch] = useState(asked);
    useEffect(() => { if (asked) setSearch(asked); }, [asked]);
    return [search, setSearch];
}
