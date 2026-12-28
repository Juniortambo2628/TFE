import axios from 'axios';

const finder = (name) => async (query, { signal } = {}) => {
    const { data } = await axios.get(route(name), { params: { q: query }, signal });
    return data.results;
};

/** The header search's own records, for the kit's DashboardSearch (Admin\SearchController). */
export const findAdminRecords = finder('admin.search');

/** The same for a fan, a school or a partner (App\Support\RecordSearch). */
export const findRecords = finder('search.records');
