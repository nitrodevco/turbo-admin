import type { FurnitureTag } from '#/api/gamedata';

/** The filter that lists the furniture bundles no definition is drawn from, instead of definitions. */
export const UNUSED = 'unused-bundles';

/** What the library's furniture is narrowed by: a tag, the unused bundles, or nothing. */
export type FurnitureFilter = FurnitureTag | '' | typeof UNUSED;

/** The filters as the list's drop-down has them: what needs a hand first. */
export const FILTER_GROUPS: { label: string; tags: FurnitureTag[] }[] = [
    { label: 'To set up', tags: [ 'logic-mismatch', 'vending-config-missing', 'custom-params-missing' ] },
    { label: 'Beside Habbo\'s', tags: [ 'habbo-update', 'edited', 'hotel-own' ] },
    { label: 'Catalog', tags: [ 'not-sold' ] },
    { label: 'Bundles', tags: [ 'no-bundle', 'bundle-failed', 'bundle-outdated' ] },
];

const TAGS = FILTER_GROUPS.flatMap(x => x.tags);

/**
 * What a link opens the list with: words (`?q=`), and a tag (`?tag=no-bundle`) or what the bundles'
 * own list was opened with before it was merged in (`?status=unused`, `?status=failed`).
 */
export const startSearch = (params: URLSearchParams): { text: string; filter: FurnitureFilter } => {
    const tag = TAGS.find(x => x === params.get('tag'));
    const status = params.get('status');

    return {
        text: params.get('q') ?? '',
        filter: tag ?? (status === 'unused' ? UNUSED : status === 'failed' ? 'bundle-failed' : ''),
    };
};
