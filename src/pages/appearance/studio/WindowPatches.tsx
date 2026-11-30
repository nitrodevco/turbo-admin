import { type HotelPatch } from '#/api/noCode';
import { type Plugin, type PluginClientIssue, usePluginContributions, usePlugins } from '#/api/plugins';
import { Badge, TextLink } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';
import { Outdated, ReportCounts, ReportWords } from '#/pages/plugins/PatchReports';
import { issuesOf, patchIssues } from '#/pages/plugins/reportKinds';

/** One plugin's patches on a window, with what players' clients report of them. */
const PluginWindowPatches = ({ plugin, id }: { plugin: Plugin; id: string }) => {
    const { data } = usePluginContributions(plugin.key);
    const patches = data?.items.filter(item => item.kind === 'template-patch' && item.name === id) ?? [];
    const issues = patchIssues(data?.clientIssues).filter(issue => issue.subject === id);

    if (patches.length === 0 && issues.length === 0) return null;

    return (
        <li className="flex flex-col gap-1 px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-ui">
                <span className="font-medium">{plugin.name ?? plugin.key}</span>
                {patches.map(patch => <span key={patch.name} className="text-xs text-muted">{patch.detail}</span>)}
                <span className="ml-auto flex items-center gap-2">
                    <ReportCounts issues={issues} />
                    <TextLink to={`/appearance/studio?${new URLSearchParams({ tab: 'settings', theme: plugin.key })}`}>Theme</TextLink>
                </span>
            </div>
            <ReportWords issues={issues} />
        </li>
    );
};

/**
 * One of the theme worked on's patches on the window, as it stands: on or off, its ops, what clients
 * report of it and whether it names what the client no longer has. It is changed in the Theme
 * studio, and turned off or removed on Template patches.
 */
const OwnPatch = ({ patch, issues }: { patch: HotelPatch; issues: readonly PluginClientIssue[] }) => {
    const mine = issuesOf(issues, patch.template, patch.ops);

    return (
        <li className="flex flex-col gap-1 px-3 py-2.5" data-patch={patch.id}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-ui">
                <span className={cx('font-medium', patch.disabled && 'text-muted')}>{patch.name || 'Unnamed patch'}</span>
                {patch.disabled && <Badge>off</Badge>}
                <span className="text-xs text-muted">{plural(Array.isArray(patch.ops) ? patch.ops.length : 0, 'op')}</span>
                {!patch.disabled && <span className="ml-auto"><ReportCounts issues={mine} /></span>}
            </div>
            <Outdated template={patch.template} ops={patch.ops} />
            {!patch.disabled && <ReportWords issues={mine} />}
        </li>
    );
};

/**
 * The patches on a window (or a part drawn inside one): the theme worked on's own as they stand,
 * then each other loaded plugin's, with what players' clients report of them. The Theme studio's
 * Changes tab, for what the canvas draws.
 */
export const WindowPatches = ({ id, theme, own }: {
    /** The template the patches are on. */
    id: string;
    /** The theme worked on, whose own patches are `own`: every other loaded plugin's are listed after them. */
    theme: string;
    own: readonly HotelPatch[];
}) => {
    const issues = patchIssues(usePluginContributions(theme).data?.clientIssues);
    const { data: plugins } = usePlugins();
    const others = plugins?.plugins.filter(plugin => plugin.state === 'loaded' && plugin.key !== theme) ?? [];

    return (
        <>
            <ul className="divide-y divide-line text-sm">
                {own.map(patch => <OwnPatch key={patch.id} patch={patch} issues={issues} />)}
                {others.map(plugin => <PluginWindowPatches key={plugin.key} plugin={plugin} id={id} />)}
            </ul>
            {own.length === 0 && <p className="px-3 pt-3 text-xs text-muted">The theme worked on has no saved patch on it.</p>}
        </>
    );
};
