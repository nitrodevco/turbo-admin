import { useQueries } from '@tanstack/react-query';

import { pluginTemplatePatchesQuery } from '#/api/appearance';
import { usePatches } from '#/api/noCode';
import { type Plugin, usePlugins } from '#/api/plugins';
import { type TemplateIndex, useTemplateIndex } from '#/api/windows';
import { useWorkingOn } from '#/appearance/workingOn';

import { outdatedReasons } from './outdated';

/** Whether a patch names a window or an element the client the hotel runs no longer has: a client update renamed or took it out. */
export const isOutdated = (index: TemplateIndex | undefined, patch: { template: string; ops: unknown }) => !!index && outdatedReasons(index, patch.template, patch.ops).length > 0;

/** Every window patch the hotel's clients are given, by owner, and how many of them a client update left outdated. */
export interface ThemePatchesState {
    /** The plugins: every theme is one, and so is any other plugin bringing patches. */
    plugins: ReturnType<typeof usePlugins>;
    /** The owners other than the theme worked on: the plugins that are on, then those turned off, whose patches come back with them. */
    owners: Plugin[];
    /** The patches that name a window or an element this client no longer has: the working-on theme's that are on, and those of plugins that are on. */
    outdated: number;
    /** How many of `outdated` are plugins'. */
    pluginsOutdated: number;
}

/**
 * Every window patch the hotel's clients are given, read once for the Themes page: its notice of
 * outdated patches at the top and its patches under the themes both draw from it.
 */
export const useThemePatches = (): ThemePatchesState => {
    const plugins = usePlugins();
    const { key: target } = useWorkingOn();
    const index = useTemplateIndex().data;
    const hotel = usePatches(target).data;
    const owners = [ ...(plugins.data?.plugins ?? []) ].filter(plugin => plugin.key !== target).sort((a, b) => Number(b.state === 'loaded') - Number(a.state === 'loaded'));
    const files = useQueries({ queries: owners.filter(plugin => plugin.state === 'loaded').map(plugin => pluginTemplatePatchesQuery(plugin.key)) });
    const mineOutdated = hotel?.patches.filter(patch => !patch.disabled && isOutdated(index, patch)).length ?? 0;
    const pluginsOutdated = files.reduce((sum, file) => sum + (file.data?.patches.filter(patch => isOutdated(index, patch)).length ?? 0), 0);

    return { plugins, owners, outdated: mineOutdated + pluginsOutdated, pluginsOutdated };
};
