/** One field the hotel and a pack differ in, each side as it reads; null where a side hasn't the field. */
export interface FieldDiff {
    /** Empty when the two are compared whole: one of them is no object. */
    field: string;
    hotel: string | null;
    pack: string | null;
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const parsed = (text: string): Json => {
    try {
        return JSON.parse(text) as Json;
    } catch {
        // What stands for a file (a room, a bundle) is a line of text, not JSON.
        return text;
    }
};

const isObject = (value: Json): value is { [key: string]: Json } => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A list of objects (an achievement's levels, a page's offers), which two values are compared by row by row. */
const isRows = (value: Json | undefined): value is { [key: string]: Json }[] => Array.isArray(value) && value.length > 0 && value.every(isObject);

const shown = (value: Json | undefined) => (value === undefined ? null : typeof value === 'string' ? value : JSON.stringify(value));

/** A value with its objects' fields in one order, so two that hold the same are written the same. */
const ordered = (value: Json): Json =>
    Array.isArray(value)
        ? value.map(ordered)
        : isObject(value)
            ? Object.fromEntries(Object.entries(value).sort(([ a ], [ b ]) => (a < b ? -1 : 1)).map(([ key, x ]) => [ key, ordered(x) ]))
            : value;

const same = (a: Json | undefined, b: Json | undefined) =>
    a === b || (a !== undefined && b !== undefined && JSON.stringify(ordered(a)) === JSON.stringify(ordered(b)));

/**
 * What differs between the hotel's value of an item and the pack's, field by field, in the
 * pack's order and then the fields only the hotel has. A field inside another is named by its
 * path (`offer.price`), and one inside a list of objects by its place there, from 1 (`levels 2.points`);
 * any other list is compared whole.
 */
export const packDiff = (hotelValue: string, packValue: string): FieldDiff[] => {
    const walk = (hotel: Json | undefined, pack: Json | undefined, field: string): FieldDiff[] => {
        if (same(hotel, pack))
            return [];

        if (hotel !== undefined && pack !== undefined && isObject(hotel) && isObject(pack))
            return [ ...new Set([ ...Object.keys(pack), ...Object.keys(hotel) ]) ].flatMap(key => walk(hotel[key], pack[key], field ? `${field}.${key}` : key));

        if (isRows(hotel) && isRows(pack))
            return Array.from({ length: Math.max(hotel.length, pack.length) }, (_, i) => walk(hotel[i], pack[i], `${field} ${i + 1}`.trim())).flat();

        return [ { field, hotel: shown(hotel), pack: shown(pack) } ];
    };

    return walk(parsed(hotelValue), parsed(packValue), '');
};
