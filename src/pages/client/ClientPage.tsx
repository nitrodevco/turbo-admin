import { useClient } from '#/api/clientReleases';
import { ErrorNotice, Loading, PageBody, PageHeader } from '#/components/ui';
import { usePathTab } from '#/lib/tabs';
import { fromNow } from '#/lib/time';
import { JobPanel } from '#/pages/assets/JobPanel';

import { ReleasesTab } from './ReleasesTab';
import { TargetsTab } from './TargetsTab';

const TABS = [ 'releases', 'targets' ] as const;

/**
 * The client players load: the repository it is built from, its releases with the packet ids and
 * key they go live with, and where it is published. Seen with `admin.settings.view`, changed with
 * `settings.manage`; choosing the repository takes `admin.client.repository` too.
 */
export const ClientPage = () => {
    const [ tab, toTab ] = usePathTab(TABS);
    const { data: client, error } = useClient();

    if (toTab)
        return toTab;

    const live = client?.releases.find(x => x.live);

    return (
        <>
            <PageHeader
                title="Client"
                description={client && (live ? `${live.build} is live${live.publishedAt ? `, published ${fromNow(live.publishedAt)}` : ''}` : 'No release is live')}
                tabs={{
                    items: [
                        { value: 'releases', label: 'Releases', to: '/client/releases' },
                        { value: 'targets', label: 'Targets', to: '/client/targets', ...(client && client.targets.length > 0 ? { count: client.targets.length } : {}) },
                    ],
                    value: tab,
                }}
            />
            <PageBody>
                {error && <ErrorNotice error={error} />}
                {!client && !error && <Loading />}
                {client && (
                    <>
                        {/* On Releases, the last deploy however it ended, so one that failed says why; elsewhere only one running. */}
                        {client.job && (tab === 'releases' || client.job.status === 'running') && <JobPanel key={client.job.id} job={client.job} canManage={client.canManage} compact />}
                        {tab === 'releases' && <ReleasesTab client={client} />}
                        {tab === 'targets' && <TargetsTab client={client} />}
                    </>
                )}
            </PageBody>
        </>
    );
};
