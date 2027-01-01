import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { saveFile } from '#/lib/download';

import { type AssetJob, postForm } from './bundles';
import { api, apiBlob, post, put, remove } from './client';

/**
 * How a plugin stands: running, its last load failed, refused (its folder holds an executable file,
 * or its code does what plugins may not; not tried again until a file in its folder changes), turned
 * off, or found and not loaded yet.
 */
export type PluginState = 'loaded' | 'failed' | 'rejected' | 'disabled' | 'not_loaded';

/** One plugin the server found. `name` is null for a folder whose manifest could not be read. */
export interface Plugin {
    key: string;
    name: string | null;
    version: string | null;
    author: string | null;
    /** The folder's name in the plugin folder; a development plugin's full path. */
    folder: string;
    /** Loaded from `Turbo:Plugin:DevPluginPaths`, not the plugin folder. */
    dev: boolean;
    state: PluginState;
    /** Why the manifest could not be read, why its last load failed, or why it was refused. */
    error: string | null;
    dependencies: string[];
    /** The client capabilities it registered. */
    capabilities: string[];
    incomingHeaders: number[];
    outgoingHeaders: number[];
    /** The migrations applied for its tables, oldest first. */
    migrations: string[];
    loadedAtUtc: string | null;
    /** Earlier versions kept to roll back to, newest first. */
    versions: string[];
    /** The version on disk whose server code starts when the server restarts, as a plugin's that requires a restart does; null when none waits. */
    waitingVersion: string | null;
}

/** What a link follows: the repository's newest release, or one tag. */
export type PluginSourceFollow = 'latest' | 'tag';

/** A GitHub repository a plugin is installed from. Never its token: only whether it has one. */
export interface PluginSource {
    id: string;
    /** `owner/repo`. */
    repository: string;
    follow: PluginSourceFollow;
    tag: string | null;
    /** The repository's folder holding the plugin's `manifest.json` (`""` its root); null takes the only one. */
    folder: string | null;
    hasToken: boolean;
    autoUpdate: boolean;
    /** The plugin's key, once a release has been installed. */
    key: string | null;
    installedTag: string | null;
    installedVersion: string | null;
    latestTag: string | null;
    latestUrl: string | null;
    latestPublishedAtUtc: string | null;
    checkedAtUtc: string | null;
    /** Why the last check or update failed. */
    error: string | null;
    updateAvailable: boolean;
}

/** A link as staff enter it: `token` undefined keeps the saved one, empty removes it. */
export interface PluginSourceInput {
    repository: string;
    follow: PluginSourceFollow;
    tag: string | null;
    folder: string | null;
    token?: string;
    autoUpdate: boolean;
}

/** A check of the links or an update from one, in the asset jobs' shape. */
export type PluginJob = Omit<AssetJob, 'kind'> & { kind: 'plugin-check' | 'plugin-update' };

export interface PluginSourceActionResponse {
    ok: boolean;
    message: string;
    source: PluginSource | null;
    job: PluginJob | null;
}

export interface PluginsResponse {
    plugins: Plugin[];
    /** Holds `admin.plugins.manage`: may reload, rescan and turn plugins off or on. */
    canManage: boolean;
    /** Holds `admin.plugins.install` as well. */
    canInstall: boolean;
    /** The server allows installing from the panel (`Turbo:Plugin:UploadEnabled`). */
    uploadEnabled: boolean;
    maxUploadBytes: number;
    sources: PluginSource[];
    /** The check or update running, or the last one. */
    job: PluginJob | null;
    /** The GitHub owners plugins may be linked from; empty allows any. */
    allowedSources: string[];
    /** Minutes between scheduled checks; 0 checks only on request. */
    checkMinutes: number;
    /** Holds `admin.plugins.uninstall` as well: may uninstall a plugin and download its tables. */
    canUninstall: boolean;
}

/**
 * What became of one item of a plugin's content, or would on a plan: `given` (added), `updated`,
 * `adopted` (the hotel had an equal row), `kept` (the hotel's own row differs, or staff changed
 * it), `waiting` (it names something the hotel lacks), `refused`, `removed` (staff deleted it,
 * and it stays deleted) or `unchanged`.
 */
