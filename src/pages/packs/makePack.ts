import type { PackRow, PackSectionInfo, PackSelection } from '#/api/packs';

/** What staff took of each section for a new pack: the rows under these keys, or every row (null). One not taken from is absent, or has no keys. */
export type Chosen = Record<string, string[] | null>;

/** The sections most packs are made of, offered first and in this order; the rest follow as they install. */
const FIRST = [ 'furniture', 'clothing', 'catalog-pages', 'chat-styles', 'rooms' ];

/** The sections the staff member may pack, the ones most packs are made of first. */
export const offeredOf = (sections: PackSectionInfo[]) => {
    const offered = sections.filter(x => x.canExport);

    return [
        ...FIRST.flatMap(name => offered.filter(x => x.name === name)),
        ...offered.filter(x => !FIRST.includes(x.name)),
    ];
};

/** What is asked of the server: the sections something is taken of. */
export const selectionsOf = (chosen: Chosen): PackSelection[] => Object.entries(chosen)
    .filter(([ , keys ]) => keys === null || keys.length > 0)
    .map(([ section, keys ]) => ({ section, keys }));

/** The keys with `rows` ticked or not, each once. */
export const ticked = (keys: string[], rows: string[], on: boolean) => {
    const changed = new Set(rows);

    return on ? [ ...new Set([ ...keys, ...rows ]) ] : keys.filter(key => !changed.has(key));
};

export interface TreeRow {
    row: PackRow;
    depth: number;
    /** The keys of the rows under it, however deep. */
    under: string[];
}

/**
 * The rows with each under its parent, as the catalog has its pages. A row whose parent is not
 * among them starts a tree of its own, and so do rows that name each other in a circle.
 */
export const treeOf = (rows: PackRow[]): TreeRow[] => {
    const known = new Set(rows.map(x => x.key));
    const children = new Map<string, PackRow[]>();
    const tops: PackRow[] = [];

    for (const row of rows) {
        if (row.parent === null || row.parent === row.key || !known.has(row.parent))
            tops.push(row);
        else
            children.set(row.parent, [ ...(children.get(row.parent) ?? []), row ]);
    }

    const tree: TreeRow[] = [];
    const placed = new Set<string>();

    const place = (row: PackRow, depth: number): string[] => {
        if (placed.has(row.key))
            return [];

        placed.add(row.key);

        const at: TreeRow = { row, depth, under: [] };

        tree.push(at);
        at.under = (children.get(row.key) ?? []).flatMap(child => place(child, depth + 1));

        return [ row.key, ...at.under ];
    };

    for (const row of [ ...tops, ...rows ])
        place(row, 0);

    return tree;
};

/** The rows whose name or key has all the words typed. */
export const matching = <T extends { key: string; name: string | null }>(rows: T[], text: string) => {
    const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);

    return words.length === 0 ? rows : rows.filter(row => words.every(word => `${row.name ?? ''} ${row.key}`.toLowerCase().includes(word)));
};

/** A key for a pack of that name (`Our Rooms` is `our-rooms`), of the letters a key may have; empty when the name has none. */
export const keyFor = (name: string) => name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
