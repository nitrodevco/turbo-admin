export interface CaptureTrack {
    id?: unknown;
    tasks?: unknown[];
    prizes?: unknown[];
}

/**
 * The `RewardTracks` message in a file: the decoded message itself (`{ tracks: [...] }`), or a lab
 * file that holds it as `rewardTracks`.
 */
export const trackCaptureIn = (json: unknown): { tracks: CaptureTrack[] } | null => {
    const has = (x: unknown): x is { tracks: CaptureTrack[] } => !!x && typeof x === 'object' && Array.isArray((x as { tracks?: unknown }).tracks);

    if (has(json)) return json;

    const inner = json && typeof json === 'object' ? (json as { rewardTracks?: unknown }).rewardTracks : null;

    return has(inner) ? inner : null;
};

/** Whether a file is a capture of Habbo's catalogue, its Builders Club or both: their indexes, and the pages opened. */
const isCatalogCapture = (json: unknown): json is object =>
    !!json && typeof json === 'object' && ('normalIndex' in json || 'bcIndex' in json);

/** What a room's file says it is (`RoomCopy` on the server). */
const ROOM_FORMAT = 'turbo-room-copy';

const isRoom = (json: unknown): json is object =>
    !!json && typeof json === 'object' && (json as { format?: unknown }).format === ROOM_FORMAT;

/** A content pack's own file, at the top of its zip or in the one folder it was zipped from. */
const PACK_FILE = /^([^/]+\/)?pack\.json$/;

/** What a dropped file is that has a preview of its own: a content pack, a room, or a capture of what Habbo's client was sent. */
export type Recognised
    = | { type: 'pack' }
        | { type: 'room'; copy: object }
        | { type: 'catalog'; capture: object }
        | { type: 'tracks'; capture: { tracks: CaptureTrack[] } };

/**
 * A file by what is in it: the names of its files when it is a zip, its content when it is JSON.
 * Null for every other file, which the server reads (`readImport`).
 */
export const recognise = (names: string[] | null, json: unknown): Recognised | null => {
    if (names?.some(name => PACK_FILE.test(name)))
        return { type: 'pack' };

    if (isRoom(json))
        return { type: 'room', copy: json };

    if (isCatalogCapture(json))
        return { type: 'catalog', capture: json };

    const tracks = trackCaptureIn(json);

    return tracks && { type: 'tracks', capture: tracks };
};
