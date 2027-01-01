import { ExternalLink, GitBranch, Hammer, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { CLIENT_SETTINGS, type ClientOverview, type ClientRelease, type ClientRepository, useForgetRepository } from '#/api/clientReleases';
import { useMe } from '#/api/queries';
import { ask } from '#/components/confirm';
import { toast, toastError } from '#/components/toast';
import { Ago, Badge, Button, EmptyState, ErrorNotice, IconButton, Panel, WarningNotice } from '#/components/ui';
import { formatBytes } from '#/lib/format';

import { BuildDialog } from './BuildDialog';
import { deployedOf, shortCommit } from './publishing';
import { RepositoryForm } from './RepositoryForm';
import { SettingSwitch } from './settings';

const NODE = 'admin.client.repository';

/** What choosing the repository takes, and where to grant it. */
const MissingNode = () => {
    const me = useMe().data;

    return (
        <WarningNotice>
            <span>
                Building a client runs its repository&apos;s code on the server, so choosing the repository needs <code>{NODE}</code>, which no wildcard grants. Grant it under{' '}
                {me
                    ? <Link to={`/permissions/players/${me.id}`} className="font-medium underline">{`Access > Players > ${me.name} > Nodes`}</Link>
                    : 'Access > Players > you > Nodes'}
                {', or in the Console with '}
                <code>{`:perm user ${me?.name ?? '<you>'} set ${NODE}`}</code>
                .
            </span>
        </WarningNotice>
    );
};

const CAME = { upload: 'uploaded', build: 'sent by a build', repository: 'built' } satisfies Record<ClientRelease['source'], string>;

/** The client players load now. */
const CurrentRelease = ({ release }: { release: ClientRelease }) => (
    <>
        <dt className="text-muted">Current release</dt>
        <dd className="min-w-0 max-sm:-mt-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="min-w-0 truncate font-mono text-xs">{release.build}</span>
                {release.commitTitle && <span className="min-w-0 truncate" title={release.commitTitle}>{release.commitTitle}</span>}
                {release.encrypted && <Badge>encrypted</Badge>}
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
            {release.problem && <p className="mt-1 text-xs text-bad">{release.problem}</p>}
        </dd>
        {release.revision && (
            <>
                <dt className="text-muted">Packet ids</dt>
                <dd className="min-w-0 truncate font-mono text-xs max-sm:-mt-1.5">{release.revision}</dd>
            </>
        )}
    </>
);

/** Where the next one is built from. */
const Source = ({ repository, client }: { repository: ClientRepository; client: ClientOverview }) => (
    <>
        <dt className="text-muted">Repository</dt>
        <dd className="flex min-w-0 flex-wrap items-center gap-2 max-sm:-mt-1.5">
            <a href={repository.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full min-w-0 items-center gap-1 font-mono text-xs text-accent hover:underline">
                <span className="truncate">{repository.url}</span>
                <ExternalLink className="size-3 shrink-0" />
            </a>
            {repository.hasToken && <Badge>read with a token</Badge>}
        </dd>
        <dt className="text-muted">Branch</dt>
        <dd className="min-w-0 truncate font-mono text-xs max-sm:-mt-1.5">{repository.branch}</dd>
        <dt className="text-muted">Newest commit</dt>
        <dd className="flex min-w-0 flex-wrap items-center gap-2 max-sm:-mt-1.5">
            {repository.headCommit === null
                ? <span className="text-muted">{repository.error ? 'Unknown' : 'Not looked at yet'}</span>
                : (
                        <>
                            <span className="font-mono text-xs" title={repository.headCommit}>{shortCommit(repository.headCommit)}</span>
                            {deployedOf(client) ? <Badge tone="green">live</Badge> : <Badge tone="amber">not live</Badge>}
                        </>
                    )}
            {repository.checkedAt && (
                <span className="text-xs text-muted">
                    looked <Ago at={repository.checkedAt} />
                </span>
            )}
        </dd>
    </>
);

/** The client players load and the git repository the next one is built from: setting that, building its branch, and doing so at every push. */
export const ReleasePanel = ({ client }: { client: ClientOverview }) => {
    const { repository, release } = client;
    const [ editing, setEditing ] = useState(false);
    const [ building, setBuilding ] = useState(false);
    const forget = useForgetRepository();
    const busy = client.job?.status === 'running';
    const canChange = client.canManage && client.canChangeRepository;
    const noTarget = client.targets.length === 0;

    const doForget = () => ask({
        title: 'Forget the repository?',
        body: 'The server builds the client from it no more, and deletes its code and its access token here. The current release stays live.',
        confirm: 'Forget',
    }, () => forget.mutate(undefined, { onSuccess: () => toast('Forgot the repository.'), onError: toastError }));

    return (
        <Panel
            title="Release"
            description="The server builds the client from a branch of a git repository and deploys it."
            actions={client.canManage && repository && (
                <>
                    {canChange && (
                        <>
                            <IconButton label="Edit the repository" icon={<Pencil />} disabled={busy} onClick={() => setEditing(true)} />
                            <IconButton label="Forget the repository" tone="bad" icon={<Trash2 />} disabled={busy || forget.isPending} onClick={doForget} />
                        </>
                    )}
                    <Button
                        icon={<Hammer />}
                        disabled={busy || noTarget || client.buildProblem !== null}
                        title={client.buildProblem ?? (noTarget ? 'Add a target first' : undefined)}
                        onClick={() => setBuilding(true)}
                    >
                        Build and deploy
                    </Button>
                </>
            )}
        >
            {!repository && (
                <EmptyState>
                    <span className="flex flex-col items-center gap-3">
                        No repository yet. Set the client&apos;s, public or private, and the server builds and deploys it for you.
                        {canChange && <Button icon={<GitBranch />} onClick={() => setEditing(true)}>Set the repository</Button>}
                    </span>
                </EmptyState>
            )}
            {(repository || release || client.buildProblem || (client.canManage && !canChange)) && (
                <div className="flex flex-col gap-4 p-4">
                    {client.buildProblem && <WarningNotice>{client.buildProblem}</WarningNotice>}
                    {client.canManage && !canChange && <MissingNode />}
                    {repository?.error && <ErrorNotice error={new Error(repository.error)} />}
                    {(repository || release) && (
                        <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-2 text-ui sm:grid-cols-[7rem_minmax(0,1fr)]">
                            {release
                                ? <CurrentRelease release={release} />
                                : (
                                        <>
                                            <dt className="text-muted">Current release</dt>
                                            <dd className="text-muted max-sm:-mt-1.5">None yet</dd>
                                        </>
                                    )}
                            {repository && <Source repository={repository} client={client} />}
                        </dl>
                    )}
                    {repository && (
                        <SettingSwitch
                            label="Auto deploy"
                            hint={`Every push to ${repository.branch} is built and deployed by itself, found within a minute or so. Whoever can push there then decides what players run, and runs code on this server.`}
                            path={CLIENT_SETTINGS.deployOnPush}
                            checked={client.deployOnPush}
                            disabled={!client.canManage}
                        />
                    )}
                    {repository && (
                        <SettingSwitch
                            label="Imager"
                            hint="Every build makes the imager of the same commit too, and hands it to the service that draws avatars, badges, pets and furniture on this server."
                            path={CLIENT_SETTINGS.buildImager}
                            checked={client.buildImager}
                            disabled={!client.canManage}
                        />
                    )}
                </div>
            )}
            {building && repository && <BuildDialog repository={repository} client={client} onClose={() => setBuilding(false)} />}
            {editing && <RepositoryForm repository={repository} onClose={() => setEditing(false)} />}
        </Panel>
    );
};
