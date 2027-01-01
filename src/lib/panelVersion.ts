/** What `NewVersionBanner` asks, for a page that knows an update just went live. */
export const PANEL_VERSION_KEY = [ 'panel-version' ] as const;

/**
 * The script a page of the panel starts with, out of its HTML: its name changes with every build. None for what is
 * no page of the panel, such as a web server's own error.
 */
export const entryOf = (html: string) => /<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/.exec(html)?.[1] ?? null;
