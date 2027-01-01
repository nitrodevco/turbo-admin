import { Download, ExternalLink, History, Link2, Package, Palette, Pencil, Power, PowerOff, RefreshCw, ScanSearch, Trash2, Unlink, Upload } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';

import { planPluginInstall, planPluginRollback, type Plugin, type PluginActionResponse, type PluginSource, type PluginSourceActionResponse, useCheckPluginSource, useInstallPlugin, usePluginContent, usePluginContributions, usePlugins, useReloadPlugin, useRemovePluginSource, useRescanPlugins, useRollbackPlugin, useSetPluginEnabled, useUpdatePluginSource } from '#/api/plugins';
import { useMe } from '#/api/queries';
import { ask } from '#/components/confirm';
import { RestartServer } from '#/components/RestartServer';
import { OpenRow } from '#/components/RowList';
import { Tabs } from '#/components/Tabs';
import { toast, toastError } from '#/components/toast';
import { Ago, Badge, Button, ButtonLink, EmptyState, ErrorNotice, FileButton, Loading, PageBody, PageHeader, Panel, WarningNotice } from '#/components/ui';
import { useHubTabs } from '#/layout/nav';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';
import { formatDateTime, fromNow } from '#/lib/time';
import { JobPanel } from '#/pages/assets/JobPanel';

import { ContentPlanDialog } from './plugins/ContentPlanDialog';
import { PackageDialog } from './plugins/PackageDialog';
import { PluginContentTab } from './plugins/PluginContentTab';
import { PLUGIN_STATES } from './plugins/pluginStates';
import { PluginSourceForm } from './PluginSourceForm';
import { PluginUninstall } from './PluginUninstall';

/** What an action came to, as a toast: a refusal or a failed load is thrown with why. */
const said = {
    onSuccess: (result: PluginActionResponse) => toast(result.message),
    onError: toastError,
};

/** What a link action came to, as a toast: a refusal is thrown with why. */
const sourceSaid = {
    onSuccess: (result: PluginSourceActionResponse) => toast(result.message),
    onError: toastError,
};

/** A list of names or numbers, or a dash for none. */
const Items = ({ items }: { items: (string | number)[] }) =>
    items.length === 0
        ? <span className="text-muted">none</span>
        : <span className="flex flex-wrap gap-1.5">{items.map(item => <code key={item} className="rounded bg-subtle px-1.5 py-0.5 text-xs">{item}</code>)}</span>;

/** What clients report, in words. */
const ISSUE_LABELS: Record<string, string> = {
    'module.refused': 'module refused',
    'module.failed': 'module threw',
    'patch.unmatched': 'patch matched nothing',
    'patch.conflict': 'patch clash',
    'patch.ineffective': 'patch changes nothing',
    'patch.applied': 'patch applied',
};

/**
 * The extension inspector's tabs on an open plugin: everything it contributes by kind, with the
 * names another live plugin registers too; what players' clients report of its client half; and,
 * for one with a `content/` folder or rows the hotel holds of it, that content.
 */
