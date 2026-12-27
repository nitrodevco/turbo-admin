import { Plus, Rocket, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';

import { type ClientOverview, type ClientRelease, useDeleteRelease, useDeployClient, useUploadRelease } from '#/api/clientReleases';
import { ask } from '#/components/confirm';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Ago, Badge, Button, ButtonLink, Checkbox, EmptyState, ErrorNotice, FileButton, IconButton, Panel, WarningNotice } from '#/components/ui';
import { formatBytes } from '#/lib/format';
import { plural } from '#/lib/plural';

/** Asks how a release goes live: with new packet ids or with the ones spoken now. */
const DeployDialog = ({ release, client, onClose }: { release: ClientRelease; client: ClientOverview; onClose: () => void }) => {
    const [ shuffle, setShuffle ] = useState(client.shuffleOnRelease);
    const deploy = useDeployClient();
    const changes = shuffle || client.pendingRevision !== null;

    return (
        <Modal open onClose={onClose} title={release.live ? `Publish ${release.build} again` : `Deploy ${release.build}`} className="sm:h-fit! sm:max-w-lg">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    deploy.mutate({ releaseId: release.id, shuffle }, { onSuccess: onClose });
                }}
            >
                <p className="text-sm">
                    {`It goes to ${plural(client.targets.length, 'target')}: ${client.targets.map(x => x.name).join(', ')}.`}
                </p>
                <Checkbox
                    label="Shuffle"
                    hint={client.encrypts ? 'Every packet gets a new random id, and the hotel a new encryption key.' : 'Every packet gets a new random id.'}
                    checked={shuffle}
                    onChange={setShuffle}
                />
                {changes
                    ? (
                            <WarningNotice>
                                {shuffle ? '' : 'Shuffled ids are waiting, and go live with it. '}
                                Everyone online is warned, then disconnected, and their client loads again.
                            </WarningNotice>
                        )
                    : <p className="text-sm text-muted">Nobody is disconnected. Players have it the next time they load the client.</p>}
                {deploy.error && <ErrorNotice error={deploy.error} />}
                <ModalActions>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Rocket />} disabled={deploy.isPending}>{release.live ? 'Publish again' : 'Deploy'}</Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};

const ReleaseRow = ({ release, client, older, busy, onDeploy }: { release: ClientRelease; client: ClientOverview; older: boolean; busy: boolean; onDeploy: () => void }) => {
    const remove = useDeleteRelease();
    const noTarget = client.targets.length === 0;

    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-[1_1_16rem]">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 truncate font-mono text-sm font-medium">{release.build}</span>
                    {release.live && <Badge tone="green">live</Badge>}
                    {release.live && release.encrypted && <Badge>encrypted</Badge>}
                    {release.problem && <Badge tone="red">does not fit this server</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-muted">
                    {release.source === 'build' ? 'Sent by a build ' : 'Uploaded '}
                    <Ago at={release.createdAt} />
                    {release.playerName && ` by ${release.playerName}`}
                    {`, ${formatBytes(release.size)}`}
                    {!release.live && release.publishedAt && (
                        <>
                            , last live from <Ago at={release.publishedAt} />
                        </>
                    )}
                </p>
                {release.problem && <p className="mt-1 text-xs text-bad">{release.problem}</p>}
            </div>
            {client.canManage && (
                <div className="flex shrink-0 items-center gap-1">
                    <Button
                        variant={release.live || older ? 'secondary' : 'primary'}
                        icon={<Rocket />}
                        disabled={busy || noTarget || release.problem !== null}
                        title={noTarget ? 'Add a target first' : undefined}
                        onClick={onDeploy}
                    >
                        {release.live ? 'Publish again' : 'Deploy'}
                    </Button>
                    <IconButton
                        label={release.live ? 'Players load this release: deploy another first' : 'Delete'}
                        tone="bad"
                        icon={<Trash2 />}
                        disabled={busy || release.live || remove.isPending}
                        onClick={() => ask(
                            `Delete the release ${release.build}? It can't be deployed any more unless it is uploaded again.`,
                            () => remove.mutate(release.id, { onSuccess: () => toast(`Deleted ${release.build}.`), onError: toastError }),
                        )}
                    />
                </div>
            )}
        </li>
    );
};

/** The builds the hotel has, newest first: bringing one, putting one live, and going back to an earlier one. */
export const ReleasesTab = ({ client }: { client: ClientOverview }) => {
    const [ deploying, setDeploying ] = useState<ClientRelease | null>(null);
    const upload = useUploadRelease();
    const live = client.releases.find(x => x.live);
    const busy = client.job?.status === 'running';

    const take = (file: File) => {
        if (file.size > client.uploadMaxBytes) {
            toastError(new Error(`${file.name} is larger than ${formatBytes(client.uploadMaxBytes)}.`));

            return;
        }

        upload.mutate(file, { onSuccess: () => toast('The release is here. Deploy it to put it live.'), onError: toastError });
    };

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
            <Panel
                title="Releases"
                description="Builds of the client. One build serves any hotel: this one's packet ids, encryption key and configuration are written into it as it is deployed."
                actions={client.canManage && (
                    <FileButton accept=".zip,application/zip" icon={<Upload />} busy={upload.isPending} title={`The client's dist folder as a zip, up to ${formatBytes(client.uploadMaxBytes)}`} onFile={take}>
                        {upload.isPending ? 'Uploading…' : 'Upload a release'}
                    </FileButton>
                )}
            >
                {client.releases.length === 0 && <EmptyState>No releases yet. Upload the client&apos;s dist folder as a zip, or have a build send it with yarn client:send.</EmptyState>}
                {client.releases.length > 0 && (
                    <ul className="divide-y divide-line">
                        {client.releases.map(release => (
                            <ReleaseRow key={release.id} release={release} client={client} older={!!live && release.id < live.id} busy={busy} onDeploy={() => setDeploying(release)} />
                        ))}
                    </ul>
                )}
            </Panel>
            {deploying && <DeployDialog release={deploying} client={client} onClose={() => setDeploying(null)} />}
        </>
    );
};
