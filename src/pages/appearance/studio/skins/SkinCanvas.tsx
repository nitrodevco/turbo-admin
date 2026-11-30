import { type SkinEntry, type SkinMap, type ThemeSheet, useThemeSheet } from '#/api/windows';
import { Badge } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';

import { AllPictures } from './AllPictures';
import { looksOf, partAbout, partName, replacedIn, skinView, stylesOf } from './skinParts';
import { SkinPicture } from './SkinPicture';

/** The box a style's tile draws it in, and the one each of a picked style's states is drawn in. */
const TILE = { width: 156, height: 104 };
const STATE = { width: 360, height: 220 };

/** The board's name over what it shows, as a window's board on the canvas has its own. */
const BoardLabel = ({ name, detail }: { name: string; detail: string }) => (
    <p className="flex items-baseline gap-2 text-[11.5px]">
        <span className="font-semibold text-ink">{name}</span>
        <span className="text-muted">{detail}</span>
    </p>
);

/** A style of the part, drawn on the canvas as players see it: its number under it, a ring when it is the one picked. */
const StyleTile = ({ id, skin, sheet, replaced, picked, onPick }: { id: string; skin: SkinEntry; sheet: ThemeSheet | undefined; replaced: Readonly<Record<string, string>>; picked: boolean; onPick: (id: string) => void }) => {
    const changed = replacedIn(skin, replaced);

    return (
        <button
            type="button"
            data-skin={id}
            aria-pressed={picked}
            onClick={() => onPick(id)}
            className={cx('flex flex-col items-center gap-1.5 rounded-lg p-2 transition', picked ? 'bg-accent/10 ring-2 ring-accent' : 'hover:bg-black/5 dark:hover:bg-white/5')}
        >
            <span className="grid place-items-center" style={{ width: TILE.width, height: TILE.height }}>
                <SkinPicture skin={skin} look={looksOf(skin)[0]!.id} sheet={sheet} replaced={replaced} fit={TILE} />
            </span>
            <span className="flex items-center gap-1.5 text-[11.5px]">
                <span className={cx('font-medium tabular-nums', picked ? 'text-accent' : 'text-ink')}>{`Style ${skin.style}`}</span>
                {skin.tintColor && <span title={`Tinted ${skin.tintColor}`} className="size-2.5 rounded-sm border border-swatch-edge" style={{ background: skin.tintColor }} />}
                {changed > 0 && <Badge tone="amber">{`${changed} replaced`}</Badge>}
            </span>
        </button>
    );
};

/**
 * The skins on the studio's canvas, on the same dotted board as a window: every picture of the theme
 * sheet; a part's styles, each drawn as players see it, to pick one; or a picked style in each of
 * its states, over its part's other styles. Pictures, and a picked style's options and art, are
 * changed in the inspector beside it.
 */
export const SkinCanvas = ({ value, skins, replaced, onPick }: {
    value: string;
    skins: SkinMap | undefined;
    replaced: Readonly<Record<string, string>>;
    onPick: (value: string) => void;
}) => {
    const { data: sheet } = useThemeSheet();
    const view = skinView(value);

    if (!view) return null;

    if ('pictures' in view) {
        return (
            <div className="w-full max-w-5xl self-start">
                <AllPictures />
            </div>
        );
    }

    const styles = stylesOf(Object.entries(skins?.skins ?? {}).filter(([ , skin ]) => skin.component === view.part));
    const picked = view.style ? skins?.skins[view.style] : undefined;

    return (
        <div className="flex w-full max-w-5xl flex-col gap-6 self-start">
            {picked && (
                <section aria-label={`Style ${picked.style}`} className="flex flex-col gap-2">
                    <BoardLabel name={`${partName(view.part)} · style ${picked.style}`} detail={`${plural(looksOf(picked).length, 'state')}, ${plural(Object.keys(picked.windows).length, 'window')} drawing it`} />
                    <div className="flex flex-wrap items-end gap-8">
                        {looksOf(picked).map(look => (
                            <figure key={look.id} className="flex flex-col items-center gap-2">
                                <SkinPicture skin={picked} look={look.id} sheet={sheet} replaced={replaced} fit={STATE} />
                                <figcaption className="rounded bg-surface/80 px-1.5 text-[10.5px] font-medium text-muted shadow-sm">{look.label}</figcaption>
                            </figure>
                        ))}
                    </div>
                </section>
            )}
            <section aria-label={`Styles of ${partName(view.part)}`} className="flex flex-col gap-2">
                <BoardLabel name={picked ? `Every style of ${partName(view.part).toLowerCase()}` : partName(view.part)} detail={picked ? plural(styles.length, 'style') : `${partAbout(view.part)} ${plural(styles.length, 'style')} - pick one to see its states and its art.`} />
                {!skins && <p className="text-[12px] text-muted">Reading the client&apos;s skins…</p>}
                {skins && !styles.length && <p className="text-[12px] text-muted">The client has no skin of this part.</p>}
                <div className="flex flex-wrap gap-2">
                    {styles.map(([ id, skin ]) => <StyleTile key={id} id={id} skin={skin} sheet={sheet} replaced={replaced} picked={id === view.style} onPick={onPick} />)}
                </div>
            </section>
        </div>
    );
};
