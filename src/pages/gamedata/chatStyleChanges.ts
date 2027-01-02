const PART_NAMES: Record<string, string> = { assetId: 'asset id', staffOverrideable: 'staff flag', allowHTML: 'HTML flag', notification: 'notification flag', regPoints: 'reg points' };

/** What of a style's look differs, in words: its fields by name, its bitmaps by the client's file names. */
export const changesOf = (changes: string[]) => changes.map(x => PART_NAMES[x] ?? x).join(', ');
