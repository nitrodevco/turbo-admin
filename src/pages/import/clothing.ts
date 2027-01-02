import type { ClothingBundle, ClothingPieceRequest } from '#/api/import';

/** Who may wear a piece. */
export type Access = 'everyone' | 'club' | 'owned';

/** The club level any member has. */
const CLUB = 1;

/** A layer of a piece: which of the bundle's it is, counted from the first, and the colour it takes (0 for its own). */
export interface LayerForm {
    at: number;
    color: number;
}

/** A piece of clothing as its form holds it. */
export interface PieceForm {
    kind: string;
    /** Left to each bundle's own name for men's and women's files of one piece. */
    gender: string;
    access: Access;
    hides: string[];
    /** The layers it draws, the first behind the rest. */
    layers: LayerForm[];
}

/** The furni that gives its owner the pieces: one the hotel has, or one made in the same import. */
export type Giver = { from: 'hotel'; id: number; name: string } | { from: 'import'; item: number };

/** What is made of a clothing bundle, or of the men's and women's bundles of one piece. */
export interface ClothingForm {
    /** Off, the bundle is only kept. */
    make: boolean;
    pieces: PieceForm[];
    giver: Giver | null;
}

/** A bundle's name without whom it is for, and that: null for one for anyone. `jacket_M_neon` is `jacket_*_neon`, men's. */
const halfOf = (name: string) => {
    const match = /^(.+_)([MF])(_.+)$/i.exec(name);

    return match && { of: `${match[1]}*${match[3]}`.toLowerCase(), gender: match[2]!.toUpperCase() as 'M' | 'F' };
};

/** The bundles one form is filled in for: the men's and the women's file of a piece together, every other by itself. */
export const pairUp = <T>(items: T[], nameOf: (item: T) => string): T[][] => {
    const groups: T[][] = [];
    const halves = new Map<string, { gender: string; group: T[] }>();

    for (const item of items) {
        const half = halfOf(nameOf(item));
        const other = half && halves.get(half.of);

        if (half && other && other.group.length === 1 && other.gender !== half.gender) {
            // The men's first, whichever was dropped first.
            if (half.gender === 'M')
                other.group.unshift(item);
            else
                other.group.push(item);

            continue;
        }

        const group = [ item ];

        groups.push(group);

        if (half)
            halves.set(half.of, { gender: half.gender, group });
    }

    return groups;
};

/** A bundle's layers by number, the first behind the rest. */
export const layersOf = (bundle: ClothingBundle) => [ ...new Set(bundle.parts.map(x => x.number)) ];

/** A piece with every layer of the bundles, each coloured as guessed. */
const wholePiece = (bundles: ClothingBundle[]): PieceForm => {
    const fullest = bundles.reduce((most, x) => (layersOf(x).length > layersOf(most).length ? x : most));

    return {
        kind: bundles.find(x => x.kind)?.kind ?? '',
        gender: bundles.length === 1 ? bundles[0]!.gender : '',
        access: 'everyone',
        hides: [],
        layers: layersOf(fullest).map((number, at) => ({ at, color: fullest.parts.find(x => x.number === number)!.color })),
    };
};

/** The form as the bundles fill it in. */
export const clothingFormOf = (bundles: ClothingBundle[]): ClothingForm => ({ make: true, pieces: [ wholePiece(bundles) ], giver: null });

/** The form with one more piece, as the first is, for staff to give the layers of each. */
export const withPiece = (form: ClothingForm): ClothingForm => ({ ...form, pieces: [ ...form.pieces, { ...form.pieces[0]!, layers: [ ...form.pieces[0]!.layers ] } ] });

/** What keeps the pieces from being made; null when nothing does. */
export const clothingProblem = (form: ClothingForm) =>
    form.pieces.some(x => !x.kind)
        ? 'Say what kind of clothing it is.'
        : form.pieces.some(x => x.layers.length === 0)
            ? 'A piece needs at least one layer.'
            : null;

/** Whether a piece only its owner may wear has no furni that gives it. */
export const isOutOfReach = (form: ClothingForm) => !form.giver && form.pieces.some(x => x.access === 'owned');

/** The pieces as the server makes them: each of the form's, of each of the bundles. */
export const piecesOf = (form: ClothingForm, bundles: ClothingBundle[]): ClothingPieceRequest[] =>
    form.pieces.flatMap(piece => bundles.map((bundle) => {
        const numbers = layersOf(bundle);

        return {
            bundle: bundle.name,
            parts: piece.layers.flatMap(layer => bundle.parts
                .filter(x => x.number === numbers[layer.at])
                .map(x => ({ type: x.type, number: x.number, color: layer.color }))),
            pieceId: null,
            kind: piece.kind,
            gender: piece.gender || bundle.gender,
            club: piece.access === 'club' ? CLUB : 0,
            owned: piece.access === 'owned',
            hides: piece.hides,
        };
    })).filter(piece => piece.parts.length > 0);

/** The parts a newer file of a bundle has and the hotel's has not, as they are added to one of its pieces. */
export const addedTo = (pieceId: number, bundle: ClothingBundle): ClothingPieceRequest => ({
    bundle: bundle.name,
    parts: bundle.parts.filter(x => x.isNew).map(({ type, number, color }) => ({ type, number, color })),
    pieceId,
    kind: '',
    gender: '',
    club: 0,
    owned: false,
    hides: [],
});
