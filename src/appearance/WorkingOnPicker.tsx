import { FolderPen, Plus } from 'lucide-react';
import { Link } from 'react-router';

import { useThemes } from '#/api/appearance';
import { Select } from '#/components/ui';
import { cx } from '#/lib/cx';
import { themeName, themeTree } from '#/pages/appearance/themes';

import { folderOf, useWorkingOn } from './workingOn';

/**
 * "Working on: <theme>" at the top of every appearance editor: the themes as a tree, the one picked
 * is where this page's saves land. Shown with the folder so it is never a guess: a bar at the top of
 * the page body, or in a toolbar. `header` is the picker alone, among a page's header actions, for a
 * page whose header line already names the folder (the Theme studio's). `onPick` is handed the theme
 * picked in place of working on it: for a page that asks first (unsaved changes it would drop) and
 * then works on it itself.
 */
export const WorkingOnPicker = ({ className, header, onPick }: { className?: string; header?: boolean; onPick?: (key: string) => void }) => {
    const { key, setKey } = useWorkingOn();
    const { data } = useThemes();
    const tree = data ? themeTree(data.themes, data.base) : [];

    return (
        <div className={cx('flex flex-wrap items-center gap-2 text-sm', className)} data-working-on={key}>
            <label className="inline-flex items-center gap-2">
                <FolderPen className="size-4 shrink-0 text-muted" />
                <span className={cx('text-muted', header && 'max-sm:sr-only')}>Working on</span>
                <Select aria-label="Working on" value={key} className="w-auto" onChange={event => (onPick ?? setKey)(event.target.value)}>
                    {!tree.some(node => node.theme.key === key) && <option value={key}>{themeName({ key, name: null })}</option>}
                    {tree.map(({ theme, depth }) => (
                        <option key={theme.key} value={theme.key}>{`${'  '.repeat(Math.max(0, depth - 1))}${themeName(theme)}`}</option>
                    ))}
                </Select>
            </label>
            {!header && <span className="font-mono text-xs text-muted" title="Saves on this page are written here">{folderOf(key)}</span>}
            {!header && data?.canManage && (
                <Link to="/appearance/themes?new=1" className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
                    <Plus className="size-3.5" />
                    New theme
                </Link>
            )}
        </div>
    );
};