export type PluginContentOutcome = 'given' | 'updated' | 'adopted' | 'kept' | 'waiting' | 'refused' | 'removed' | 'unchanged' | 'dropped' | 'pruned';

export interface PluginContentItem {
    key: string;
    outcome: PluginContentOutcome;
    /** The id of the hotel's row, once it has one. */
    targetId: string | null;
    /** What a waiting item names that the hotel lacks. */
    missing: string[];
    /** Why it was refused or kept. */
    reason: string | null;
}

/** One section of a plugin's content: its items, the ones that could not be read, and why the whole section failed. */
export interface PluginContentSection {
    section: string;
    title: string;
    items: PluginContentItem[];
    faults: { item: string; why: string }[];
    error: string | null;
}

/** A plan, what an install did, or what the hotel holds of a plugin; `summary` says it in a line. */
export interface PluginContentReport {
    pluginKey: string;
    /** The version this content is of; for what the hotel holds, the one last installed (null: never). */
    version: string | null;
    summary: string;
    sections: PluginContentSection[];
    /** The player its rooms are built for, as staff named them; null for the hotel's owner. */
    roomOwner: string | null;
}

/** How a plugin's content is installed: what staff choose on its plan. */
export interface PluginContentChoices {
    /** Rows the hotel keeps as its own take the plugin's values. */
    overwrite: boolean;
    /** Whose its rooms become, by name: null for whoever was named before, empty for the hotel's owner. */
    roomOwner: string | null;
    /** Its rooms are built without the furni the hotel lacks, rather than waiting for them. */
    roomsWithoutMissingFurni: boolean;
    /** The catalog page a new page of its goes under when its pack names none the hotel has: null makes it a tab. */
    catalogParentId: number | null;
    /** The catalog is published once its pages are saved, every unpublished edit with them. */
    publishCatalog: boolean;
    /** What it gave before and its pack no longer has is deleted, where still as given and its section allows. */
    prune: boolean;
}

/** A plugin's content in the hotel: what the hotel holds of it, the sections its folder brings now, and its version. */
export interface PluginContentStatus {
    ledger: PluginContentReport;
    brings: string[];
    version: string | null;
}

/** A kind of content this server installs from plugins, and what the staff member may do with it. */
export interface PluginContentSectionInfo {
    name: string;
    title: string;
    /** May install a plugin that brings it. */
    canInstall: boolean;
    /** May put the hotel's rows of it into a new plugin. */
    canExport: boolean;
    /** Whether its rows are offered to choose from; those of one that is not (rooms) are named by id. */
    listed: boolean;
}

/**
 * What an action did: a refusal or a failed load is `ok: false`, with why. `content` is what
 * became of the plugin's content, or would on a plan; null when it brings none.
 */
export interface PluginActionResponse {
    ok: boolean;
    message: string;
    plugin: Plugin | null;
    content: PluginContentReport | null;
}

const PLUGINS_KEY = [ 'plugins' ];

/** The plugins, read again every second while a check or update runs. */
/** One thing a plugin registers: its kind (`command`, `client-module`, `template-patch`, `override`...), its name and a detail. */
export interface PluginContribution {
    kind: string;
    name: string;
    detail: string | null;
}

/** What players' clients report of a plugin's client half: `module.refused`, `module.failed`, `patch.unmatched`, `patch.conflict`, `patch.ineffective`, `patch.applied`. */
export interface PluginClientIssue {
    kind: string;
    /** The module's URL, or the template's id. */
    subject: string;
    /** The client's: for a patch the element it is about (`credits_old`, `tab_button:bind`, `.caption`), or the ops applied. */
    reason: string;
    message: string;
    /** How many players' clients said so. */
    clients: number;
    lastReportedUtc: string;
}

/** Everything a plugin contributes: what its last load registered (a failed one: up to where it failed). */
export interface PluginContributions {
    key: string;
    name: string | null;
    state: PluginState;
    error: string | null;
    items: PluginContribution[];
    /** Each a sentence: a name another live plugin registers too, or a patch clash clients report. */
    conflicts: string[];
    clientIssues: PluginClientIssue[];
}

