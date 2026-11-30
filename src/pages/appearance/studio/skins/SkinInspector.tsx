import { Copy, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { type SkinEntry, type SkinMap, type ThemeSheet, useThemeSheet } from '#/api/windows';
import { Badge, IconButton } from '#/components/ui';
import { copyText } from '#/lib/clipboard';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';

import { Section } from '../inspector/fields';
import { type Replacing, useSpriteReplace } from './replacing';
import { CHECKER, looksOf, partAbout, partGroup, partName, replacedIn, skinView, stylesOf } from './skinParts';
import { SpritePicture } from './SkinPicture';
import { SpriteReplacement } from './SpriteReplacement';

/** A sprite's part as staff read it: `states.default.pieces.0` is "default, piece 1". */
const spritePart = (part: string) => part.replace(/^states\./, '').replace(/\.pieces\.(\d+)$/, (_, at: string) => `, piece ${Number(at) + 1}`).replace(/^icons\.(\d+)$/, (_, at: string) => `icon ${Number(at) + 1}`).replace(/\./g, ' ');

/** A line of the skin's options: what it is, and its value. */
const Row = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-2">
        <span className="text-[11px] text-muted">{label}</span>
        <span className="min-w-0 text-[12px]">{children}</span>
    </div>
);

/** The inspector's head for what the skins show: a badge of the part's group, its name and what it is. */
const Head = ({ part, title, detail, onClose }: { part: string | null; title: string; detail: string; onClose?: () => void }) => {
    const group = part ? partGroup(part) : null;

    return (
        <div className="flex items-center gap-2 border-b border-line p-3">
            {group && <span aria-hidden className={cx('grid size-7 shrink-0 place-items-center rounded-md text-white [&_svg]:size-3.5', group.tone)}><group.icon /></span>}
            <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-[13px] font-semibold">{title}</p>
                <p className="truncate text-[11px] text-muted">{detail}</p>
            </div>
            {onClose && <IconButton label="Back to every style of the part" icon={<X />} small onClick={onClose} />}
        </div>
    );
};

