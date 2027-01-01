import { Hammer, Plus, Rocket } from 'lucide-react';
import { useState } from 'react';

import { type ClientOverview, type ClientRelease, usePublishAgain } from '#/api/clientReleases';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { Ago, Badge, Button, ButtonLink, EmptyState, ErrorNotice, Panel, WarningNotice } from '#/components/ui';
import { formatBytes } from '#/lib/format';

import { BuildDialog } from './BuildDialog';
import { NewPacketIdsNotice } from './NewPacketIdsNotice';
import { type BuiltCommit, canBuildAgain, targetsOf } from './publishing';
import { RepositoryPanel } from './RepositoryPanel';

/** Asks before the live release is published again, as it may disconnect everyone. */
const PublishAgainDialog = ({ release, client, onClose }: { release: ClientRelease; client: ClientOverview; onClose: () => void }) => {
    const publish = usePublishAgain();

    return (
        <Modal open onClose={onClose} title={`Publish ${release.build} again`} className="sm:h-fit! sm:max-w-lg">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    publish.mutate(undefined, { onSuccess: onClose });
                }}
            >
                <p className="text-sm">{`It goes to ${targetsOf(client)}, without being built again.`}</p>
                <NewPacketIdsNotice client={client} />
                {publish.error && <ErrorNotice error={publish.error} />}
                <ModalActions>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Rocket />} disabled={publish.isPending}>Publish again</Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};

const CAME = { upload: 'uploaded', build: 'sent by a build', repository: 'built' } satisfies Record<ClientRelease['source'], string>;

interface ReleaseRowProps {
    release: ClientRelease;
    client: ClientOverview;
    busy: boolean;
    onPublishAgain: () => void;
    onBuildAgain: () => void;
}

const ReleaseRow = ({ release, client, busy, onPublishAgain, onBuildAgain }: ReleaseRowProps) => {
    const noTarget = client.targets.length === 0 ? 'Add a target first' : undefined;

    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-[1_1_16rem]">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 truncate font-mono text-sm font-medium">{release.build}</span>
                    {release.commitTitle && <span className="min-w-0 truncate text-sm" title={release.commitTitle}>{release.commitTitle}</span>}
                    {release.live && <Badge tone="green">live</Badge>}
                    {release.live && release.encrypted && <Badge>encrypted</Badge>}
                    {release.problem && <Badge tone="red">does not fit this server</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-muted">
                    {'Published '}
                    <Ago at={release.publishedAt} />
                    {`, ${CAME[release.source]}`}
                    {release.branch && ` from ${release.branch}`}
                    {release.playerName && ` by ${release.playerName}`}
                    {`, ${formatBytes(release.size)}`}
                </p>
                {release.revision && (
                    <p className="mt-0.5 text-xs text-muted">
                        {'Packet ids '}
                        <span className="font-mono">{release.revision}</span>
                    </p>
                )}
                {release.problem && <p className="mt-1 text-xs text-bad">{release.problem}</p>}
            </div>
            {client.canManage && (
                <div className="flex shrink-0 items-center gap-1">
                    {release.live && (
                        <Button variant="secondary" icon={<Rocket />} disabled={busy || !!noTarget || release.problem !== null} title={noTarget} onClick={onPublishAgain}>
                            Publish again
                        </Button>
                    )}
                    {canBuildAgain(release, client.repository) && (
                        <Button variant="secondary" icon={<Hammer />} disabled={busy || !!noTarget || client.buildProblem !== null} title={client.buildProblem ?? noTarget} onClick={onBuildAgain}>
                            Build again
                        </Button>
                    )}
                </div>
            )}
        </li>
    );
};

/**
 * Making a release from the client's repository, from its newest commit or a chosen one, and the
 * last releases that went live.
 */
export const ReleasesTab = ({ client }: { client: ClientOverview }) => {
    const { repository } = client;
    const [ publishing, setPublishing ] = useState<ClientRelease | null>(null);
    const [ building, setBuilding ] = useState<{ commit: BuiltCommit | null } | null>(null);
    const busy = client.job?.status === 'running';

    return (
        <>
            {client.canManage && client.targets.length === 0 && (
                <WarningNotice>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                        The client has nowhere to go yet. Add the folder or the web host players load it from.
                        <ButtonLink to="/client/targets" icon={<Plus />} small>Add a target</ButtonLink>
                    </span>
                </WarningNotice>
            )}
            <RepositoryPanel client={client} onBuild={() => setBuilding({ commit: null })} />
            <Panel title="Releases" description="The last clients that were published, newest first. Only the live one's files are kept: an earlier one is built from its commit again.">
                {client.releases.length === 0 && <EmptyState>No releases yet. Build one from the repository above.</EmptyState>}
                {client.releases.length > 0 && (
                    <ul className="divide-y divide-line">
                        {client.releases.map(release => (
                            <ReleaseRow
                                key={release.id}
                                release={release}
                                client={client}
                                busy={busy}
                                onPublishAgain={() => setPublishing(release)}
                                onBuildAgain={() => setBuilding({ commit: { name: release.build, title: release.commitTitle ?? '' } })}
                            />
                        ))}
                    </ul>
                )}
            </Panel>
            {publishing && <PublishAgainDialog release={publishing} client={client} onClose={() => setPublishing(null)} />}
            {building && repository && <BuildDialog repository={repository} client={client} commit={building.commit} onClose={() => setBuilding(null)} />}
        </>
    );
};
