import { Copy, ExternalLink, MousePointerClick, Search, X } from 'lucide-react';
import { type ReactNode, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router';

import { useClientAssets } from '#/api/assets';
import { type SkinEntry, type ThemeSheet, useSkinMap, useTemplateIndex, useThemeSheet } from '#/api/windows';
import { Badge, EmptyState, ErrorNotice, IconButton, Loading, Segmented } from '#/components/ui';
import { copyText } from '#/lib/clipboard';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { plural } from '#/lib/plural';
import { windowName } from '#/pages/appearance/studio/windows';

import { type Replacing, useReplacing, useSpriteReplace } from './replacing';
import { type Backdrop, backdropClass, BACKDROPS, groupParts, looksOf, partAbout, partGroup, partName } from './skinParts';
import { SkinPicture, SpritePicture } from './SkinPicture';
import { SpriteReplacement } from './SpriteReplacement';

/** From this width the style's drawer is beside the gallery; under it, a sheet over the page. */
const WIDE = '(min-width: 64rem)';

const subscribeWide = (listener: () => void) => {
    const query = window.matchMedia(WIDE);

    query.addEventListener('change', listener);

    return () => query.removeEventListener('change', listener);
};

/** The box a card's picture is drawn in. */
const CARD_PICTURE = { width: 156, height: 104 };

/** How many of a skin's sprites the theme replaced. */
const replacedIn = (skin: SkinEntry, replaced: Readonly<Record<string, string>>) => skin.sprites.filter(sprite => replaced[sprite.overlay]).length;

/** Whether a skin has the words: its id, a sprite's name, or a window drawing it. */
const skinMatches = (id: string, skin: SkinEntry, words: string) => !words || id.toLowerCase().includes(words) || skin.sprites.some(sprite => sprite.sprite.toLowerCase().includes(words)) || Object.keys(skin.windows).some(window => window.toLowerCase().includes(words));

/** A sprite's part as staff read it: `states.default.pieces.0` is "default, piece 1". */
const spritePart = (part: string) => part.replace(/^states\./, '').replace(/\.pieces\.(\d+)$/, (_, at: string) => `, piece ${Number(at) + 1}`).replace(/^icons\.(\d+)$/, (_, at: string) => `icon ${Number(at) + 1}`).replace(/\./g, ' ');

/** The parts to pick from, by group, as nitro-studio lists them: a list beside the gallery, each with its count and a dot for one the theme changed. */
const PartList = ({ groups, current, countOf, changedIn, onPick }: { groups: ReturnType<typeof groupParts>; current: string | null; countOf: (key: string) => number; changedIn: (key: string) => number; onPick: (key: string) => void }) => (
    <>
        <nav aria-label="Parts" className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-line bg-surface p-2 lg:block">
            {groups.map(({ group, keys }) => (
                <section key={group.id} className="mb-2 last:mb-0">
                    <h3 className="flex items-center gap-2 px-2 py-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase">
                        <span className={cx('grid size-5 place-items-center rounded-md text-white [&_svg]:size-3', group.tone)}><group.icon /></span>
                        {group.name}
                    </h3>
                    <ul>
                        {keys.map(key => (
                            <li key={key}>
                                <button
                                    type="button"
                                    aria-current={key === current ? 'true' : undefined}
                                    onClick={() => onPick(key)}
                                    className={cx('flex w-full items-center gap-2 rounded-lg py-1.5 pr-2 pl-9 text-left text-[13px] transition-colors', key === current ? 'bg-accent-soft font-medium text-accent' : 'hover:bg-subtle')}
                                >
                                    <span className="min-w-0 flex-1 truncate">{partName(key)}</span>
                                    {changedIn(key) > 0 && <span title="The theme replaced some of its art" className="size-1.5 shrink-0 rounded-full bg-amber-500" />}
                                    <span className={cx('text-[11px] tabular-nums', key === current ? 'text-accent/70' : 'text-muted')}>{countOf(key)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </nav>
        {/* On a narrow screen: the groups, then the picked group's parts, as rows that scroll sideways. */}
        <div className="-mx-4 flex flex-col gap-2 sm:-mx-6 lg:hidden">
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 sm:px-6">
                {groups.map(({ group, keys }) => (
                    <button
                        key={group.id}
                        type="button"
                        onClick={() => onPick(keys[0]!)}
                        className={cx('flex shrink-0 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-[13px] font-medium whitespace-nowrap transition-colors', keys.includes(current ?? '') ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface')}
                    >
                        <span className={cx('grid size-6 place-items-center rounded-full text-white [&_svg]:size-3.5', group.tone)}><group.icon /></span>
                        {group.name}
                    </button>
                ))}
            </div>
            {groups.find(entry => entry.keys.includes(current ?? ''))?.keys.length !== 1 && (
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 sm:px-6">
                    {(groups.find(entry => entry.keys.includes(current ?? '')) ?? groups[0])?.keys.map(key => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => onPick(key)}
                            className={cx('flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors', key === current ? 'border-accent bg-accent-solid text-on-accent' : 'border-line bg-surface')}
                        >
                            {partName(key)}
                            <span className={cx('tabular-nums', key === current ? 'text-on-accent/80' : 'text-muted')}>{countOf(key)}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    </>
);

/** A style of the part in the gallery: its picture as big as fits, crisp, its number, and what the theme did to it. */
const StyleCard = ({ id, skin, sheet, replaced, selected, onClick }: { id: string; skin: SkinEntry; sheet: ThemeSheet | undefined; replaced: Readonly<Record<string, string>>; selected: boolean; onClick: () => void }) => {
    const changed = replacedIn(skin, replaced);

    return (
        <button
            type="button"
            aria-pressed={selected}
            data-skin={id}
            onClick={onClick}
            className={cx('group flex flex-col overflow-hidden rounded-xl border bg-surface text-left transition hover:-translate-y-0.5 hover:shadow-pop', selected ? 'border-accent ring-2 ring-accent/30' : 'border-line')}
        >
            <span className={cx('relative grid h-32 place-items-center overflow-hidden p-2', backdropClass('checker'))}>
                <SkinPicture skin={skin} look={looksOf(skin)[0]!.id} sheet={sheet} replaced={replaced} fit={CARD_PICTURE} />
                {changed > 0 && <span className="absolute top-1.5 left-1.5"><Badge tone="amber">{`${changed} replaced`}</Badge></span>}
            </span>
            <span className="flex items-center gap-1.5 border-t border-line px-2.5 py-2">
                <span className="text-[13px] font-semibold tabular-nums">{`Style ${skin.style}`}</span>
                {skin.tintColor && <span title={`Tinted ${skin.tintColor}`} className="size-2.5 shrink-0 rounded-sm border border-swatch-edge" style={{ background: skin.tintColor }} />}
                <span className="ml-auto text-[11px] text-muted tabular-nums" title="Windows drawing it">{plural(Object.keys(skin.windows).length, 'window')}</span>
            </span>
        </button>
    );
};

/**
 * The picked style beside the gallery (a sheet over it on a narrow screen), as nitro-studio's style
 * drawer: it in each of its states on a backdrop to choose, each sprite it is drawn with (its size,
 * its nine-slice, the overlay key that replaces it, and the theme's replacement), and the windows
 * drawing it.
 */
const StyleDrawer = ({ id, skin, sheet, replacing, onClose }: { id: string; skin: SkinEntry; sheet: ThemeSheet | undefined; replacing: Replacing | undefined; onClose: () => void }) => {
    const [ backdrop, setBackdrop ] = useState<Backdrop>('room');
    const index = useTemplateIndex().data;
    const actions = useSpriteReplace(replacing);
    const replaced = replacing?.replaced ?? {};
    const windows = Object.entries(skin.windows).sort(([ a ], [ b ]) => a.localeCompare(b));
    const changed = replacedIn(skin, replaced);

    return (
        <aside aria-label={`Style ${skin.style}`} className="fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] animate-rise flex-col overflow-hidden rounded-t-2xl border-t border-line bg-surface shadow-overlay lg:sticky lg:top-4 lg:inset-auto lg:z-auto lg:h-auto lg:max-h-[calc(100dvh-2rem)] lg:rounded-xl lg:border lg:shadow-pop">
            <span className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line lg:hidden" />
            <div className="flex items-start gap-2 border-b border-line px-4 py-3">
                <div className="min-w-0 flex-1">
                    <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        {`${partName(skin.component)} · style ${skin.style}`}
                        {changed > 0 && <Badge tone="amber">{`${changed} replaced`}</Badge>}
                    </h2>
                    <p className="font-mono text-xs text-muted">{id}{skin.tintColor ? ` · tinted ${skin.tintColor}` : ''}</p>
                </div>
                <IconButton label="Close" icon={<X />} onClick={onClose} />
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain">
                <section className="border-b border-line p-3">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold tracking-wide text-muted uppercase">{looksOf(skin).length > 1 ? 'Every state' : 'As drawn'}</span>
                        <span className="ml-auto"><Segmented label="Backdrop" value={backdrop} onChange={value => setBackdrop(value as Backdrop)} options={BACKDROPS.map(({ value, label }) => ({ value, label }))} /></span>
                    </div>
                    <div className={cx('flex flex-wrap items-end justify-center gap-4 rounded-xl border border-line p-4', backdropClass(backdrop))}>
                        {looksOf(skin).map(look => (
                            <figure key={look.id} className="flex flex-col items-center gap-1.5">
                                <SkinPicture skin={skin} look={look.id} sheet={sheet} replaced={replaced} fit={{ width: 320, height: 200 }} />
                                <figcaption className={cx('rounded px-1.5 text-[10.5px] font-medium', backdrop === 'dark' || backdrop === 'room' ? 'bg-black/40 text-white' : 'bg-surface/80 text-muted')}>{look.label}</figcaption>
                            </figure>
                        ))}
                    </div>
                </section>
                <section aria-label="Its sprites" className="border-b border-line p-3">
                    <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-muted uppercase">{`${plural(skin.sprites.length, 'sprite')}`}</h3>
                    <ul className="flex flex-col divide-y divide-line">
                        {skin.sprites.map(sprite => (
                            <li key={sprite.part} className="flex items-start gap-3 py-2">
                                <span className={cx('grid size-14 shrink-0 place-items-center overflow-hidden rounded-md border border-line', backdropClass('checker'))}>
                                    <SpritePicture sprite={sprite} sheet={sheet} replacement={replaced[sprite.overlay]} fit={{ width: 52, height: 52 }} />
                                </span>
                                <div className="flex min-w-0 flex-1 flex-col gap-1">
                                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-ui">
                                        <span className="font-medium">{spritePart(sprite.part)}</span>
                                        {sprite.width !== undefined && <span className="text-xs text-muted tabular-nums">{`${sprite.width}×${sprite.height}`}</span>}
                                        {sprite.slice && <span className="text-xs text-muted" title="Kept at their size as it is stretched: left, top, right, bottom">{`nine-slice ${sprite.slice.left} ${sprite.slice.top} ${sprite.slice.right} ${sprite.slice.bottom}`}</span>}
                                        {replaced[sprite.overlay] && <Badge tone="amber">replaced</Badge>}
                                    </span>
                                    <span className="flex min-w-0 items-center gap-1">
                                        <span className="truncate font-mono text-2xs text-muted" title={sprite.sprite}>{sprite.sprite}</span>
                                        <IconButton
                                            small
                                            label="Copy the asset.overlays entry: replaces this sprite, at its size, in every window drawing it"
                                            icon={<Copy />}
                                            onClick={() => void copyText(`"${sprite.overlay}": ""`, `Copied ${sprite.overlay}: paste it into asset.overlays with the image's address.`)}
                                        />
                                    </span>
                                    {replacing && <SpriteReplacement sprite={sprite} replacing={replacing} actions={actions} />}
                                </div>
                            </li>
                        ))}
                    </ul>
                    {skin.sprites.length > 0 && <p className="mt-2 text-xs text-muted">A replaced sprite re-skins every window drawing this style, and every other style drawing the same sprite.</p>}
                </section>
                <section aria-label="Drawn by" className="p-3">
                    <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-muted uppercase">{`Drawn by ${plural(windows.length, 'window')}`}</h3>
                    {windows.length === 0 && <p className="text-xs text-muted">No window of the client draws it.</p>}
                    <ul className="flex flex-col">
                        {windows.map(([ window, keys ]) => (
                            <li key={window} className="group flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-subtle">
                                <Link to={`/appearance/windows/windows?${new URLSearchParams({ id: window })}`} className="min-w-0 flex-1 truncate text-ui hover:text-accent" title={window}>
                                    {index ? windowName(index, window) : window}
                                    <span className="ml-1.5 font-mono text-2xs text-muted">{keys.map(key => (key ? `'${key}'` : 'the window')).join(' ')}</span>
                                </Link>
                                <Link to={`/appearance/studio?${new URLSearchParams({ window })}`} title="Open it in the Theme studio" aria-label={`Open ${window} in the Theme studio`} className="text-muted opacity-0 group-hover:opacity-100 hover:text-accent focus-visible:opacity-100 [&>svg]:size-3.5">
                                    <ExternalLink />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </aside>
    );
};

/**
 * Skins as nitro-studio's UI theme shows its styles: the parts (windows, buttons, boxes, scrollbars...)
 * grouped in a list, the picked part's styles as a gallery of cards each drawn as players see it, and
 * the style picked open beside them. A search finds styles by their id, a sprite's name or a window
 * drawing them. `?skin=frame:3` opens a style (the window tree's skin links), `?part=button` a part.
 */
export const SkinsTab = () => {
    const { data: skins, error } = useSkinMap();
    const { data: sheet, error: sheetError } = useThemeSheet();
    const { replacing, error: overlaysError } = useReplacing();
    const assets = useClientAssets();
    const [ params, setParams ] = useSearchParams();
    const [ text, setText ] = useState('');
    const words = useDebounced(text).trim().toLowerCase();
    const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);
    const replaced = replacing?.replaced ?? {};
    const picked = params.get('skin');
    const pickedSkin = picked ? skins?.skins[picked] : undefined;
    const found = useMemo(() => Object.entries(skins?.skins ?? {}).filter(([ id, skin ]) => skinMatches(id, skin, words)), [ skins, words ]);
    const byPart = useMemo(() => Map.groupBy(found, ([ , skin ]) => skin.component), [ found ]);
    const groups = groupParts([ ...byPart.keys() ]);
    const part = params.get('part') ?? pickedSkin?.component ?? groups[0]?.keys[0] ?? null;
    const styles = (part ? byPart.get(part) ?? [] : []).sort(([ , a ], [ , b ]) => Number(a.style) - Number(b.style) || a.style.localeCompare(b.style));
    const group = part ? partGroup(part) : null;
    const go = (next: { part?: string; skin?: string | null }) => setParams((previous) => {
        const values = new URLSearchParams(previous);

        if (next.part !== undefined) values.set('part', next.part);
        if (next.skin === null) values.delete('skin');
        else if (next.skin !== undefined) values.set('skin', next.skin);

        return values;
    }, { replace: true });
    const sheetHost = (drawer: ReactNode) => (wide ? drawer : createPortal(drawer, document.body));

    return (
        <div className="flex flex-col gap-3">
            {error && <ErrorNotice error={error} />}
            {overlaysError && <ErrorNotice error={overlaysError} />}
            {sheetError && <ErrorNotice error={sheetError} />}
            {assets && !assets.templates && <p className="text-xs text-muted">The styles aren&apos;t drawn: the hotel&apos;s external variables name no asset.bundles.templates, where the client loads its theme sheet.</p>}
            {!skins && !error && <Loading />}
            {skins && (
                <div className={cx('grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:gap-5', pickedSkin ? 'lg:grid-cols-[14rem_minmax(0,1fr)_25rem]' : 'lg:grid-cols-[14rem_minmax(0,1fr)]')}>
                    <div className="flex flex-col gap-2 lg:sticky lg:top-4">
                        <label className="relative block">
                            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
                            <input
                                type="search"
                                value={text}
                                onChange={event => setText(event.target.value)}
                                aria-label="Find skins"
                                placeholder="Style, sprite or window"
                                className="h-8 w-full rounded-lg border border-line bg-surface pr-2 pl-8 text-[12.5px] outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/25 [&::-webkit-search-cancel-button]:hidden"
                            />
                        </label>
                        {groups.length > 0
                            ? <PartList groups={groups} current={part} countOf={key => byPart.get(key)?.length ?? 0} changedIn={key => (byPart.get(key) ?? []).reduce((sum, [ , skin ]) => sum + replacedIn(skin, replaced), 0)} onPick={key => go({ part: key, skin: null })} />
                            : <p className="px-1 text-xs text-muted">No style has those words.</p>}
                    </div>
                    <div className="flex min-w-0 flex-col gap-3">
                        {part && group && (
                            <div className="flex items-start gap-3">
                                <span className={cx('mt-0.5 hidden size-9 shrink-0 place-items-center rounded-xl text-white sm:grid [&_svg]:size-5', group.tone)}><group.icon /></span>
                                <div className="min-w-0">
                                    <h2 className="text-base font-semibold">{partName(part)}</h2>
                                    <p className="text-xs text-muted">{`${partAbout(part)} ${plural(styles.length, 'style')}${words ? ' with those words' : ''} - pick one to see its states and its art.`}</p>
                                </div>
                            </div>
                        )}
                        {part && styles.length === 0 && <EmptyState>No style of this part has those words.</EmptyState>}
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,10.5rem),1fr))] gap-2.5">
                            {styles.map(([ id, skin ]) => <StyleCard key={id} id={id} skin={skin} sheet={sheet} replaced={replaced} selected={id === picked} onClick={() => go({ skin: id === picked ? null : id })} />)}
                        </div>
                        {part && !pickedSkin && styles.length > 0 && (
                            <p className="flex items-center gap-1.5 text-xs text-muted">
                                <MousePointerClick className="size-3.5 shrink-0 text-accent" />
                                Pick a style to see it in every state and replace its art. A replacement is the theme worked on&apos;s, for every window drawing that art.
                            </p>
                        )}
                    </div>
                    {picked && pickedSkin && sheetHost(
                        <>
                            {/* On a narrow screen the style is a sheet over the gallery: a tap beside it closes it. */}
                            <button type="button" aria-label="Close" onClick={() => go({ skin: null })} className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
                            <StyleDrawer id={picked} skin={pickedSkin} sheet={sheet} replacing={replacing} onClose={() => go({ skin: null })} />
                        </>,
                    )}
                </div>
            )}
        </div>
    );
};
