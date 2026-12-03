/**
 * Where the hotel stands with the newest version Habbo serves of a gamedata file, as Sync &
 * publish's Sources lists it. Kept free of imports, so a test runs it under Node.
 */

/**
 * - `unchecked`: Habbo hasn't been asked for the file yet.
 * - `taken`: the hotel took that version in.
 * - `new`: the hotel hasn't, and it holds something to take in (or what it holds is still being
 *   worked out).
 * - `nothing-new`: the hotel hasn't, but nothing in it waits: Habbo changed only what the hotel
 *   keeps as its own (the variables the hotel owns or changed itself) or already has. Each check
 *   that finds the file changed keeps a new version, and a version with nothing to take is never
 *   taken in, so it is no news.
 */
export type HashState = 'unchecked' | 'taken' | 'new' | 'nothing-new';

/** The state of `version`, the newest kept, given what waits to be taken in from it (null while that is worked out). */
export const hashState = (version: { importedAt: string | null } | null | undefined, waiting: number | null): HashState => {
    if (!version)
        return 'unchecked';

    if (version.importedAt)
        return 'taken';

    return waiting === 0 ? 'nothing-new' : 'new';
};
