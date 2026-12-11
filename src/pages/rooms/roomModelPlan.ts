/** The characters a tile's height is written as, lowest first; `x` is no tile. */
const HEIGHTS = '0123456789abcdefghijklmnopqrstuvwxyz';

export interface PlanTile {
    /** Null where the model has no tile. */
    height: number | null;
    /** A character the format has no height for. */
    unknown: boolean;
}

export interface Plan {
    width: number;
    height: number;
    rows: PlanTile[][];
    /** How many tiles can be stood on. */
    tiles: number;
    /** How many characters are no height the format knows. */
    unknown: number;
    highest: number;
}

/**
 * A heightmap as the server reads it: lower case, nothing trailing a row, no empty rows after the
 * last, and every row as wide as the widest, the rest of a short one being no tile.
 */
export const readPlan = (model: string): Plan => {
    const lines = model.replace(/\r\n?/g, '\n').toLowerCase().split('\n').map(line => line.trimEnd());

    while (lines.length > 0 && lines[lines.length - 1] === '')
        lines.pop();

    const width = Math.max(0, ...lines.map(line => line.length));
    let tiles = 0;
    let unknown = 0;
    let highest = 0;

    const rows = lines.map(line => Array.from({ length: width }, (_, x): PlanTile => {
        const tile = line[x] ?? 'x';

        if (tile === 'x')
            return { height: null, unknown: false };

        const height = HEIGHTS.indexOf(tile);

        if (height < 0) {
            unknown++;

            return { height: null, unknown: true };
        }

        tiles++;
        highest = Math.max(highest, height);

        return { height, unknown: false };
    }));

    return { width, height: lines.length, rows, tiles, unknown, highest };
};

/** Whether the door stands on a tile of the plan. */
export const doorIsOnATile = (plan: Plan, x: number, y: number) => plan.rows[y]?.[x]?.height != null;