/** A style's sprites: each one's art (its replacement once the theme has one), part, size and nine-slice, its overlay key, and replacing it. */
const Sprites = ({ skin, sheet, replacing }: { skin: SkinEntry; sheet: ThemeSheet | undefined; replacing: Replacing | undefined }) => {
    const actions = useSpriteReplace(replacing);
    const replaced = replacing?.replaced ?? {};

    return (
        <Section title="Sprites" count={skin.sprites.length}>
            <ul className="flex flex-col divide-y divide-line">
                {skin.sprites.map(sprite => (
                    <li key={sprite.part} className="flex items-start gap-2.5 py-2 first:pt-0" data-sprite={sprite.sprite}>
                        <span className={cx('grid size-12 shrink-0 place-items-center overflow-hidden rounded-md border border-line', CHECKER)}>
                            <SpritePicture sprite={sprite} sheet={sheet} replacement={replaced[sprite.overlay]} fit={{ width: 44, height: 44 }} />
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="font-medium">{spritePart(sprite.part)}</span>
                                {sprite.width !== undefined && <span className="text-[11px] text-muted tabular-nums">{`${sprite.width}×${sprite.height}`}</span>}
                                {replaced[sprite.overlay] && <Badge tone="amber">replaced</Badge>}
                            </span>
                            {sprite.slice && <span className="text-[11px] text-muted" title="Kept at their size as it is stretched: left, top, right, bottom">{`Nine-slice ${sprite.slice.left} ${sprite.slice.top} ${sprite.slice.right} ${sprite.slice.bottom}`}</span>}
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
            {skin.sprites.length > 0 && <p className="text-[11px] text-muted">A replaced sprite re-skins every window drawing this style, and every other style drawing the same sprite.</p>}
        </Section>
    );
};

/**
 * The inspector's Design for what the skins show: for a style, all of it - what the part is, its style,
 * tint, states and how much of its art the theme replaced; its sprites, each replaced here; and the
 * windows drawing it, folded, each opening in the studio. For a part, or every picture, what to do next.
 */
export const SkinInspector = ({ value, skins, replacing, nameOf, onPick, onOpenWindow }: {
    value: string;
    skins: SkinMap | undefined;
    replacing: Replacing | undefined;
    /** What staff call a window (the studio's list name). */
    nameOf: (window: string) => string;
    onPick: (value: string) => void;
    onOpenWindow: (window: string) => void;
}) => {
    const { data: sheet } = useThemeSheet();
    const view = skinView(value);

    if (!view) return null;

    if ('pictures' in view) {
        return (
            <>
                <Head part={null} title="Every picture" detail={`${plural(Object.keys(skins?.sprites ?? {}).length, 'sprite')} of the theme sheet`} />
                <p className="p-3 text-[12px] text-muted">
                    Drop an image on a picture on the canvas, or click it, to replace it for every window drawing it; Upload a set replaces many at once, matched by their file names.
                    {replacing && ` Replacements go into ${replacing.target}.`}
                </p>
            </>
        );
    }

    const skin = view.style ? skins?.skins[view.style] : undefined;

    if (!skin) {
        const styles = stylesOf(Object.entries(skins?.skins ?? {}).filter(([ , each ]) => each.component === view.part));

        return (
            <>
                <Head part={view.part} title={partName(view.part)} detail={plural(styles.length, 'style')} />
                <p className="p-3 text-[12px] text-muted">{`${partAbout(view.part)} Pick a style on the canvas, or under it in Skins, to see it in every state and replace its art.`}</p>
            </>
        );
    }

    const replaced = replacing?.replaced ?? {};
    const changed = replacedIn(skin, replaced);
    const windows = Object.entries(skin.windows).map(([ window, keys ]) => ({ window, keys, name: nameOf(window) })).sort((a, b) => a.name.localeCompare(b.name));

    return (
        <>
            <Head part={view.part} title={`${partName(view.part)} · style ${skin.style}`} detail={view.style!} onClose={() => onPick(view.part)} />
            <Section title="Skin">
                <Row label="What it is">{partAbout(view.part)}</Row>
                <Row label="Part"><span className="font-mono text-[11.5px]">{skin.component}</span></Row>
                <Row label="Style"><span className="tabular-nums">{skin.style}</span></Row>
                <Row label="Tint">
                    {skin.tintColor
                        ? (
                                <span className="flex items-center gap-1.5">
                                    <span className="size-3 rounded-sm border border-swatch-edge" style={{ background: skin.tintColor }} />
                                    <span className="font-mono text-[11.5px]">{skin.tintColor}</span>
                                </span>
                            )
                        : <span className="text-muted">None: drawn as its art is</span>}
                </Row>
                <Row label="States">{looksOf(skin).map(look => look.label).join(', ')}</Row>
                <Row label="Art">{changed ? `${changed} of ${plural(skin.sprites.length, 'sprite')} replaced` : `Habbo's own, ${plural(skin.sprites.length, 'sprite')}`}</Row>
                {replacing && <Row label="Replaced in">{replacing.target}</Row>}
            </Section>
            <Sprites skin={skin} sheet={sheet} replacing={replacing} />
            <Section title="Drawn by" count={windows.length} defaultOpen={false}>
                {!windows.length && <p className="text-[11px] text-muted">No window of the client draws it.</p>}
                <ul className="-mx-1.5 flex flex-col">
                    {windows.map(({ window, keys, name }) => (
                        <li key={window}>
                            <button type="button" title={`${window}: open it`} onClick={() => onOpenWindow(window)} className="flex w-full min-w-0 items-baseline gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-subtle hover:text-accent">
                                <span className="min-w-0 shrink truncate">{name}</span>
                                <span className="min-w-0 flex-1 truncate font-mono text-2xs text-muted">{keys.map(key => (key ? key : 'the window')).join(' ')}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </Section>
        </>
    );
};
