/**
 * What taking in a library of Habbo's window templates would change, in a line. Kept free of
 * imports, so a test runs it under Node.
 */

type Change = 'added' | 'removed' | 'changed';

interface Compared {
    windows: readonly { change: Change }[];
    entries: readonly { change: Change }[];
    /** Every file that differs; `entries` may hold only the first of them. */
    entriesChanged: number;
}

/** `2 windows changed`, `1 file added`, for each way they changed. */
const counts = (parts: readonly { change: Change }[], noun: string) => ([ 'added', 'changed', 'removed' ] as const)
    .map(change => ({ change, count: parts.filter(x => x.change === change).length }))
    .filter(({ count }) => count > 0)
    .map(({ change, count }) => `${count.toLocaleString()} ${noun}${count === 1 ? '' : 's'} ${change}`);

/** `1 window changed, 2 files added`; null when nothing differs. */
export const changesLine = ({ windows, entries, entriesChanged }: Compared): string | null => {
    const files = entries.length < entriesChanged ? [ `${entriesChanged.toLocaleString()} files differ` ] : counts(entries, 'file');

    return [ ...counts(windows, 'window'), ...files ].join(', ') || null;
};
