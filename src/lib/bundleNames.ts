/**
 * How the client's template bundles name their bitmaps (turbo-cloud `ClientTemplates`): one bundle
 * per library, each bitmap in it `<library>-<asset>.png`, and a window's `asset_uri` naming one by
 * that name (`habbo-toolbar-com-purse_icon`). Kept free of imports, so a test runs it under Node.
 */

/**
 * The window manager's library: it holds the theme sheet the skins' sprites are cut from, and every
 * other library's windows draw its bitmaps too.
 */
export const WINDOW_MANAGER = 'habbo-window-manager-com';

/** A game window's template id, `<library>/<asset>`: its library first. */
const TEMPLATE_ID = /^([^/]+)\/[^/]+$/;

/** Every library the templates are in (`habbo-toolbar-com/purse_xml` is in `habbo-toolbar-com`), and the window manager's. */
export const librariesOf = (templateIds: Iterable<string>): string[] => [ ...new Set([ WINDOW_MANAGER, ...[ ...templateIds ].flatMap(id => TEMPLATE_ID.exec(id)?.[1] ?? []) ]) ];

/**
 * The bundle a template's pictures are in: its library's, for a game window (`<library>/<asset>`);
 * the window manager's, which every window draws from, for a window a theme defines as data
 * (`<plugin>/windows/<name>`) or a frame Nitro draws itself.
 */
export const bundleOfTemplate = (template: string) => TEMPLATE_ID.exec(template)?.[1] ?? WINDOW_MANAGER;

/**
 * The library whose bundle holds the bitmap a window names: the longest of `libraries` it starts
 * with, then `-`. Null for anything else: a file of a theme (`styles/icon.png`), an address, a
 * client variable (`${image.library.url}...`) - none of which a bundle's name can be, as it holds
 * only letters, digits, `_` and `-`.
 */
export const bundleOfPicture = (name: string, libraries: readonly string[]): string | null => {
    if (!/^[A-Za-z0-9_-]+$/.test(name)) return null;

    return libraries.filter(library => name.startsWith(`${library}-`)).sort((a, b) => b.length - a.length)[0] ?? null;
};
