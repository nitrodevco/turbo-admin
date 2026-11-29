import type { StudioDraft } from './studio';

/**
 * A theme's unsaved studio changes kept in this browser, as nitro-studio keeps a template's: made
 * as they change, let go of once they are saved, discarded or undone, and offered back when the
 * studio opens on the theme again - after a reload, a link followed away, or another theme worked
 * on. `base` is each patched window's saved ops (as JSON) when they were kept: what tells whether
 * the theme was saved since, by someone else or in another tab.
 */
export interface KeptDraft {
    draft: StudioDraft;
    /** When they were last kept (ms since the epoch). */
    at: number;
    base: Record<string, string>;
}

const PREFIX = 'turbo-admin-studio-draft:';

/** The changes kept for a theme, or none (none kept, or what is there is not a draft). */
export const readDraft = (theme: string): KeptDraft | null => {
    try {
        const kept = JSON.parse(localStorage.getItem(PREFIX + theme) ?? 'null') as KeptDraft | null;

        return kept && (typeof kept.at === 'number') && kept.draft && kept.draft.patches ? kept : null;
    } catch {
        // Not JSON (written by something else) or storage blocked: nothing to offer.
        return null;
    }
};

export const writeDraft = (theme: string, kept: KeptDraft) => {
    try {
        localStorage.setItem(PREFIX + theme, JSON.stringify(kept));
    } catch {
        // Storage blocked or full: the changes stay on the page, and are lost only if it is left unsaved.
    }
};

export const clearDraft = (theme: string) => {
    try {
        localStorage.removeItem(PREFIX + theme);
    } catch {
        // Storage blocked: nothing was kept.
    }
};
