import { Hammer, Plus, Rocket, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { type ClientOverview, type ClientRelease, useDeleteRelease, useDeployClient } from '#/api/clientReleases';
import { ask } from '#/components/confirm';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Ago, Badge, Button, ButtonLink, EmptyState, ErrorNotice, IconButton, Panel, WarningNotice } from '#/components/ui';
import { formatBytes } from '#/lib/format';

import { BuildDialog } from './BuildDialog';
import { type BuiltCommit, canBuildAgain, targetsOf } from './publishing';
import { RepositoryPanel } from './RepositoryPanel';
import { ShuffleChoice } from './ShuffleChoice';

/** Asks how a release goes live: with new packet ids or with the ones spoken now. */
const DeployDialog = ({ release, client, onClose }: { release: ClientRelease; client: ClientOverview; onClose: () => void }) => {
    const [ shuffle, setShuffle ] = useState(client.shuffleOnRelease);
    const deploy = useDeployClient();

    return (
        <Modal open onClose={onClose} title={release.live ? `Publish ${release.build} again` : `Deploy ${release.build}`} className="sm:h-fit! sm:max-w-lg">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    deploy.mutate({ releaseId: release.id, shuffle }, { onSuccess: onClose });
                }}
            >
                <p className="text-sm">{`It goes to ${targetsOf(client)}.`}</p>
                <ShuffleChoice client={client} shuffle={shuffle} onChange={setShuffle} />
                {deploy.error && <ErrorNotice error={deploy.error} />}
                <ModalActions>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Rocket />} disabled={deploy.isPending}>{release.live ? 'Publish again' : 'Deploy'}</Button>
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
    onDeploy: () => void;
    onBuildAgain: () => void;
}

const ReleaseRow = ({ release, client, busy, onDeploy, onBuildAgain }: ReleaseRowProps) => {
    const remove = useDeleteRelease();
    const waits = release.publishedAt === null;
    const noTarget = client.targets.length === 0 ? 'Add a target first' : undefined;

    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-[1_1_16rem]">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 truncate font-mono text-sm font-medium">{release.build}</span>
                    {release.commitTitle && <span className="min-w-0 truncate text-sm" title={release.commitTitle}>{release.commitTitle}</span>}
                    {release.live && <Badge tone="green">live</Badge>}
                    {release.live && release.encrypted && <Badge>encrypted</Badge>}
                    {waits && <Badge tone="amber">waiting</Badge>}
                    {release.problem && <Badge tone="red">does not fit this server</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-muted">
                    {waits ? 'Came ' : 'Published '}
                    <Ago at={release.publishedAt ?? release.createdAt} />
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
                    {(release.live || waits) && (
                        <Button variant={waits ? 'primary' : 'secondary'} icon={<Rocket />} disabled={busy || !!noTarget || release.problem !== null} title={noTarget} onClick={onDeploy}>
                            {waits ? 'Deploy' : 'Publish again'}
                        </Button>
                    )}
                    {canBuildAgain(release, client.repository) && (
                        <Button variant="secondary" icon={<Hammer />} disabled={busy || !!noTarget || client.buildProblem !== null} title={client.buildProblem ?? noTarget} onClick={onBuildAgain}>
                            Build again
                        </Button>
                    )}
                    {waits && (
                        <IconButton
                            label="Delete"
                            tone="bad"
                            icon={<Trash2 />}
                            disabled={busy || remove.isPending}
                            onClick={() => ask(
                                `Delete ${release.build}? It can't be deployed any more unless it is sent again.`,
                                () => remove.mutate(release.id, { onSuccess: () => toast(`Deleted ${release.build}.`), onError: toastError }),
                            )}
                        />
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
    const [ deploying, setDeploying ] = useState<ClientRelease | null>(null);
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
                                onDeploy={() => setDeploying(release)}
                                onBuildAgain={() => setBuilding({ commit: { name: release.build, title: release.commitTitle ?? '' } })}
                            />
                        ))}
                    </ul>
                )}
            </Panel>
            {deploying && <DeployDialog release={deploying} client={client} onClose={() => setDeploying(null)} />}
            {building && repository && <BuildDialog repository={repository} client={client} commit={building.commit} onClose={() => setBuilding(null)} />}
        </>
    );
};
