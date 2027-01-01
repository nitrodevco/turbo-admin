import { Play, Rocket, Shuffle, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { CLIENT_SETTINGS, type ClientOverview, useActivateShuffle, useDeployClient, useDiscardShuffle, useShuffle } from '#/api/clientReleases';
import { ask } from '#/components/confirm';
import { toast, toastError } from '#/components/toast';
import { Badge, Button, Panel, WarningNotice } from '#/components/ui';
import { formatClock } from '#/lib/time';

import { publishingOf } from './publishing';
import { SettingSwitch } from './settings';

const SECOND_MS = 1000;

/** That players are being warned, with the seconds left counted down on the viewer's clock. */
const Warned = ({ at }: { at: string }) => {
    const [ now, setNow ] = useState(() => Date.now());

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), SECOND_MS);

        return () => clearInterval(timer);
    }, []);

    const seconds = Math.ceil((new Date(at).getTime() - now) / SECOND_MS);

    return (
        <WarningNotice>
            Players have been told. The new ids are spoken at {formatClock(at)}
            {seconds > 0 ? `, in ${seconds} s` : ''}
            ; everyone is disconnected then and their client loads again.
        </WarningNotice>
    );
};

const HOW = {
    targets: 'Publish the live client again to bring them into use, or deploy another release: either takes them along.',
    hook: 'Have the client built: the build takes these ids, and once it says it is published players are warned and the server speaks them.',
    none: 'The next client build takes these ids. Once it says it is published, players are warned and the server speaks them.',
};

/** What waits, and bringing it into use. */
const Waiting = ({ client }: { client: ClientOverview }) => {
    const deploy = useDeployClient();
    const activate = useActivateShuffle();
    const discard = useDiscardShuffle();
    const publishing = publishingOf(client);
    const busy = client.job?.status === 'running' || deploy.isPending || activate.isPending || discard.isPending;

    const doDeploy = () => ask({
        title: publishing === 'targets' ? 'Publish the live client with the new ids?' : 'Have the client built with the new ids?',
        body: 'Everyone online is warned once it is ready, then disconnected, and their client loads again.',
        confirm: publishing === 'targets' ? 'Publish' : 'Build',
    }, () => deploy.mutate({ releaseId: null, shuffle: false }, { onError: toastError }));

    const doActivate = () => ask({
        title: 'Use the new ids now?',
        body: 'For when a client with them is already in place where it is built. Players are warned, then disconnected; a client without these ids can\'t connect afterwards.',
        confirm: 'Use them',
    }, () => activate.mutate(undefined, { onError: toastError }));

    const doDiscard = () => ask({
        title: 'Discard what waits?',
        body: 'The server keeps the ids and the key it has now. A client already built with the waiting ones will not be let in.',
        confirm: 'Discard',
    }, () => discard.mutate(undefined, { onSuccess: () => toast('Discarded.'), onError: toastError }));

    return (
        <Panel title="Waiting for a client">
            <div className="flex flex-col gap-3 p-4">
                <span className="font-mono text-sm">{client.pendingRevision}</span>
                {client.activatesAtUtc !== null
                    ? <Warned at={client.activatesAtUtc} />
                    : <p className="text-sm text-muted">{HOW[publishing]}</p>}
                {client.canManage && client.activatesAtUtc === null && (
                    <div className="flex flex-wrap items-center gap-2">
                        {publishing !== 'none' && (
                            <Button icon={<Rocket />} disabled={busy} onClick={doDeploy}>
                                {publishing === 'targets' ? 'Publish the live client with them' : 'Have the client built'}
                            </Button>
                        )}
                        {(publishing !== 'targets' || client.hookConfigured) && <Button variant="secondary" icon={<Play />} disabled={busy} onClick={doActivate}>Use them now</Button>}
                        <Button variant="secondary" icon={<Trash2 />} disabled={busy} onClick={doDiscard}>Discard</Button>
                    </div>
                )}
            </div>
        </Panel>
    );
};

/**
 * The packet ids the hotel speaks and the key its clients encrypt with, which one shuffle replaces
 * together, with every release when the hotel says so. A hotel that publishes its own client has
 * no other use for a shuffle; one whose client is built somewhere else shuffles here first.
 */
export const PacketIds = ({ client }: { client: ClientOverview }) => {
    const shuffle = useShuffle();
    const busy = client.job?.status === 'running' || shuffle.isPending;

    const doShuffle = () => ask({
        title: client.pendingRevision ? 'Shuffle again?' : 'Shuffle the packet ids?',
        body: `${client.encrypts ? 'Every packet gets a new random id, and the hotel a new encryption key. ' : 'Every packet gets a new random id. '}${client.pendingRevision
            ? 'They replace what waits now: a client already built with that will not be let in.'
            : 'Nothing changes for players until a client with them is published.'}`,
        confirm: 'Shuffle',
    }, () => shuffle.mutate(undefined, {
        onSuccess: next => toast(`${next.pendingRevision ?? 'A new revision'} waits for a client.`),
        onError: toastError,
    }));

    return (
        <>
            <Panel
                title="Packet ids and encryption key"
                description="Every packet travels under an id of the hotel's own. A release goes live with a set of them, and a client with another set is turned away, so a script written for the old ids stops working."
                actions={client.canManage && (client.targets.length === 0 || publishingOf(client) === 'hook') && (
                    <Button variant="secondary" icon={<Shuffle />} disabled={busy} onClick={doShuffle}>{shuffle.isPending ? 'Shuffling…' : 'Shuffle now'}</Button>
                )}
            >
                <div className="flex flex-col gap-3 p-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <span className="text-muted">Spoken now</span>
                        <span className="font-mono">{client.revision}</span>
                        <Badge tone={client.encrypts ? 'green' : 'neutral'}>{client.encrypts ? 'encrypted' : 'not encrypted'}</Badge>
                    </div>
                    <SettingSwitch
                        label="Shuffle on every release"
                        hint={client.encrypts ? 'Every deploy draws new packet ids and makes a new encryption key.' : 'Every deploy draws new packet ids, and a new encryption key once the hotel encrypts, which is under Settings > Crypto.'}
                        path={CLIENT_SETTINGS.shuffleOnRelease}
                        checked={client.shuffleOnRelease}
                        disabled={!client.canManage}
                    />
                </div>
            </Panel>
            {client.pendingRevision !== null && <Waiting client={client} />}
        </>
    );
};
