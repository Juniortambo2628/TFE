import axios from 'axios';

/** The header search's own records, for the kit's DashboardSearch (Admin\SearchController). */
export async function findAdminRecords(query, { signal } = {}) {
    const { data } = await axios.get(route('admin.search'), { params: { q: query }, signal });
    return data.results;
}