/** The extension inspector for one plugin; read while its row is open. */
export const usePluginContributions = (key: string) => useQuery({
    queryKey: [ ...PLUGINS_KEY, key, 'contributions' ],
    queryFn: () => api<PluginContributions>(`/plugins/${encodeURIComponent(key)}/contributions`),
});

export const usePlugins = () => useQuery({
    queryKey: PLUGINS_KEY,
    queryFn: () => api<PluginsResponse>('/plugins'),
    refetchInterval: query => (query.state.data?.job?.status === 'running' ? 1000 : false),
});

const refresh = (queryClient: QueryClient) => void queryClient.invalidateQueries({ queryKey: PLUGINS_KEY });

/** An action on the plugins; the list is read again whatever came of it. */
const usePluginAction = <T>(run: (input: T) => Promise<PluginActionResponse>) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: run,
        onSettled: () => void queryClient.invalidateQueries({ queryKey: [ 'plugins' ] }),
    });
};

export const useReloadPlugin = () => usePluginAction((key: string) => post<PluginActionResponse>(`/plugins/${encodeURIComponent(key)}/reload`));

export const useSetPluginEnabled = () => usePluginAction(({ key, enabled }: { key: string; enabled: boolean }) =>
    post<PluginActionResponse>(`/plugins/${encodeURIComponent(key)}/${enabled ? 'enable' : 'disable'}`));

export const useRescanPlugins = () => usePluginAction<void>(() => post<PluginActionResponse>('/plugins/rescan'));

/** A package as the install routes take it, with how its content is installed. */
const packageForm = (file: File, choices: PluginContentChoices) => {
    const form = new FormData();

    form.append('file', file);
    form.append('overwrite', String(choices.overwrite));
    form.append('roomsWithoutMissingFurni', String(choices.roomsWithoutMissingFurni));
    form.append('publishCatalog', String(choices.publishCatalog));
    form.append('prune', String(choices.prune));

    if (choices.catalogParentId !== null)
        form.append('catalogParentId', String(choices.catalogParentId));

    if (choices.roomOwner !== null)
        form.append('roomOwner', choices.roomOwner);

    return form;
};

/** What installing the package would do, its content item by item: nothing is installed. */
export const planPluginInstall = (file: File, choices: PluginContentChoices) =>
    postForm<PluginActionResponse>('/plugins/install/plan', packageForm(file, choices));

/** Installs a plugin package: a zip with `manifest.json` and the plugin's sources, which the server compiles, and its content. */
export const useInstallPlugin = () => usePluginAction(({ file, choices }: { file: File; choices: PluginContentChoices }) =>
    postForm<PluginActionResponse>('/plugins/install', packageForm(file, choices)));

/** What rolling the plugin back to a kept version would do. */
export const planPluginRollback = (key: string, version: string, choices: PluginContentChoices) =>
    post<PluginActionResponse>(`/plugins/${encodeURIComponent(key)}/rollback/plan`, { version, ...choices });

export const useRollbackPlugin = () => usePluginAction(({ key, version, choices }: { key: string; version: string; choices: PluginContentChoices }) =>
    post<PluginActionResponse>(`/plugins/${encodeURIComponent(key)}/rollback`, { version, ...choices }));

/** What the hotel holds of a plugin's content; read while its row is open. */
export const usePluginContent = (key: string) => useQuery({
    queryKey: [ ...PLUGINS_KEY, key, 'content' ],
    queryFn: () => api<PluginContentStatus>(`/plugins/${encodeURIComponent(key)}/content`),
});

/** What installing the plugin's content from its folder again would do. */
export const planPluginContent = (key: string, choices: PluginContentChoices) =>
    post<PluginActionResponse>(`/plugins/${encodeURIComponent(key)}/content`, { ...choices, dryRun: true });

/** Installs the plugin's content from its folder again: what waited is tried, what the hotel deleted stays deleted. */
export const useInstallPluginContent = () => usePluginAction(({ key, choices }: { key: string; choices: PluginContentChoices }) =>
    post<PluginActionResponse>(`/plugins/${encodeURIComponent(key)}/content`, { ...choices, dryRun: false }));

