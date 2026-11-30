import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    BASE_TIERS,
    bestBlock,
    blockAt,
    blockLayout,
    blockView,
    describeSeats,
    seatGrid,
    seatPosition,
    seatsInRow,
    resolveTiers,
    standLayout,
    viewpoint,
} from '../../resources/js/lib/stadiumBowl.js';

/*
 * Guards the stands-and-blocks layout. tests/fixtures/stadium-blocks.json is
 * the contract with App\Support\StadiumLayout (tests/Unit/StadiumLayoutTest.php
 * reads the same file): a block code is what a fan's ticket is sold against,
 * so the two sides must name the same block at the same place.
 */

const fixture = JSON.parse(
    readFileSync(new URL('../fixtures/stadium-blocks.json', import.meta.url), 'utf8'),
);
const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('every tier matches the shared fixture, code for code', () => {
    fixture.tiers.forEach((expected, i) => {
        const actual = blockLayout(i + 1);

        assert.equal(actual.length, expected.length, `tier ${i + 1} block count`);
        actual.forEach((b, j) => {
            assert.equal(b.code, expected[j].code);
            assert.equal(b.stand, expected[j].stand);
            assert.ok(close(b.start, expected[j].start), `${b.code} start`);
            assert.ok(close(b.end, expected[j].end), `${b.code} end`);
        });
    });
});

test('the stands tile the whole ground with no gaps or overlaps', () => {
    const stands = standLayout();

    stands.slice(1).forEach((s, i) => assert.ok(close(s.start, stands[i].end), `${s.key} start`));
    assert.ok(close(stands[stands.length - 1].end - stands[0].start, Math.PI * 2));
});

test('codes lead with the tier number and are unique', () => {
    const codes = [1, 2, 3, 4].flatMap((n) => blockLayout(n).map((b) => b.code));

    assert.equal(new Set(codes).size, codes.length);
    assert.equal(blockLayout(3)[6].code, '307');
});

test('the halfway line is in the West Stand, the main stand', () => {
    const tiers = resolveTiers(BASE_TIERS.map((t) => ({ key: t.key })), 60000);

    assert.equal(blockAt(tiers[0], viewpoint('halfway').angle).stand, 'west');
    assert.equal(blockAt(tiers[0], viewpoint('goal').angle).stand, 'north');
    assert.equal(blockAt(tiers[0], viewpoint('corner').angle).stand, 'north_west');
});

test('blockAt finds a block for any angle, wrapping round', () => {
    const tiers = resolveTiers([{ key: 'vip' }], 60000);
    // Inside a block: PI/2 itself is a boundary (the West Stand has an even
    // number of blocks), where rounding may pick either neighbour.
    const a = Math.PI / 2 + 0.05;
    const b = blockAt(tiers[0], a);

    assert.equal(blockAt(tiers[0], a + Math.PI * 4).code, b.code);
    assert.equal(blockAt(tiers[0], a - Math.PI * 2).code, b.code);
});

test('block codes follow the tier FIXED position, even when one is missing', () => {
    // No VIP row in the payload: Premium is still tier 2, block 2xx.
    const tiers = resolveTiers([{ key: 'premium' }], 60000);

    assert.equal(tiers[0].blocks[0].code, '201');
});

test('a block with its own row carries its own figures and id', () => {
    const tiers = resolveTiers([{
        key: 'vip',
        sold_pct: 50,
        blocks: [{ id: 9, code: '107', capacity: 100, sold: 90, remaining: 10, sold_pct: 90, is_sold_out: false }],
    }], 60000);
    const own = tiers[0].blocks.find((b) => b.code === '107');
    const other = tiers[0].blocks.find((b) => b.code === '108');

    assert.equal(own.blockId, 9);
    assert.equal(own.booked, 0.9);
    assert.equal(own.inherited, false);
    // Without a row: the tier's figure, flagged, and nothing to buy.
    assert.equal(other.blockId, null);
    assert.equal(other.booked, 0.5);
    assert.equal(other.inherited, true);
});

test('an unknown tier occupancy stays unknown on every block', () => {
    const tiers = resolveTiers([{ key: 'vip', sold_pct: null }], 60000);

    assert.ok(tiers[0].blocks.every((b) => b.booked === null));
});

test('bestBlock picks the most room among real, open blocks', () => {
    const tiers = resolveTiers([{
        key: 'vip',
        blocks: [
            { id: 1, code: '101', remaining: 5, sold_pct: 90 },
            { id: 2, code: '102', remaining: 40, sold_pct: 20 },
            { id: 3, code: '103', remaining: 0, sold_pct: 100, is_sold_out: true },
        ],
    }], 60000);

    assert.equal(bestBlock(tiers[0]).code, '102');
    assert.equal(bestBlock(resolveTiers([{ key: 'vip' }], 60000)[0]), null);
});

