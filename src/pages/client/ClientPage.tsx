import { Plus } from 'lucide-react';
import { useState } from 'react';

import { type ClientOverview, type ClientTarget, useClient } from '#/api/clientReleases';
import { Button, ErrorNotice, Loading, PageBody, PageHeader, WarningNotice } from '#/components/ui';
import { fromNow } from '#/lib/time';
import { JobPanel } from '#/pages/assets/JobPanel';

import { ImagerPanel } from './ImagerPanel';
import { ReleasePanel } from './ReleasePanel';
import { TargetsPanel } from './TargetsPanel';

/** The client and where it goes, under the last deploy. */
const ClientPanels = ({ client }: { client: ClientOverview }) => {
    const { job } = client;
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
            <ReleasePanel client={client} />
            {(client.buildImager || client.imager.wanted !== null) && <ImagerPanel client={client} />}
            <TargetsPanel client={client} editing={target} onEdit={setTarget} />
        </>
    );
};

/**
 * The client players load: the release that is live, the repository the next one is built from, the
 * imager built with it, and where it is published. Seen with `admin.settings.view`, changed with
 * `settings.manage`; choosing the repository takes `admin.client.repository` too.
 */
export const ClientPage = () => {
    const { data: client, error } = useClient();
    const live = client?.release;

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
