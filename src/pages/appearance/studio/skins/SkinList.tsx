import { ChevronDown, ChevronRight, Images, Search } from 'lucide-react';
import { memo, useMemo, useState } from 'react';

import type { SkinEntry, SkinMap } from '#/api/windows';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { plural } from '#/lib/plural';

import { ALL_PICTURES, groupParts, partName, replacedIn, skinView, stylesOf } from './skinParts';

/** Whether a skin has the words: its id, a sprite's name, or a window drawing it. */
const skinMatches = (id: string, skin: SkinEntry, words: string) => !words || id.toLowerCase().includes(words) || skin.sprites.some(sprite => sprite.sprite.toLowerCase().includes(words)) || Object.keys(skin.windows).some(window => window.toLowerCase().includes(words));

/**
 * The skins, as the window list lists windows: every picture of the theme sheet at the top, then the
 * parts by group (windows, buttons, boxes...), each group opening to its parts and each part to its
 * styles - a part picked shows its styles on the canvas, a style its every state. An amber dot marks
 * what the theme replaced art of. Found by a style's id, a sprite's name or a window drawing it.
 * Drawn again only when what it shows changes (`memo`).
 */
export const SkinList = memo(({ skins, replaced, value, folded, onFold, onPick }: {
    skins: SkinMap | undefined;
    replaced: Readonly<Record<string, string>>;
    /** The `?skin=` shown: `pictures`, a part, or a style. */
    value: string | null;
    folded: boolean;
    onFold: () => void;
    onPick: (value: string) => void;
}) => {
    const [ text, setText ] = useState('');
    const words = useDebounced(text).trim().toLowerCase();
    // Each group and each part's style list opened or folded by hand; the rest open while searched, or when what is shown is in them.
    const [ toggled, setToggled ] = useState<ReadonlyMap<string, boolean>>(new Map());
    const shown = skinView(value);
    const found = useMemo(() => Object.entries(skins?.skins ?? {}).filter(([ id, skin ]) => skinMatches(id, skin, words)), [ skins, words ]);
    const byPart = useMemo(() => Map.groupBy(found, ([ , skin ]) => skin.component), [ found ]);
    const groups = groupParts([ ...byPart.keys() ]);
    const sprites = Object.keys(skins?.sprites ?? {}).length;
    const replacedCount = Object.keys(replaced).length;
    const toggle = (key: string, open: boolean) => setToggled(was => new Map(was).set(key, !open));

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-line pr-3 pl-2">
                <button type="button" aria-expanded={!folded} onClick={onFold} className="flex min-w-0 flex-1 items-center gap-1 text-left text-[12px] font-semibold">
                    {folded ? <ChevronRight className="size-3.5 shrink-0 text-muted" /> : <ChevronDown className="size-3.5 shrink-0 text-muted" />}
                    Skins
                </button>
                {skins && <span className="text-[10.5px] text-muted tabular-nums">{Object.keys(skins.skins).length}</span>}
            </div>
            {!folded && (
                <>
                    <div className="shrink-0 p-2">
                        <label className="relative block">
                            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
                            <input
                                type="search"
                                value={text}
                                onChange={(event) => {
                                    setText(event.target.value);
                                    setToggled(new Map());
                                }}
                                aria-label="Find a skin"
                                placeholder="A skin, sprite or window"
                                className="h-8 w-full rounded-md bg-subtle pr-2 pl-8 text-[12px] outline-none placeholder:text-muted focus:ring-2 focus:ring-accent/40 [&::-webkit-search-cancel-button]:hidden"
                            />
                        </label>
                        {words && <p className="px-0.5 pt-1 text-[10.5px] text-muted">{`${plural(found.length, 'skin')} with those words`}</p>}
                    </div>
                    <ul className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
                        {!skins && <li className="px-2 py-1.5 text-[12px] text-muted">Reading the client&apos;s skins…</li>}
                        {skins && !words && (
                            <li>
                                <button
                                    type="button"
                                    title="Every sprite of the theme sheet the skins draw, to replace one or a whole set"
                                    aria-current={shown && 'pictures' in shown ? 'true' : undefined}
                                    onClick={() => onPick(ALL_PICTURES)}
                                    className={cx('flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left', shown && 'pictures' in shown ? 'bg-accent-soft text-accent' : 'hover:bg-subtle')}
                                >
                                    <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-md bg-orange-500 text-white shadow-sm [&_svg]:size-3"><Images /></span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[12.5px] font-medium">Every picture</span>
                                        <span className={cx('block truncate text-[10.5px]', shown && 'pictures' in shown ? 'text-accent/80' : 'text-muted')}>{`${plural(sprites, 'sprite')}${replacedCount ? `, ${replacedCount} replaced` : ''}`}</span>
                                    </span>
                                </button>
                            </li>
                        )}
                        {groups.map(({ group, keys }) => {
                            const currentPart = shown && 'part' in shown ? shown.part : null;
                            const open = toggled.get(group.id) ?? (!!words || keys.includes(currentPart ?? ''));
                            const edited = keys.filter(key => (byPart.get(key) ?? []).some(([ , skin ]) => replacedIn(skin, replaced) > 0)).length;

                            return (
                                <li key={group.id}>
                                    <button type="button" aria-expanded={open} onClick={() => toggle(group.id, open)} className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-subtle">
                                        <span aria-hidden className={cx('grid size-5 shrink-0 place-items-center rounded-md text-white shadow-sm [&_svg]:size-3', group.tone)}><group.icon /></span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[12.5px] font-medium">{group.name}</span>
                                            <span className="block truncate text-[10.5px] text-muted">{`${plural(keys.length, 'part')}${edited ? `, ${edited} changed` : ''}`}</span>
                                        </span>
                                        {open ? <ChevronDown className="size-3.5 shrink-0 text-muted" /> : <ChevronRight className="size-3.5 shrink-0 text-muted" />}
                                    </button>
                                    {open && (
                                        <ul aria-label={group.name} className="mb-1.5 ml-[15px] border-l border-line pl-1.5">
                                            {keys.map((key) => {
                                                const styles = stylesOf(byPart.get(key) ?? []);
                                                const current = key === currentPart;
                                                const listOpen = toggled.get(`part:${key}`) ?? (current && !!shown && 'style' in shown && !!shown.style);
                                                const changedStyles = styles.filter(([ , skin ]) => replacedIn(skin, replaced) > 0).length;

                                                return (
                                                    <li key={key}>
                                                        <div className={cx('flex items-center rounded-md transition-colors', current ? 'bg-accent-soft text-accent' : 'hover:bg-subtle')}>
                                                            <button
                                                                type="button"
                                                                title={`${key}: its styles on the canvas`}
                                                                aria-current={current && !(shown && 'style' in shown && shown.style) ? 'true' : undefined}
                                                                onClick={() => onPick(key)}
                                                                className={cx('flex min-w-0 flex-1 items-center gap-2 px-1.5 py-1 text-left text-[12px]', current && 'font-medium')}
                                                            >
                                                                <span className="min-w-0 flex-1 truncate">{partName(key)}</span>
                                                                {changedStyles > 0 && <span title="The theme replaced some of its art" className="size-1.5 shrink-0 rounded-full bg-amber-500" />}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                aria-expanded={listOpen}
                                                                aria-label={`The styles of ${partName(key)}`}
                                                                title={plural(styles.length, 'style')}
                                                                onClick={() => toggle(`part:${key}`, listOpen)}
                                                                className={cx('mr-0.5 flex h-6 shrink-0 items-center gap-0.5 rounded px-1 text-[10.5px] tabular-nums', current ? 'text-accent/80 hover:bg-accent/10' : 'text-muted hover:bg-line/60 hover:text-ink')}
                                                            >
                                                                {styles.length}
                                                                {listOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                                                            </button>
                                                        </div>
                                                        {listOpen && (
                                                            <ul aria-label={`Styles of ${partName(key)}`} className="mb-1 ml-[18px] border-l border-dashed border-line pl-1.5">
                                                                {styles.map(([ id, skin ]) => {
                                                                    const picked = shown && 'style' in shown && shown.style === id;

                                                                    return (
                                                                        <li key={id}>
                                                                            <button
                                                                                type="button"
                                                                                title={id}
                                                                                aria-current={picked ? 'true' : undefined}
                                                                                onClick={() => onPick(id)}
                                                                                className={cx('flex w-full items-center gap-2 rounded-md px-1.5 py-[3px] text-left text-[11.5px] transition-colors', picked ? 'bg-accent-soft font-medium text-accent' : 'text-muted hover:bg-subtle hover:text-ink')}
                                                                            >
                                                                                <span className="min-w-0 flex-1 truncate">{`Style ${skin.style}`}</span>
                                                                                {skin.tintColor && <span title={`Tinted ${skin.tintColor}`} className="size-2.5 shrink-0 rounded-sm border border-swatch-edge" style={{ background: skin.tintColor }} />}
                                                                                {replacedIn(skin, replaced) > 0 && <span title="The theme replaced some of its art" className="size-1.5 shrink-0 rounded-full bg-amber-500" />}
                                                                            </button>
                                                                        </li>
                                                                    );
                                                                })}
                                                            </ul>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </li>
                            );
                        })}
                        {skins && !groups.length && <li className="px-2 py-1.5 text-[12px] text-muted">No skin has those words.</li>}
                    </ul>
                </>
            )}
        </div>
    );
});