test('seat grids match the shared fixture', () => {
    fixture.seat_grids.forEach((c) => {
        assert.deepEqual(
            seatGrid(c.capacity, c.tier),
            { rows: c.rows, perRow: c.per_row, lastRow: c.last_row },
            `capacity ${c.capacity}, tier ${c.tier}`,
        );
    });
});

test('a seat grid holds exactly its capacity', () => {
    [1, 7, 49, 104, 360, 799, 12345].forEach((cap) => {
        [1, 2, 3, 4].forEach((tier) => {
            const g = seatGrid(cap, tier);
            let total = 0;
            for (let r = 1; r <= g.rows; r += 1) total += seatsInRow(g, r);
            assert.equal(total, cap, `capacity ${cap}, tier ${tier}`);
        });
    });
});

test('describeSeats groups runs by row, as the receipt does', () => {
    // Same cases as tests/Unit/SeatAllocatorTest.php's label test.
    assert.equal(
        describeSeats([
            { row: 4, number: 9 }, { row: 4, number: 7 }, { row: 4, number: 8 },
            { row: 5, number: 2 }, { row: 4, number: 12 },
        ]),
        'Row 4 · Seats 7–9, 12; Row 5 · Seat 2',
    );
    assert.equal(describeSeats([{ row: 1, number: 3 }]), 'Row 1 · Seat 3');
    assert.equal(describeSeats([]), '');
});

test('seats sit inside their block: front row nearest the pitch, numbers along it', () => {
    const tiers = resolveTiers(BASE_TIERS.map((t) => ({ key: t.key })), 60000);
    const tier = tiers[2];
    const block = tier.blocks[10];
    const grid = seatGrid(360, 3);

    const front = seatPosition(tiers, tier.key, block, grid, 1, 1);
    const back = seatPosition(tiers, tier.key, block, grid, grid.rows, 1);
    const last = seatPosition(tiers, tier.key, block, grid, 1, grid.perRow);

    assert.ok(front.radius < back.radius, 'row 1 is the front');
    assert.ok(front.radius > tier.innerR && back.radius < tier.outerR, 'within the tier');
    [front, last].forEach((s) => assert.ok(s.angle > block.start && s.angle < block.end, 'within the block'));
    assert.ok(last.angle > front.angle, 'numbers run in angle order');
});

test('the close block view looks at the block from the pitch side', () => {
    const tiers = resolveTiers(BASE_TIERS.map((t) => ({ key: t.key })), 60000);
    const v = blockView(tiers, 'upper', Math.PI / 2);
    const camX = v.target[0] + v.radius * Math.sin(v.polar) * Math.sin(v.azimuth);
    const camZ = v.target[2] + v.radius * Math.sin(v.polar) * Math.cos(v.azimuth);
    const camY = v.target[1] + v.radius * Math.cos(v.polar);

    assert.ok(Math.hypot(camX, camZ) < Math.hypot(v.target[0], v.target[2]), 'in front of the block');
    assert.ok(camY > v.target[1], 'looking down across the rows');
});

test('an upgrade offers the next tier up, at the same place, for the real difference', async () => {
    const { upgradeFor } = await import('../../resources/js/lib/stadiumBowl.js');
    const tiers = resolveTiers([
        { key: 'vip', tier_id: 1, price: 240, sold_pct: 50, blocks: [{ id: 11, code: '111', remaining: 9, sold_pct: 50 }] },
        { key: 'premium', tier_id: 2, price: 120, sold_pct: 50, blocks: [{ id: 21, code: '211', remaining: 9, sold_pct: 50 }] },
        { key: 'standard', tier_id: 3, price: 60, sold_pct: 50 },
    ], 60000);
    const premium211 = tiers[1].blocks.find((b) => b.code === '211');
    const offer = upgradeFor(tiers, 'premium', premium211);

    assert.equal(offer.tier.key, 'vip');
    assert.equal(offer.extra, 120);
    assert.equal(offer.block.code, '111', 'same place round the ground');
});

test('an upgrade skips a sold-out tier and offers nothing from the best tier', async () => {
    const { upgradeFor } = await import('../../resources/js/lib/stadiumBowl.js');
    const tiers = resolveTiers([
        { key: 'vip', tier_id: 1, price: 240, is_sold_out: true },
        { key: 'premium', tier_id: 2, price: 120, is_sold_out: true },
        { key: 'standard', tier_id: 3, price: 60 },
    ], 60000);
    const standard = tiers[2].blocks[5];

    assert.equal(upgradeFor(tiers, 'standard', standard), null, 'both better tiers sold out');
    assert.equal(upgradeFor(tiers, 'vip', tiers[0].blocks[0]), null, 'nothing above VIP');
});

