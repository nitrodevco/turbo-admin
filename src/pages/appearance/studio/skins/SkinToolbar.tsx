import { Images } from 'lucide-react';

import type { SkinMap } from '#/api/windows';
import { Badge } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';

import type { ZoomAction } from '../editor/zoom';
import { ZoomMenu } from '../editor/ZoomMenu';
import { partGroup, partName, replacedIn, skinView, stylesOf } from './skinParts';

/**
 * The bar over the canvas for the skins, as a window has its own: what is shown (every picture, a
 * part's styles or one style) under its group's badge, how much of its art the theme replaced, and the
 * zoom - every picture is a list to scroll, with none.
 */
export const SkinToolbar = ({ value, skins, replaced, zoom, onZoom }: {
    value: string;
    skins: SkinMap | undefined;
    replaced: Readonly<Record<string, string>>;
    zoom: number;
    onZoom: (action: ZoomAction) => void;
}) => {
    const view = skinView(value);

    if (!view) return null;

    const pictures = 'pictures' in view;
    const group = pictures ? null : partGroup(view.part);
    const styles = pictures ? [] : stylesOf(Object.entries(skins?.skins ?? {}).filter(([ , skin ]) => skin.component === view.part));
    const style = !pictures && view.style ? skins?.skins[view.style] : undefined;
    const changed = pictures ? Object.keys(replaced).length : (style ? replacedIn(style, replaced) : styles.reduce((sum, [ , skin ]) => sum + replacedIn(skin, replaced), 0));
    const title = pictures ? 'Every picture' : style ? `${partName(view.part)} · style ${style.style}` : partName(view.part);
    const detail = pictures ? `Skins · ${plural(Object.keys(skins?.sprites ?? {}).length, 'sprite')} of the theme sheet` : style ? `Skins · ${view.style}` : `Skins · ${view.part} · ${plural(styles.length, 'style')}`;

    return (
        <div role="toolbar" aria-label="Skins" className="flex h-12 shrink-0 items-center gap-1 border-b border-line bg-surface px-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 pr-2">
                <span aria-hidden className={cx('grid size-5 shrink-0 place-items-center rounded-md text-white shadow-sm [&_svg]:size-3', group ? group.tone : 'bg-orange-500')}>
                    {group ? <group.icon /> : <Images />}
                </span>
                <div className="min-w-0 leading-tight">
                    <h2 className="truncate text-[13px] font-semibold">{title}</h2>
                    <div className="truncate text-[10.5px] text-muted">{detail}</div>
                </div>
            </div>
            {changed > 0 && <Badge tone="amber">{`${changed} replaced`}</Badge>}
            {!pictures && <ZoomMenu zoom={zoom} onZoom={onZoom} />}
        </div>
    );
};
