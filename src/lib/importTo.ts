/** The badges' and the catalog pictures' folders, whose pictures the client asks for as `.gif`. */
export const BADGES = 'c_images/album1584/';
export const CATALOGUE = 'c_images/catalogue/';

const PICTURE = /\.(png|gif|jpe?g|webp)$/i;
const SOUND = /\.mp3$/i;
const LIBRARY = /\.(swf|hab|nitro)$/i;
const ICON = /^icon_\d+\.png$/i;

/** A name as a file of the hotel's may have it: letters, digits, `_`, `-` and `.`. */
const clean = (name: string) => name.replace(/[^\w.-]+/g, '_');

/** Where a picture is kept in a folder: by its file's name, with the ending the client asks for. */
export const pathIn = (folder: string, fileName: string) => {
    const name = clean(fileName);
    const asGif = folder === BADGES || (folder === CATALOGUE && !ICON.test(name));

    return folder + (asGif ? name.replace(PICTURE, '') + '.gif' : name);
};

/**
 * The Import page, for the buttons that lead there from where a file is missing or to be replaced.
 * `to` is what the next file is kept as: a bundle's name (`throne`) or the path of a picture or a
 * sound (`c_images/album1584/ABC.gif`) for one file, or a folder (`c_images/web_promo/`) for every
 * picture.
 */
export const importTo = (to?: string | null) => (to ? `/import?to=${encodeURIComponent(to)}` : '/import');

export const isFolder = (to: string) => to.endsWith('/');

/** What `to` is for: only a file of that kind is kept as it. */
export const kindFor = (to: string) => (SOUND.test(to) ? 'sound' : to.includes('/') ? 'picture' : 'bundle');

const FILES = { sound: SOUND, picture: PICTURE, bundle: LIBRARY };

/**
 * What the dropped files are read as: each by its own name (null), but for those `to` is for. A name
 * is for one file, the first that can have it, and is used up by it (`left` is null); a folder stays.
 */
export const namesFor = (to: string | null, fileNames: string[]): { names: (string | null)[]; left: string | null } => {
    if (!to)
        return { names: fileNames.map(() => null), left: null };

    const fits = (name: string) => FILES[kindFor(to)].test(name);

    if (isFolder(to))
        return { names: fileNames.map(name => (fits(name) ? pathIn(to, name) : null)), left: to };

    const first = fileNames.findIndex(fits);

    return { names: fileNames.map((_, i) => (i === first ? to : null)), left: first < 0 ? to : null };
};
