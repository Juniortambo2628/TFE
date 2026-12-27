import React, { useState } from 'react';
import { toast } from 'sonner';
import FanLayout from '@/Layouts/FanLayout';
import RecordsPage, { NameCell, Pill } from '@/Components/Common/RecordsPage';
import { DashboardSection, FactList } from '@/Components/Common/DashboardBlocks';
import { useTournament } from '@/Context/TournamentContext';
import { assetPath } from '@/lib/assets';
import { formatMoney } from '@/lib/utils';

/** The store's prices are in shillings. */
const price = (amount) => formatMoney(amount, 'KES');

const COLUMNS = [
    { id: 'name', label: 'Item', primary: true, render: (p) => <NameCell name={p.name} sub={p.description} image={p.image && assetPath(p.image)} icon="fa-tshirt" /> },
    { id: 'category', label: 'Category', width: '10rem', render: (p) => p.category },
    { id: 'stock', label: 'Stock', width: '8rem', render: (p) => <Pill tone={p.in_stock ? 'approved' : 'pending'}>{p.in_stock ? 'In stock' : 'Sold out'}</Pill> },
    { id: 'price', label: 'Price', width: '9rem', align: 'right', phone: true, render: (p) => price(p.price) },
];

/** Fan gear: categories and the basket in the side panel, the items in the card. */
export default function FanStore({ products = [], categories = [] }) {
    const { tournament } = useTournament();
    const [category, setCategory] = useState('All');
    const [search, setSearch] = useState('');
    const [basket, setBasket] = useState({}); // product id → how many

    const q = search.trim().toLowerCase();
    const rows = products.filter((p) => (category === 'All' || p.category === category) && (!q || `${p.name} ${p.description || ''}`.toLowerCase().includes(q)));
    const picked = products.filter((p) => basket[p.id]);
    const total = picked.reduce((sum, p) => sum + p.price * basket[p.id], 0);
    const put = (p, by) => {
        const count = Math.max(0, (basket[p.id] || 0) + by);
        setBasket({ ...basket, [p.id]: count });
        toast.success(by > 0 ? `${p.name} is in your basket` : `${p.name} taken out`);
    };

    return (
        <FanLayout title="Store">
            <RecordsPage
                hero={{ title: 'Store', subtitle: `Fan gear for ${tournament?.name || 'the tournament'}.`, breadcrumbs: [{ label: 'Store' }] }}
                label="Store items"
                rows={rows}
                columns={COLUMNS}
                view="cards"
                card={(p) => ({
                    title: p.name,
                    eyebrow: p.category,
                    desc: p.description,
                    artwork: { icon: 'fas fa-tshirt' },
                    cover: p.image ? assetPath(p.image) : undefined,
                    status: p.in_stock ? undefined : 'Sold out',
                    meta: [{ label: 'Price', value: price(p.price) }],
                })}
                search={{ value: search, onChange: setSearch, placeholder: 'Search the store' }}
                panel={{
                    id: 'store',
                    title: 'Categories',
                    icon: 'fa-store',
                    items: categories.map((c) => ({
                        id: c,
                        label: c === 'All' ? 'Everything' : c,
                        icon: c === 'All' ? 'fa-list' : 'fa-tag',
                        count: c === 'All' ? products.length : products.filter((p) => p.category === c).length,
                    })),
                    activeId: category,
                    onChange: setCategory,
                    contentLabel: 'Your basket',
                    contentIcon: 'fa-shopping-basket',
                    content: picked.length > 0 && (
                        <DashboardSection title="Your basket">
                            <FactList facts={[...picked.map((p) => [`${basket[p.id]} × ${p.name}`, price(p.price * basket[p.id])]), ['Total', price(total)]]} />
                            <p className="dash-note">Checkout is not open yet. Your basket is kept until you leave this page.</p>
                        </DashboardSection>
                    ),
                }}
                record={(p) => ({
                    label: p.name,
                    actions: [
                        { id: 'add', label: 'Add to basket', icon: 'fa-cart-plus', variant: 'primary', hidden: !p.in_stock, onClick: () => put(p, 1) },
                        { id: 'remove', label: 'Take one out', icon: 'fa-minus', hidden: !basket[p.id], onClick: () => put(p, -1) },
                    ],
                })}
                empty={{ icon: 'fa-store', title: products.length ? 'Nothing matches' : 'The store is empty for now', body: products.length ? 'Pick “Everything”, or clear the search.' : 'New items are added through the tournament.' }}
            />
        </FanLayout>
    );
}
