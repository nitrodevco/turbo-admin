import { Plus } from 'lucide-react';
import { useState } from 'react';

import { type ClientOverview, type ClientTarget, useClient } from '#/api/clientReleases';
import { Button, ErrorNotice, Loading, PageBody, PageHeader, WarningNotice } from '#/components/ui';
import { fromNow } from '#/lib/time';
import { JobPanel } from '#/pages/assets/JobPanel';

import { BuildDialog } from './BuildDialog';
import type { BuiltCommit } from './publishing';
import { ReleasesPanel } from './ReleasesPanel';
import { RepositoryPanel } from './RepositoryPanel';
import { TargetsPanel } from './TargetsPanel';

/** From where the client is built to where it goes, top to bottom, under the last deploy. */
const ClientPanels = ({ client }: { client: ClientOverview }) => {
    const { repository, job } = client;
    const [ building, setBuilding ] = useState<{ commit: BuiltCommit | null } | null>(null);
    const [ target, setTarget ] = useState<ClientTarget | 'new' | null>(null);

    return (
        <>
            {/* The last one stays however it ended, so one that failed says why. */}
            {job && <JobPanel key={job.id} job={job} canManage={client.canManage} compact />}
            {client.canManage && client.targets.length === 0 && (
                <WarningNotice>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                        The client has nowhere to go yet. Add the folder or the web host players load it from.
                        <Button variant="secondary" icon={<Plus />} small onClick={() => setTarget('new')}>Add a target</Button>
                    </span>
                </WarningNotice>
            )}
            <RepositoryPanel client={client} onBuild={() => setBuilding({ commit: null })} />
            <ReleasesPanel client={client} onBuildAgain={commit => setBuilding({ commit })} />
            <TargetsPanel client={client} editing={target} onEdit={setTarget} />
            {building && repository && <BuildDialog repository={repository} client={client} commit={building.commit} onClose={() => setBuilding(null)} />}
        </>
    );
};

/**
 * The client players load: the repository it is built from, its releases with the packet ids and
 * key they go live with, and where it is published. Seen with `admin.settings.view`, changed with
 * `settings.manage`; choosing the repository takes `admin.client.repository` too.
 */
export const ClientPage = () => {
    const { data: client, error } = useClient();
    const live = client?.releases.find(x => x.live);

    return (
        <>
            <PageHeader title="Client" description={client && (live ? `${live.build} is live, published ${fromNow(live.publishedAt)}` : 'No release is live')} />
            <PageBody>
                {error && <ErrorNotice error={error} />}
                {!client && !error && <Loading />}
                {client && <ClientPanels client={client} />}
            </PageBody>
        </>
    );
};
