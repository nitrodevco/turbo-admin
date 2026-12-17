/**
 * What waits from one of Habbo's sources, over everything the hotel takes from it, as Sync &
 * publish's Sources badges it. Kept free of imports, so a test runs it under Node.
 */

/** What waits of one thing: null while it is worked out or, with a note saying why, when it can't be. */
export interface WaitingCount {
    count: number | null;
    note?: string;
}

/**
 * - `waiting`: something waits, `total` of it as far as is known.
 * - `unread`: nothing known waits, but one of the counts can't be had.
 * - `reading`: nothing known waits, and a count is still being worked out.
 * - `none`: every count is in and nothing waits. Only this is up to date.
 */
export type WaitingState = 'waiting' | 'unread' | 'reading' | 'none';

export const sumWaiting = (counts: readonly WaitingCount[]): { state: WaitingState; total: number } => {
    const total = counts.reduce((sum, x) => sum + (x.count ?? 0), 0);
    const missing = counts.filter(x => x.count === null);

    if (total > 0)
        return { state: 'waiting', total };

    return { state: missing.some(x => x.note) ? 'unread' : missing.length > 0 ? 'reading' : 'none', total };
};
