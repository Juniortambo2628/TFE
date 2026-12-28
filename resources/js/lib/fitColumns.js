// Which of a table's columns fit its card, so the record's name is never
// squeezed to a few letters (tests/JS/fitColumns.test.mjs).

/** The least the name column is left with: its picture and a few words. */
const NAME_REM = 14;
const OTHER_REM = 8;

/**
 * The kit's table shares one card width: every other column takes its `width`
 * and the name gets what is left. When that is too little, the last columns
 * go, the `phone` ones (the ones that matter at a glance) last of all.
 *
 * @param {Array}  columns AdminRecordTable's
 * @param {number|null} width the card's width in rem; null (not measured yet) keeps them all
 */
export function fitColumns(columns, width) {
    if (!width) return columns;
    const name = columns.find((c) => c.primary) || columns[0];
    const rest = columns.filter((c) => c !== name && !c.detailOnly);
    let room = width - NAME_REM;
    const kept = new Set([name]);
    for (const c of [...rest.filter((r) => r.phone), ...rest.filter((r) => !r.phone)]) {
        const size = parseFloat(c.width) || OTHER_REM;
        if (!c.phone && size > room) break;
        kept.add(c);
        room -= size;
    }
    return columns.filter((c) => c.detailOnly || kept.has(c));
}