test('no prices, no upgrade: an aggregate or catalogue bowl offers none', async () => {
    const { upgradeFor } = await import('../../resources/js/lib/stadiumBowl.js');
    const tiers = resolveTiers([{ key: 'vip' }, { key: 'premium' }], 60000);

    assert.equal(upgradeFor(tiers, 'premium', tiers[1].blocks[0]), null);
});

test('a block carries its stand price, else the tier price; the tier quotes its from-price', () => {
    const tiers = resolveTiers([
        { key: 'vip', tier_id: 1, price: 240, from_price: 192, blocks: [
            { id: 11, code: '101', remaining: 9, price: 192 },
            { id: 12, code: '102', remaining: 9 },
        ] },
        { key: 'premium', tier_id: 2, price: 120 },
    ], 60000);

    assert.equal(tiers[0].fromPrice, 192);
    assert.equal(tiers[0].blocks.find((b) => b.code === '101').price, 192);
    assert.equal(tiers[0].blocks.find((b) => b.code === '102').price, 240, 'no stand price: the tier price');
    assert.equal(tiers[1].fromPrice, 120, 'no from_price sent: the base price');
    assert.ok(tiers[1].blocks.every((b) => b.price === 120), 'inherited blocks carry the tier price');
});

test('an upgrade compares block prices: a dearer stand below is no upgrade target, a cheaper one above is not offered', async () => {
    const { upgradeFor } = await import('../../resources/js/lib/stadiumBowl.js');
    const tiers = resolveTiers([
        { key: 'vip', tier_id: 1, price: 240, blocks: [{ id: 11, code: '111', remaining: 9, price: 150 }] },
        { key: 'premium', tier_id: 2, price: 120, blocks: [{ id: 21, code: '211', remaining: 9, price: 200 }] },
    ], 60000);

    // Premium 211 at 200; VIP 111 at 150 is cheaper, so it is not an upgrade sold for "+$X".
    assert.equal(upgradeFor(tiers, 'premium', tiers[1].blocks.find((b) => b.code === '211')), null);

    const tiers2 = resolveTiers([
        { key: 'vip', tier_id: 1, price: 240, blocks: [{ id: 11, code: '111', remaining: 9, price: 300 }] },
        { key: 'premium', tier_id: 2, price: 120, blocks: [{ id: 21, code: '211', remaining: 9, price: 200 }] },
    ], 60000);
    const offer = upgradeFor(tiers2, 'premium', tiers2[1].blocks.find((b) => b.code === '211'));
    assert.equal(offer.extra, 100, 'the difference between the two blocks, not the tiers');
});

test('boxes sit in a row along the main stand, between Premium and Standard', async () => {
    const { boxLayout, boxSeatView, cheapestOpenBox, inMainStand, tierBaseHeights } = await import('../../resources/js/lib/stadiumBowl.js');
    const tiers = resolveTiers(BASE_TIERS.map((t) => ({ key: t.key })), 60000);
    const payload = Array.from({ length: 12 }, (_, i) => ({
        id: i + 1, code: String(i + 1), name: `Skybox ${i + 1}`, seats: 8, price: 1000 + i, is_booked: i === 0,
    }));
    const boxes = boxLayout(tiers, payload);
    const premium = tiers[1];
    const bases = tierBaseHeights(tiers);

    assert.equal(boxes.length, 12);
    boxes.forEach((b) => assert.ok(inMainStand(b.angle), `${b.name} is on the main stand`));
    boxes.slice(1).forEach((b, i) => assert.ok(b.angle > boxes[i].angle, 'in order'));
    boxes.forEach((b) => {
        const r = Math.hypot(b.center[0], b.center[2]);
        assert.ok(r > premium.innerR, 'outside the Premium front');
        assert.ok(b.floor >= bases[1] + premium.height, 'standing on the Premium tier');
    });

    // The guest looks out from inside their own box, towards the pitch.
    const v = boxSeatView(boxes[5]);
    assert.ok(Math.hypot(v.eye[0], v.eye[2]) < Math.hypot(boxes[5].center[0], boxes[5].center[2]));

    assert.equal(cheapestOpenBox(boxes).code, '2', 'box 1 is booked');
});

test('no Premium or Standard tier, no boxes: nowhere honest to put them', async () => {
    const { boxLayout } = await import('../../resources/js/lib/stadiumBowl.js');
    const tiers = resolveTiers([{ key: 'vip' }, { key: 'upper' }], 60000);

    assert.deepEqual(boxLayout(tiers, [{ id: 1, code: '1', name: 'Skybox 1', seats: 8 }]), []);
});
