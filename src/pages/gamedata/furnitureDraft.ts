import type { FurnitureDraft } from '#/api/gamedata';

import { directionsOf } from './fields';

export type Kind = 'floor' | 'wall';
export type Values = Record<string, string | boolean>;

/** What the bundle's asset data said, as the server read it (FurnitureAssetInfo). */
export interface BundleFile {
    logic: string | null;
    visualization: string | null;
    states: number;
    directions: number[];
    sizes: number[];
    layerCount: number | null;
}

export const FLAGS: { key: string; label: string }[] = [
    { key: 'canstandon', label: 'Avatars may walk onto it' },
    { key: 'cansiton', label: 'Avatars sit on it' },
    { key: 'canlayon', label: 'Avatars lie on it' },
    { key: 'canputstuffon', label: 'Furniture stacks on it' },
];

const INTS = new Set([ 'xdim', 'ydim', 'states' ]);

/** The draft's fields as the form holds them: text for numbers and words, the flags as switches. */
const valuesOf = (draft: FurnitureDraft): Values => {
    const values: Values = { canstandon: false, cansiton: false, canlayon: false, canputstuffon: false };

    for (const [ key, value ] of Object.entries(JSON.parse(draft.fields) as Record<string, unknown>))
        values[key] = typeof value === 'boolean' ? value : Array.isArray(value) ? value.join(', ') : String(value ?? '');

    return values;
};

/** The form's values as the server takes them: a wall item has no size, height or flags of the floor's. */
const fieldsOf = (values: Values, kind: Kind) => {
    const fields: Record<string, unknown> = {};

    for (const [ key, value ] of Object.entries(values)) {
        if (kind === 'wall' && (key === 'xdim' || key === 'ydim' || key === 'height' || key === 'directions' || FLAGS.some(x => x.key === key)))
            continue;

        fields[key] = typeof value === 'boolean'
            ? value
            : INTS.has(key)
                ? Number.parseInt(value, 10)
                : key === 'height'
                    ? Number(value)
                    : key === 'directions'
                        ? directionsOf(value)
                        : value;
    }

    return fields;
};

/** A definition to make of a bundle, as its form holds it. */
export interface FurnitureForm {
    kind: Kind;
    values: Values;
    /** The colours to make a classname*N of. */
    colors: number[];
}

/** The form as the bundle's own data fills it in. */
export const furnitureFormOf = (draft: FurnitureDraft): FurnitureForm => ({ kind: draft.productType === 1 ? 'wall' : 'floor', values: valuesOf(draft), colors: draft.colors });

/** The form as the server makes definitions of it. */
export const definitionsOf = ({ kind, values, colors }: FurnitureForm) => ({ type: kind, fields: fieldsOf(values, kind), colors: [ ...colors ].sort((x, y) => x - y) });
