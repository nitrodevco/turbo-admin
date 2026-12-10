import { FolderUp, RotateCcw, Search, Upload } from 'lucide-react';
import { type DragEvent, useMemo, useState } from 'react';

import { useClientAssets } from '#/api/assets';
import { type SkinSprite, type ThemeSheet, useSkinMap, useThemeSheet } from '#/api/windows';
import { Button, EmptyState, ErrorNotice, IconButton, Loading, Segmented } from '#/components/ui';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { plural } from '#/lib/plural';

import { IMAGE_TYPES, type Replacing, useReplacing, useSpriteReplace } from './replacing';
import { CHECKER, partGroup, spriteEntries } from './skinParts';
import { SpritePicture } from './SkinPicture';
import { SkinSetUpload } from './SkinSetUpload';

type Filter = 'all' | 'replaced';

const FILTERS = [ { value: 'all', label: 'All' }, { value: 'replaced', label: 'Replaced' } ];

/** The grid's column, at its narrowest: a sprite wider than its card spans more of them. */
const COLUMN = 104;

/** Where a sprite goes in the grid: its columns, and its picture's height - as big as it is, a very big one cut at three rows' height. */
const placeOf = (width: number, height: number) => ({ span: Math.min(4, Math.max(1, Math.ceil((width + 16) / COLUMN))), height: Math.max(72, Math.min(height + 12, 220)) });

/** A sprite's name without the theme's prefix every one has. */
const shortName = (sprite: string) => sprite.replace(/^theme-(?:habbo-)?/, '');

interface Picture {
    sprite: SkinSprite;
    skins: string[];
    width: number;
    height: number;
    group: string;
}

/**
 * One sprite: its picture (its replacement once the theme has one), its name and size, and - for staff
 * who may - a file dropped on it, or picked from its card, to replace it, and its own given back.
 */
const PictureCard = ({ picture, sheet, replacing, actions }: { picture: Picture; sheet: ThemeSheet | undefined; replacing: Replacing | undefined; actions: ReturnType<typeof useSpriteReplace> }) => {
    const [ over, setOver ] = useState(false);
    const { sprite } = picture;
    const replacement = replacing?.replaced[sprite.overlay];
    const busy = actions.busy === sprite.overlay;
    const canManage = !!replacing?.canManage;
    const place = placeOf(picture.width, picture.height);
    const onDrop = (event: DragEvent) => {
        event.preventDefault();
        setOver(false);

        const file = [ ...event.dataTransfer.files ].find(each => IMAGE_TYPES.split(',').includes(each.type));

        if (file) void actions.replace(sprite, file);
    };

    const card = (
        <span
            className={cx('group group/picture flex h-full flex-col gap-1 rounded-lg border bg-surface p-1.5 text-left transition hover:-translate-y-0.5 hover:shadow-pop', over ? 'border-accent ring-2 ring-accent/30' : 'border-line hover:border-accent/50', busy && 'opacity-60')}
            title={`${sprite.sprite}${canManage ? ' - drop an image on it, or click, to replace it' : ''}\nDrawn by ${picture.skins.join(', ')}`}
        >
            <span className={cx('relative grid place-items-center overflow-hidden rounded-md p-1.5', CHECKER)} style={{ height: place.height }}>
                <span className="picture-zoom grid place-items-center">
                    <SpritePicture sprite={sprite} sheet={sheet} replacement={replacement} fit={{ width: (place.span * COLUMN) - 24, height: place.height - 12 }} />
                </span>
                {replacement && <span title="Replaced by the theme" className="absolute top-1 right-1 size-2 rounded-full bg-amber-500" />}
            </span>
            <span className="line-clamp-2 font-mono text-[10.5px] leading-tight break-all">{shortName(sprite.sprite)}</span>
            <span className="flex items-center gap-1 text-[10.5px] text-muted tabular-nums">
                {`${picture.width}×${picture.height}`}
                {canManage && (
                    <span className="ml-auto flex items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <Upload aria-hidden className="size-3.5" />
                        {replacement && (
                            <IconButton
                                small
                                label={`Habbo's own ${sprite.sprite} again`}
                                icon={<RotateCcw />}
                                onClick={(event) => {
                                    event.preventDefault();
                                    event.stopPropagation();
                                    void actions.giveBack(sprite);
                                }}
                            />
                        )}
                    </span>
                )}
            </span>
        </span>
    );

    return (
        <li style={{ gridColumn: `span ${place.span}` }} data-sprite={sprite.sprite}>
            {canManage
                ? (
                        <label
                            className="block h-full cursor-pointer"
                            onDragOver={(event) => {
                                if (!event.dataTransfer.types.includes('Files')) return;

                                event.preventDefault();
                                setOver(true);
                            }}
                            onDragLeave={() => setOver(false)}
                            onDrop={onDrop}
                        >
                            {/* First in the label: the control a click on the card opens (the give-back button after it is its own). */}
                            <input
                                type="file"
                                accept={IMAGE_TYPES}
                                className="sr-only"
                                disabled={busy}
                                aria-label={`Replace ${sprite.sprite}`}
                                onChange={(event) => {
                                    const file = event.target.files?.[0];

                                    event.target.value = '';

                                    if (file) void actions.replace(sprite, file);
                                }}
                            />
                            {card}
                        </label>
                    )
                : card}
        </li>
    );
};

