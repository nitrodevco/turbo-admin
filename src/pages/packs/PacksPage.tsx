import { Package, RefreshCw, Upload } from 'lucide-react';
import { useState } from 'react';

import { type Pack, type PackSource, usePack, usePacks } from '#/api/packs';
import { OpenRow } from '#/components/RowList';
import { Ago, Badge, Button, EmptyState, ErrorNotice, FileButton, Loading, PageBody, PageHeader, Panel, WarningNotice } from '#/components/ui';
import { plural } from '#/lib/plural';

import { MakePackDialog } from './MakePackDialog';
import { PackPlanDialog } from './PackPlanDialog';
import { PackReport } from './PackReport';

/**
 * A pack open: what the hotel holds of it, section by section, and installing it again from the
 * files the server keeps, which tries what waited and can bring back what staff deleted.
 */
const PackDetail = ({ pack, canInstall, onInstall }: { pack: Pack; canInstall: boolean; onInstall: () => void }) => {
    const { data, error, isPending } = usePack(pack.key);

    return (
        <div className="flex flex-col gap-3">
            {pack.installedVersion !== pack.version && (
                <WarningNotice>
                    {pack.installedVersion === null
                        ? 'It has not been installed in full.'
                        : `It was last installed in full from ${pack.installedVersion}; the server has ${pack.version} of it.`}
                    {' '}
                    {pack.hasFiles ? 'Install it again to finish.' : 'Install its zip again to finish.'}
                </WarningNotice>
            )}
            {!pack.hasFiles && <WarningNotice>Its files are not on this server, so what waits in it stays waiting. Install its zip again to put them back.</WarningNotice>}
            <dl className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-[9rem_1fr]">
                <dt className="text-muted">Key</dt>
                <dd className="font-mono break-all">{pack.key}</dd>
                <dt className="text-muted">Author</dt>
                <dd>{pack.author}</dd>
                <dt className="text-muted">Installed</dt>
                <dd><Ago at={pack.installedAt} /></dd>
            </dl>
            {isPending && <Loading />}
            {error && <ErrorNotice error={error} />}
            {data && <PackReport report={data.ledger} empty="The hotel holds nothing of it." />}
            {canInstall && pack.hasFiles && (
                <Button variant="secondary" icon={<RefreshCw />} onClick={onInstall} className="self-start">Install again</Button>
            )}
        </div>
    );
};

/**
 * The hotel's content packs: zips of ready-made content (rooms, catalog pages, achievements,
 * texts...) installed once into the hotel's own data. Installing one shows its plan first, with
 * what staff changed beside what the pack brings; a newer version of a pack updates what it gave.
 * Make a pack puts the hotel's own data into one for another hotel. What a pack brings may need a
 * node of its own, which the server says; every install is in the command log.
 */
export const PacksPage = () => {
    const { data, error } = usePacks();
    const [ open, setOpen ] = useState<string | null>(null);
    const [ installing, setInstalling ] = useState<PackSource | null>(null);
    const [ making, setMaking ] = useState(false);

    return (
        <>
            <PageHeader title="Packs" description={data && plural(data.packs.length, 'pack')}>
                <Button variant="secondary" icon={<Package />} title="Put the hotel's own data into a pack another hotel installs" onClick={() => setMaking(true)}>Make a pack</Button>
                {data?.canInstall && (
                    <FileButton accept=".zip,application/zip" icon={<Upload />} variant="primary" title={`Up to ${Math.floor(data.maxUploadBytes / (1024 * 1024)).toLocaleString()} MB`} onFile={setInstalling}>Install</FileButton>
                )}
            </PageHeader>
            <PageBody>
                {error && <ErrorNotice error={error} />}
                {!data && !error && <Loading />}
                {data && data.packs.length === 0 && (
                    <Panel>
                        <EmptyState>No packs yet. A pack is a zip of rooms, catalog pages, achievements and other content, installed into the hotel in one go. Nothing is changed before you have seen what it would do.</EmptyState>
                    </Panel>
                )}
                {data && data.packs.length > 0 && (
                    <Panel className="overflow-clip">
                        <ul className="divide-y divide-line">
                            {data.packs.map(pack => (
                                <OpenRow
                                    key={pack.key}
                                    open={open === pack.key}
                                    onToggle={() => setOpen(open === pack.key ? null : pack.key)}
                                    summary={(
                                        <div className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(12rem,20rem)_1fr_auto]">
                                            <span className="flex min-w-0 items-baseline gap-2">
                                                <span className="truncate font-medium">{pack.name}</span>
                                                <span className="font-mono text-xs text-muted">{pack.version}</span>
                                            </span>
                                            <span className="truncate text-xs text-muted">{plural(pack.held, 'item')} in the hotel</span>
                                            <span className="flex flex-wrap gap-1.5 sm:justify-end">
                                                {pack.installedVersion !== pack.version && <Badge tone="red">not finished</Badge>}
                                                {pack.waiting > 0 && <Badge tone="amber">{pack.waiting.toLocaleString()} waiting</Badge>}
                                                {pack.refused > 0 && <Badge tone="red">{pack.refused.toLocaleString()} refused</Badge>}
                                                {pack.removed > 0 && <Badge>{pack.removed.toLocaleString()} deleted by staff</Badge>}
                                            </span>
                                        </div>
                                    )}
                                >
                                    <PackDetail pack={pack} canInstall={data.canInstall} onInstall={() => setInstalling(pack)} />
                                </OpenRow>
                            ))}
                        </ul>
                    </Panel>
                )}
                {installing && <PackPlanDialog source={installing} onClose={() => setInstalling(null)} />}
                {making && <MakePackDialog onClose={() => setMaking(false)} />}
            </PageBody>
        </>
    );
};