/** The kinds of content this server installs from plugins. */
export const useContentSections = (enabled = true) => useQuery({
    queryKey: [ ...PLUGINS_KEY, 'content-sections' ],
    queryFn: () => api<PluginContentSectionInfo[]>('/plugins/content-sections'),
    enabled,
});

/** The keys of the hotel's rows of one section, to choose from for a new plugin; read once that is asked for. */
export const useContentKeys = (section: string, enabled: boolean) => useQuery({
    queryKey: [ ...PLUGINS_KEY, 'content-sections', section ],
    queryFn: async () => (await api<{ section: string; keys: string[] }>(`/plugins/content-sections/${encodeURIComponent(section)}`)).keys,
    enabled,
});

/** What uninstalling keeps: `keep-data` takes only its code and links, `delete-data` its tables, settings and grants too. */
export type PluginUninstallMode = 'keep-data' | 'delete-data';

/**
 * One thing of a plugin's data: a table (`count` its rows), a setting overridden in the panel
 * (`detail` its value, null for a secret), a grant (`count` assignments, `detail` who), or a
 * section of the content it gave (`name` its title, `count` the rows deleting its data takes back,
 * `detail` what stays and why).
 */
export interface PluginDataItem {
    kind: 'table' | 'setting' | 'grant' | 'variable' | 'text' | 'content';
    name: string;
    count: number;
    detail: string | null;
}

/** The dry run of uninstalling a plugin. `refusal` says why it can't be now; null when it can. */
export interface PluginUninstallPlan {
    plugin: Plugin;
    /** Its folder and the earlier versions kept, as the plugin folder names them. */
    files: string[];
    /** The GitHub repositories linked to it. */
    sources: string[];
    data: PluginDataItem[];
    /** What could not be looked at. */
    notes: string[];
    refusal: string | null;
}

/** What uninstalling the plugin would take away; read when the dialog opens, never cached. */
export const usePluginUninstallPlan = (key: string) => useQuery({
    queryKey: [ ...PLUGINS_KEY, key, 'uninstall' ],
    queryFn: () => api<PluginUninstallPlan>(`/plugins/${encodeURIComponent(key)}/uninstall`),
    gcTime: 0,
    staleTime: 0,
});

export const useUninstallPlugin = () => usePluginAction(({ key, mode, confirm }: { key: string; mode: PluginUninstallMode; confirm: string }) =>
    post<PluginActionResponse>(`/plugins/${encodeURIComponent(key)}/uninstall`, { mode, confirm }));

/** Saves the plugin's tables as SQL. */
export const downloadPluginData = async (key: string) =>
    saveFile(await apiBlob(`/plugins/${encodeURIComponent(key)}/export`), `${key}-tables.sql`);

/** A link action; the list (and the job it started) is read again whatever came of it. */
const useSourceAction = <T>(run: (input: T) => Promise<PluginSourceActionResponse>) => {
    const queryClient = useQueryClient();

    return useMutation({ mutationFn: run, onSettled: () => refresh(queryClient) });
};

/** Links a repository and starts installing its release. */
export const useAddPluginSource = () => useSourceAction((input: PluginSourceInput) => post<PluginSourceActionResponse>('/plugins/sources', input));

export const useEditPluginSource = () => useSourceAction(({ id, input }: { id: string; input: PluginSourceInput }) =>
    put<PluginSourceActionResponse>(`/plugins/sources/${encodeURIComponent(id)}`, input));

/** Unlinks a repository; its plugin stays installed. */
export const useRemovePluginSource = () => useSourceAction((id: string) => remove<PluginSourceActionResponse>(`/plugins/sources/${encodeURIComponent(id)}`));

/** Checks one link for a new release, or all (`null`). */
export const useCheckPluginSource = () => useSourceAction((id: string | null) =>
    post<PluginSourceActionResponse>(id === null ? '/plugins/sources/check' : `/plugins/sources/${encodeURIComponent(id)}/check`));

export const useUpdatePluginSource = () => useSourceAction((id: string) => post<PluginSourceActionResponse>(`/plugins/sources/${encodeURIComponent(id)}/update`));

export const useCancelPluginJob = () => {
    const queryClient = useQueryClient();

    return useMutation({ mutationFn: () => post<void>('/plugins/job/cancel'), onSettled: () => refresh(queryClient) });
};