/**
 * The theme's pictures, as nitro-studio's UI theme lists them: every sprite of the theme sheet the
 * skins draw, by the part it is drawn for, found by its name, the replaced ones alone at a click. A
 * file dropped on one (or picked from it) replaces it in the theme worked on, for every window
 * drawing it; a whole set of them at once with Upload a set.
 */
export const AllPictures = () => {
    const { data: skins, error } = useSkinMap();
    const { data: sheet, error: sheetError } = useThemeSheet();
    const { replacing, error: overlaysError } = useReplacing();
    const actions = useSpriteReplace(replacing);
    const assets = useClientAssets();
    const [ text, setText ] = useState('');
    const words = useDebounced(text).trim().toLowerCase();
    const [ filter, setFilter ] = useState<Filter>('all');
    const [ group, setGroup ] = useState<string | null>(null);
    const [ uploadingSet, setUploadingSet ] = useState(false);
    const pictures = useMemo<Picture[]>(() => [ ...spriteEntries(skins) ].map(([ name, { sprite, skins: drawnBy } ]) => {
        const frame = sheet?.frames[name];
        const size = skins?.sprites[name];

        return { sprite, skins: drawnBy, width: size?.width ?? frame?.w ?? 0, height: size?.height ?? frame?.h ?? 0, group: partGroup(skins?.skins[drawnBy[0]!]?.component ?? '').name };
    }).sort((a, b) => a.sprite.sprite.localeCompare(b.sprite.sprite)), [ skins, sheet ]);
    const replaced = replacing?.replaced ?? {};
    const matching = pictures.filter(picture => (filter === 'all' || !!replaced[picture.sprite.overlay]) && (!words || picture.sprite.sprite.includes(words)));
    const groups = [ ...Map.groupBy(matching, picture => picture.group) ].sort(([ a ], [ b ]) => a.localeCompare(b));
    const sections = group ? groups.filter(([ key ]) => key === group) : groups;
    const shown = sections.reduce((sum, [ , list ]) => sum + list.length, 0);

    return (
        <div className="flex flex-col gap-3">
            {error && <ErrorNotice error={error} />}
            {overlaysError && <ErrorNotice error={overlaysError} />}
            {sheetError && <ErrorNotice error={sheetError} />}
            {assets && !assets.templates && <p className="text-xs text-muted">The pictures aren&apos;t drawn: the hotel&apos;s external variables name no asset.bundles.templates, where the client loads its theme sheet.</p>}
            <div className="flex flex-wrap items-center gap-2">
                <label className="relative block w-full sm:w-64">
                    <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
                    <input
                        type="search"
                        value={text}
                        onChange={event => setText(event.target.value)}
                        aria-label="Find pictures"
                        placeholder="Find a picture"
                        className="h-8 w-full rounded-lg border border-line bg-surface pr-2 pl-8 text-[12.5px] outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/25 [&::-webkit-search-cancel-button]:hidden"
                    />
                </label>
                <Segmented label="Show" value={filter} onChange={value => setFilter(value as Filter)} options={FILTERS} />
                <span className="text-xs text-muted tabular-nums">{`${shown} of ${pictures.length}`}</span>
                {replacing?.canManage && skins && (
                    <Button variant="secondary" icon={<FolderUp />} className="ml-auto" aria-expanded={uploadingSet} onClick={() => setUploadingSet(!uploadingSet)}>
                        {uploadingSet ? 'Close the set' : 'Upload a set'}
                    </Button>
                )}
            </div>
            {uploadingSet && skins && replacing && <SkinSetUpload skins={skins} target={replacing.target} canManage={replacing.canManage} />}
            {/* The parts the pictures are drawn for, to look at one at a time. */}
            <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                {[ [ null, matching.length ] as const, ...groups.map(([ key, list ]) => [ key, list.length ] as const) ].map(([ key, count ]) => (
                    <button
                        key={key ?? 'all'}
                        type="button"
                        aria-pressed={group === key}
                        onClick={() => setGroup(key)}
                        className={cx('flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors', group === key ? 'border-accent bg-accent-solid text-on-accent' : 'border-line bg-surface hover:border-accent/50')}
                    >
                        {key ?? 'Every part'}
                        <span className={cx('tabular-nums', group === key ? 'text-on-accent/80' : 'text-muted')}>{count}</span>
                    </button>
                ))}
            </div>
            {!skins && !error && <Loading />}
            {skins && shown === 0 && <EmptyState>{filter === 'replaced' ? 'The theme worked on replaces none of these yet.' : 'No picture has that name.'}</EmptyState>}
            {sections.map(([ key, list ]) => (
                <section key={key} aria-label={key}>
                    <h3 className="sticky top-0 z-[1] -mx-1 mb-2 bg-canvas/90 px-1 py-1 text-[11px] font-semibold tracking-wide text-muted uppercase backdrop-blur">{`${key} · ${plural(list.length, 'picture')}`}</h3>
                    <ul className="grid grid-flow-dense grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
                        {list.map(picture => <PictureCard key={picture.sprite.sprite} picture={picture} sheet={sheet} replacing={replacing} actions={actions} />)}
                    </ul>
                </section>
            ))}
        </div>
    );
};