const PluginInspector = ({ plugin, canInstall }: { plugin: Plugin; canInstall: boolean }) => {
    const pluginKey = plugin.key;
    const [ tab, setTab ] = useState('contributions');
    const contributions = usePluginContributions(pluginKey);
    const content = usePluginContent(pluginKey).data;
    const held = content?.ledger.sections.reduce((sum, section) => sum + section.items.length, 0) ?? 0;
    const hasContent = !!content && (content.brings.length > 0 || content.ledger.sections.length > 0);
    const data = contributions.data;
    const kinds = new Map<string, { name: string; detail: string | null }[]>();

    for (const item of data?.items ?? []) kinds.set(item.kind, [ ...(kinds.get(item.kind) ?? []), item ]);

    const problems = (data?.clientIssues ?? []).filter(issue => issue.kind !== 'patch.applied').length;

    return (
        <div className="flex flex-col gap-2">
            <Tabs
                value={tab}
                onChange={setTab}
                label="Inspector"
                tabs={[
                    { value: 'contributions', label: 'Contributions', count: data?.items.length, title: 'What its last load registered' },
                    { value: 'clients', label: 'Client reports', count: problems || undefined, title: 'What players\' clients report of its client half' },
                    ...(hasContent ? [ { value: 'content', label: 'Content', count: held || undefined, title: 'What the hotel holds of its content folder' } ] : []),
                ]}
            />
            {tab !== 'content' && contributions.isLoading && <Loading />}
            {tab !== 'content' && contributions.error && <ErrorNotice error={contributions.error} />}
            {content && tab === 'content' && <PluginContentTab plugin={plugin} status={content} canInstall={canInstall} />}
            {data && tab === 'contributions' && (
                <div className="flex flex-col gap-2 text-xs">
                    {data.conflicts.map(conflict => <WarningNotice key={conflict}>{conflict}</WarningNotice>)}
                    {kinds.size === 0
                        ? <span className="text-muted">It registers nothing{data.state === 'failed' ? ' (its load failed before anything was registered)' : data.state === 'rejected' ? ' (it was refused before it loaded)' : ''}.</span>
                        : (
                                <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[9rem_1fr]">
                                    {[ ...kinds ].map(([ kind, items ]) => (
                                        <div key={kind} className="contents">
                                            <dt className={cx('text-muted', kind === 'override' && 'font-medium text-warn')}>{kind}</dt>
                                            <dd className="flex flex-wrap gap-1.5">
                                                {items.map(item => (
                                                    <code key={`${item.name} ${item.detail ?? ''}`} className="rounded bg-subtle px-1.5 py-0.5" title={item.detail ?? undefined}>
                                                        {item.name}
                                                        {item.detail && <span className="ml-1 text-muted">{item.detail}</span>}
                                                    </code>
                                                ))}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                </div>
            )}
            {data && tab === 'clients' && (
                data.clientIssues.length === 0
                    ? <span className="text-xs text-muted">No client has reported anything since the server started.</span>
                    : (
                            <ul className="flex flex-col gap-1.5 text-xs">
                                {data.clientIssues.map(issue => (
                                    <li key={`${issue.kind} ${issue.subject} ${issue.message}`} className="flex flex-col gap-0.5">
                                        <span className="flex flex-wrap items-center gap-2">
                                            <Badge tone={issue.kind === 'patch.applied' ? 'green' : (issue.kind === 'patch.conflict' || issue.kind === 'patch.ineffective') ? 'amber' : 'red'}>{ISSUE_LABELS[issue.kind] ?? issue.kind}</Badge>
                                            <code className="break-all">{issue.subject}</code>
                                            <span className="text-muted" title={formatDateTime(issue.lastReportedUtc)}>{plural(issue.clients, 'player')}, {fromNow(issue.lastReportedUtc)}</span>
                                        </span>
                                        <span className="break-words">{issue.message}</span>
                                    </li>
                                ))}
                            </ul>
                        )
            )}
        </div>
    );
};

/** The nodes the page's actions need, by name: no wildcard grants install or uninstall. */
const MANAGE = 'admin.plugins.manage';
const INSTALL = 'admin.plugins.install';
const UNINSTALL = 'admin.plugins.uninstall';

/**
 * An action the staff member may not take yet, greyed out rather than hidden, saying on hover what
 * it needs; the notice under the header says where to grant it.
 */
const NeedsNode = ({ icon, label, need }: { icon: ReactNode; label: string; need: string }) => (
    <span title={need} className="inline-flex">
        <Button variant="ghost" icon={icon} disabled aria-label={`${label}: ${need}`}>
            {label}
        </Button>
    </span>
);

/**
 * What the page's greyed-out actions need, and where to grant it: the signed-in staff member's own
 * page under Access, whose Nodes section sets a node by name, or `:perm user` in the Console.
 */
const MissingNodes = ({ canManage, canInstall, canUninstall, uploadEnabled }: { canManage: boolean; canInstall: boolean; canUninstall: boolean; uploadEnabled: boolean }) => {
    const me = useMe().data;
    const missing = [ !canManage && MANAGE, !canInstall && INSTALL, !canUninstall && UNINSTALL ].filter((node): node is string => !!node);

    if (missing.length === 0) return null;

    return (
        <WarningNotice>
            <span className="flex flex-col gap-1" data-testid="plugins-missing-nodes">
                <span>
                    {!canManage && <>Installing, reloading and turning plugins off need <code>{MANAGE}</code>. </>}
                    {canManage && !canInstall && <>{uploadEnabled ? 'You can install a data plugin: a theme, texts, patches and images, no C# source. ' : ''}A package with code, Link from GitHub and Update need <code>{INSTALL}</code>. </>}
                    {!canUninstall && <>Uninstall needs <code>{UNINSTALL}</code>. </>}
                    {missing.some(node => node !== MANAGE) && 'No wildcard grants those: each is given by its name.'}
                </span>
                <span>
                    {'Grant '}
                    {missing.length === 1 ? 'it' : 'them'}
                    {' under '}
                    {me
                        ? <Link to={`/permissions/players/${me.id}`} className="font-medium underline">{`Access > Players > ${me.name} > Nodes`}</Link>
                        : 'Access > Players > you > Nodes'}
                    {', or in the Console with '}
                    <code>{`:perm user ${me?.name ?? '<you>'} set ${missing[0]}`}</code>
                    .
                </span>
            </span>
        </WarningNotice>
    );
};

/** A plugin open: its manifest, what it added, why it failed, and what may be done with it. */
const PluginDetail = ({ plugin, source, canManage, canRollback, canUninstall }: { plugin: Plugin; source: PluginSource | undefined; canManage: boolean; canRollback: boolean; canUninstall: boolean }) => {
    const [ uninstalling, setUninstalling ] = useState(false);
    const [ rollingBack, setRollingBack ] = useState<string | null>(null);
    const reload = useReloadPlugin();
    const setEnabled = useSetPluginEnabled();
    const rollback = useRollbackPlugin();
    const busy = reload.isPending || setEnabled.isPending || rollback.isPending;
    const known = plugin.name !== null;

    return (
        <div className="flex flex-col gap-3">
            {plugin.error && <ErrorNotice error={new Error(plugin.error)} />}
            {plugin.waitingVersion && (
                <WarningNotice>
                    {`It requires a restart to run new code: ${plugin.waitingVersion} starts when the server restarts${plugin.state === 'loaded' ? `, and ${plugin.version} runs until then` : ''}.`}
                </WarningNotice>
            )}
            <dl className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-[9rem_1fr]">
                <dt className="text-muted">Key</dt>
                <dd className="font-mono break-all">{plugin.key}</dd>
                {known && (
                    <>
                        <dt className="text-muted">Author</dt>
                        <dd>{plugin.author}</dd>
                    </>
                )}
                <dt className="text-muted">Folder</dt>
                <dd className="font-mono break-all">{plugin.folder}{plugin.dev && <span className="ml-2 text-muted">(development path)</span>}</dd>
                {known && (
                    <>
                        <dt className="text-muted">Depends on</dt>
                        <dd><Items items={plugin.dependencies} /></dd>
                        <dt className="text-muted">Capabilities</dt>
                        <dd><Items items={plugin.capabilities} /></dd>
                        <dt className="text-muted">Incoming headers</dt>
                        <dd><Items items={plugin.incomingHeaders} /></dd>
                        <dt className="text-muted">Outgoing headers</dt>
                        <dd><Items items={plugin.outgoingHeaders} /></dd>
                        <dt className="text-muted">Migrations</dt>
                        <dd><Items items={plugin.migrations} /></dd>
                    </>
                )}
                {plugin.loadedAtUtc && (
                    <>
                        <dt className="text-muted">Loaded</dt>
                        <dd><Ago at={plugin.loadedAtUtc} /></dd>
                    </>
                )}
                {source && (
                    <>
                        <dt className="text-muted">From</dt>
                        <dd className="font-mono break-all">{source.repository}{source.installedTag && ` ${source.installedTag}`}</dd>
                    </>
                )}
                {known && (
                    <>
                        <dt className="text-muted">Earlier versions</dt>
                        <dd>
                            {plugin.versions.length === 0
                                ? <span className="text-muted">none kept</span>
                                : (
                                        <span className="flex flex-wrap items-center gap-1.5">
                                            {plugin.versions.map(version => (
                                                <span key={version} className="inline-flex items-center gap-1">
                                                    <code className="rounded bg-subtle px-1.5 py-0.5 text-xs">{version}</code>
                                                    {canRollback && (
                                                        <Button
                                                            variant="ghost"
                                                            icon={<History />}
                                                            disabled={busy}
                                                            aria-label={`Roll back to ${version}`}
                                                            onClick={() => setRollingBack(version)}
                                                        >
                                                            Roll back
                                                        </Button>
                                                    )}
                                                </span>
                                            ))}
                                        </span>
                                    )}
                        </dd>
                    </>
                )}
            </dl>
            {canManage && known && (
                <div className="flex flex-wrap items-center gap-2">
                    {plugin.state !== 'disabled' && (
                        <Button variant="secondary" icon={<RefreshCw />} disabled={busy} onClick={() => reload.mutate(plugin.key, said)}>
                            Reload
                        </Button>
                    )}
                    {plugin.state === 'disabled'
                        ? (
                                <Button icon={<Power />} disabled={busy} onClick={() => setEnabled.mutate({ key: plugin.key, enabled: true }, said)}>
                                    Turn on
                                </Button>
                            )
                        : (
                                <Button
                                    variant="ghost"
                                    icon={<PowerOff />}
                                    disabled={busy}
                                    onClick={() => ask(
                                        { title: `Turn ${plugin.name} off?`, body: 'It is unloaded now, and stays off after a restart until it is turned on here.', confirm: 'Turn off' },
                                        () => setEnabled.mutate({ key: plugin.key, enabled: false }, said),
                                    )}
                                >
                                    Turn off
                                </Button>
                            )}
                    <Link to={`/appearance/studio?${new URLSearchParams({ tab: 'settings', theme: plugin.key })}`} className="inline-flex items-center gap-1 px-2 text-sm text-accent hover:underline">
                        <Palette className="size-4" />
                        Theme
                    </Link>
                    <Link to={`/gamedata/texts?plugin=${encodeURIComponent(plugin.key)}`} className="inline-flex items-center gap-1 px-2 text-sm text-accent hover:underline">
                        Phrases
                    </Link>
                    {!plugin.dev && (canUninstall
                        ? (
                                <Button variant="danger-ghost" icon={<Trash2 />} disabled={busy} onClick={() => setUninstalling(true)}>
                                    Uninstall
                                </Button>
                            )
                        : <NeedsNode icon={<Trash2 />} label="Uninstall" need={`Needs ${UNINSTALL}`} />)}
                </div>
            )}
            {known && <PluginInspector plugin={plugin} canInstall={canRollback} />}
            {uninstalling && <PluginUninstall pluginKey={plugin.key} onClose={() => setUninstalling(false)} />}
            {rollingBack && (
                <ContentPlanDialog
                    title={`Roll ${plugin.name} back to ${rollingBack}?`}
                    note={`${plugin.version} is replaced and kept, to go forward again.${source?.autoUpdate ? ' Updating on its own leaves this release alone; a newer one is taken.' : ''}`}
                    confirm="Roll back"
                    icon={<History />}
                    plan={choices => planPluginRollback(plugin.key, rollingBack, choices)}
                    run={choices => rollback.mutateAsync({ key: plugin.key, version: rollingBack, choices })}
                    onClose={() => setRollingBack(null)}
                />
            )}
        </div>
    );
};

/**
 * Installs a zip chosen from disk, after its plan: whether the server takes it, and what becomes
 * of each item of its content. Without `admin.plugins.install` only a data plugin goes in, and its
 * content needs the node of each kind it brings: the plan says why the server refuses one.
 */
const InstallButton = ({ maxBytes, code }: { maxBytes: number; code: boolean }) => {
    const install = useInstallPlugin();
    const [ file, setFile ] = useState<File | null>(null);

    return (
        <>
            <FileButton accept=".zip,application/zip" icon={<Upload />} busy={install.isPending} onFile={setFile}>
                Install
            </FileButton>
            {file && (
                <ContentPlanDialog
                    title={`Install ${file.name}?`}
                    note={`${code ? 'A plugin is server code: it runs with the hotel\'s own access.' : `Only a data plugin installs without ${INSTALL}: a theme, texts, patches, images and content, no C# source.`} One with the same key is replaced. Up to ${Math.floor(maxBytes / (1024 * 1024))} MB.`}
                    confirm="Install"
                    icon={<Upload />}
                    plan={choices => planPluginInstall(file, choices)}
                    run={choices => install.mutateAsync({ file, choices })}
                    onClose={() => setFile(null)}
                />
            )}
        </>
    );
};

/** One linked repository: what it follows, what is installed from it and what GitHub offers. */
const SourceRow = ({ source, canManage, canInstall, onEdit }: { source: PluginSource; canManage: boolean; canInstall: boolean; onEdit: () => void }) => {
    const check = useCheckPluginSource();
    const update = useUpdatePluginSource();
    const unlink = useRemovePluginSource();
    const busy = check.isPending || update.isPending || unlink.isPending;

    return (
        <li className="flex flex-col gap-2 px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono text-sm font-medium break-all">{source.repository}</span>
                <span className="text-xs text-muted">{source.follow === 'tag' ? `tag ${source.tag}` : 'newest release'}</span>
                {source.hasToken && <Badge>token set</Badge>}
                {source.autoUpdate && <Badge>updates on its own</Badge>}
                {source.updateAvailable && !source.error && <Badge tone="accent">update available: {source.latestTag}</Badge>}
                {source.error && <Badge tone="red">failed</Badge>}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <span>Installed: <span className="font-mono">{source.installedTag ?? (source.installedVersion ? `version ${source.installedVersion}` : 'nothing yet')}</span>{source.key && <span className="font-mono"> ({source.key})</span>}</span>
                {source.latestTag && (
                    <span>
                        Newest:
                        {' '}
                        {source.latestUrl
                            ? <a href={source.latestUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-accent hover:underline">{source.latestTag}<ExternalLink className="size-3" /></a>
                            : <span className="font-mono">{source.latestTag}</span>}
                        {source.latestPublishedAtUtc && <>, published <Ago at={source.latestPublishedAtUtc} /></>}
                    </span>
                )}
                {source.checkedAtUtc && <span>Checked <Ago at={source.checkedAtUtc} /></span>}
            </div>
            {source.error && <ErrorNotice error={new Error(source.error)} />}
            {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                    {canInstall && source.updateAvailable && (
                        <Button
                            icon={<Download />}
                            disabled={busy}
                            onClick={() => ask(
                                { title: `Install ${source.latestTag} from ${source.repository}?`, body: 'A plugin is server code: it runs with the hotel\'s own access. The version installed now is kept to roll back to, and put back if the new one does not load.', confirm: 'Update' },
                                () => update.mutate(source.id, sourceSaid),
                            )}
                        >
                            Update
                        </Button>
                    )}
                    <Button variant="secondary" icon={<RefreshCw />} disabled={busy} onClick={() => check.mutate(source.id, sourceSaid)}>
                        Check now
                    </Button>
                    {canInstall && (
                        <Button variant="ghost" icon={<Pencil />} disabled={busy} onClick={onEdit}>
                            Edit
                        </Button>
                    )}
                    <Button
                        variant="ghost"
                        icon={<Unlink />}
                        disabled={busy}
                        onClick={() => ask(
                            { title: `Unlink ${source.repository}?`, body: 'It is no longer checked for updates. Its plugin stays installed.', confirm: 'Unlink' },
                            () => unlink.mutate(source.id, sourceSaid),
                        )}
                    >
                        Unlink
                    </Button>
                </div>
            )}
        </li>
    );
};

/**
 * The server's plugins: each one's manifest, whether it loaded and why not, and the capabilities,
 * packet headers and migrations it added. Staff who manage them reload one, scan the folders
 * again, turn one off or on and install a data plugin; a package with code needs its own node,
 * uninstalling one (keeping or deleting its data) its own node too, and installing the server's
 * leave. An install shows its plan first, and a plugin that brings content (a pack) shows what
 * the hotel holds of it; Make a pack puts the hotel's own data into one for another hotel. An
 * action the staff member may not take is greyed out, saying what it needs.
 * Every action is in the command log.
 */
export const PluginsPage = () => {
    const { data, error } = usePlugins();
    const rescan = useRescanPlugins();
    const checkAll = useCheckPluginSource();
    const [ open, setOpen ] = useState<string | null>(null);
    const [ editing, setEditing ] = useState<PluginSource | 'new' | null>(null);
    const [ packing, setPacking ] = useState(false);
    const loaded = data?.plugins.filter(plugin => plugin.state === 'loaded').length ?? 0;
    const waiting = data?.plugins.filter(plugin => plugin.waitingVersion) ?? [];
    const canLink = !!data?.canInstall && data.uploadEnabled;
    const canUpload = !!data?.canManage && data.uploadEnabled;
    const uploadOff = 'Installing from the panel is off (Turbo:Plugin:UploadEnabled)';
    const sourceOf = (key: string) => data?.sources.find(source => source.key?.toLowerCase() === key.toLowerCase());
    const tabs = useHubTabs('plugins');

    return (
        <>
            <PageHeader title="Plugins" tabs={tabs}>
                {data?.canManage && (
                    <Button variant="secondary" icon={<ScanSearch />} disabled={rescan.isPending} onClick={() => rescan.mutate(undefined, said)}>
                        Rescan
                    </Button>
                )}
                {/* Themes, style properties, windows, patches, images and texts are all under Appearance. */}
                <ButtonLink to="/appearance/studio" icon={<Palette />}>Appearance</ButtonLink>
                {data?.canManage && (
                    <Button variant="secondary" icon={<Package />} title="Put the hotel's own data into a plugin another hotel installs" onClick={() => setPacking(true)}>
                        Make a pack
                    </Button>
                )}
                {data && (canLink
                    ? (
                            <Button variant="secondary" icon={<Link2 />} onClick={() => setEditing('new')}>
                                Link from GitHub
                            </Button>
                        )
                    : <NeedsNode icon={<Link2 />} label="Link from GitHub" need={data.uploadEnabled ? `Needs ${INSTALL}` : uploadOff} />)}
                {data && (canUpload
                    ? <InstallButton maxBytes={data.maxUploadBytes} code={data.canInstall} />
                    : <NeedsNode icon={<Upload />} label="Install" need={data.uploadEnabled ? `Needs ${MANAGE}` : uploadOff} />)}
            </PageHeader>
            <PageBody>
                {error && <ErrorNotice error={error} />}
                {!data && !error && <Loading />}
                {data && !data.uploadEnabled && (
                    <WarningNotice>Installing plugins from the panel is off. The server allows it with Turbo:Plugin:UploadEnabled.</WarningNotice>
                )}
                {data && <MissingNodes canManage={data.canManage} canInstall={data.canInstall} canUninstall={data.canUninstall} uploadEnabled={data.uploadEnabled} />}
                {waiting.length > 0 && (
                    <WarningNotice>
                        <div className="flex flex-col gap-3" data-testid="plugins-waiting">
                            <span>{`${waiting.map(plugin => `${plugin.name} ${plugin.waitingVersion}`).join(', ')} ${waiting.length === 1 ? 'starts' : 'start'} when the server restarts.`}</span>
                            <RestartServer compact />
                        </div>
                    </WarningNotice>
                )}
                {data?.job && <JobPanel job={data.job} canManage={data.canManage} compact={data.job.status !== 'running'} />}
                {data && (data.sources.length > 0 || canLink) && (
                    <Panel
                        title="Linked from GitHub"
                        description={data.checkMinutes > 0 ? `Checked for a new release every ${data.checkMinutes === 1 ? 'minute' : `${data.checkMinutes.toLocaleString()} minutes`}.` : 'Checked only when asked (Turbo:Plugin:UpdateCheckMinutes is 0).'}
                        actions={data.canManage && data.sources.length > 0 && (
                            <Button variant="secondary" icon={<RefreshCw />} disabled={checkAll.isPending} onClick={() => checkAll.mutate(null, sourceSaid)}>
                                Check all
                            </Button>
                        )}
                        className="overflow-clip"
                    >
                        {data.sources.length === 0 && <EmptyState>No repository is linked. Link one to install its plugin from its releases and keep it up to date.</EmptyState>}
                        <ul className="divide-y divide-line">
                            {data.sources.map(source => (
                                <SourceRow key={source.id} source={source} canManage={data.canManage} canInstall={canLink} onEdit={() => setEditing(source)} />
                            ))}
                        </ul>
                    </Panel>
                )}
                {editing && data && (
                    <PluginSourceForm source={editing === 'new' ? null : editing} allowed={data.allowedSources} onClose={() => setEditing(null)} />
                )}
                {packing && <PackageDialog pluginKey="hotel" pack open onClose={() => setPacking(false)} />}
                {data && (
                    <Panel title="Plugins" description={`${data.plugins.length.toLocaleString()} found, ${loaded.toLocaleString()} loaded.`} className="overflow-clip">
                        {data.plugins.length === 0 && <EmptyState>No plugin is in the plugin folders.</EmptyState>}
                        <ul className="divide-y divide-line">
                            {data.plugins.map(plugin => (
                                <OpenRow
                                    key={`${plugin.folder}|${plugin.key}`}
                                    open={open === plugin.key}
                                    onToggle={() => setOpen(open === plugin.key ? null : plugin.key)}
                                    summary={(
                                        <div className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(12rem,20rem)_1fr_auto]">
                                            <span className="flex min-w-0 items-baseline gap-2">
                                                <span className="truncate font-medium">{plugin.name ?? plugin.folder}</span>
                                                {plugin.version && <span className="font-mono text-xs text-muted">{plugin.version}</span>}
                                            </span>
                                            <span className="truncate font-mono text-xs text-muted">{plugin.key}</span>
                                            <span className="flex flex-wrap gap-1.5 sm:justify-end">
                                                {sourceOf(plugin.key)?.updateAvailable && <Badge tone="accent">update available</Badge>}
                                                {plugin.dev && <Badge>dev</Badge>}
                                                {plugin.waitingVersion && <Badge tone="amber">waits for a restart</Badge>}
                                                <Badge tone={PLUGIN_STATES[plugin.state].tone}>{PLUGIN_STATES[plugin.state].label}</Badge>
                                            </span>
                                        </div>
                                    )}
                                >
                                    <PluginDetail plugin={plugin} source={sourceOf(plugin.key)} canManage={data.canManage} canRollback={canUpload} canUninstall={data.canUninstall} />
                                </OpenRow>
                            ))}
                        </ul>
                    </Panel>
                )}
            </PageBody>
        </>
    );
};
