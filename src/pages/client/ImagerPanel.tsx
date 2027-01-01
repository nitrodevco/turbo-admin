import { ExternalLink, Pencil, RotateCw, Save } from 'lucide-react';
import { useState } from 'react';

import { type ClientImager, type ClientOverview, useRestartImager, useSaveImagerAddress } from '#/api/clientReleases';
import { FoldedLog } from '#/components/FoldedLog';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Ago, Badge, type BadgeTone, Button, ErrorNotice, Field, IconButton, Panel, WarningNotice } from '#/components/ui';
import { avatarUrl, SAMPLE_LOOKS } from '#/preview/avatar';

import { imagerAddressFor } from './publishing';

const STATUSES: Record<ClientImager['status'], { tone: BadgeTone; label: string }> = {
    absent: { tone: 'amber', label: 'service not running' },
    waiting: { tone: 'neutral', label: 'waiting for a build' },
    starting: { tone: 'accent', label: 'starting' },
    running: { tone: 'green', label: 'running' },
    down: { tone: 'red', label: 'not running' },
};

/** What to start on the server, from the folder the hotel is in. */
const COMMAND = 'node scripts/imager/serve.mjs';

const [ LOOK = '' ] = SAMPLE_LOOKS;

/** Where browsers find the imager. */
const AddressForm = ({ address, suggested, listensAt, onClose }: { address: string; suggested: string; listensAt: string | null; onClose: () => void }) => {
    const [ url, setUrl ] = useState(address || suggested);
    const save = useSaveImagerAddress();

    return (
        <Modal open onClose={onClose} title="The imager's address" className="sm:h-fit! sm:max-w-xl">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    save.mutate(url.trim(), {
                        onSuccess: () => {
                            toast(url.trim() ? 'The client and the panel draw from there.' : 'The panel draws no avatars now.');
                            onClose();
                        },
                    });
                }}
            >
                <Field
                    label="Address"
                    name="imager-address"
                    type="url"
                    value={url}
                    onChange={event => setUrl(event.target.value)}
                    placeholder="https://play.example.com/imager"
                    hint={`What your web server sends on to the imager${listensAt ? ` at ${listensAt}` : ''}. The client draws group badges from it, and the panel avatars.`}
                    autoFocus
                    className="w-full font-mono"
                />
                {save.error && <ErrorNotice error={save.error} />}
                <ModalActions>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Save />} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};

/** An avatar from the address as a browser gets it, or a line that says none came. */
const Sample = ({ address, listensAt }: { address: string; listensAt: string | null }) => {
    const [ failed, setFailed ] = useState(false);

    return failed
        ? <p className="text-xs text-bad">{`No picture comes from there. Your web server has to send it on to ${listensAt ?? 'the imager'}.`}</p>
        : <img src={avatarUrl(address, LOOK, { size: 'n', headOnly: true, crop: true }) ?? undefined} alt="An avatar's head, drawn by the imager" className="h-10 self-start [image-rendering:pixelated]" onError={() => setFailed(true)} />;
};

/** The service that draws the hotel's pictures: whether it runs and of which commit, where browsers find it, and its log. */
export const ImagerPanel = ({ client }: { client: ClientOverview }) => {
    const { imager } = client;
    const [ editing, setEditing ] = useState(false);
    const restart = useRestartImager();
    const status = STATUSES[imager.status];
    const busy = client.job?.status === 'running' || imager.status === 'starting';
    const canRestart = client.canManage && imager.wanted !== null && imager.status !== 'absent';

    return (
        <Panel
            title={(
                <span className="flex items-center gap-2">
                    Imager
                    <Badge tone={status.tone}>{status.label}</Badge>
                </span>
            )}
            description="Draws avatars, badges, pets and furniture as pictures. A service of its own, so it goes on while the hotel restarts."
            actions={canRestart && (
                <Button
                    variant="secondary"
                    icon={<RotateCw />}
                    disabled={busy || restart.isPending}
                    title="Starts it anew with the hotel's clothing, furniture and settings as they are now"
                    onClick={() => restart.mutate(undefined, { onError: toastError })}
                >
                    Restart
                </Button>
            )}
        >
            <div className="flex flex-col gap-4 p-4">
                {imager.status === 'absent' && (
                    <WarningNotice>
                        <span>
                            The imager&apos;s service does not run on this server. Keep <code>{COMMAND}</code> running from the server&apos;s folder, as a daemon in Ploi or a service of the system; it takes up {imager.wanted ? 'the last build' : 'the next build'} by itself.
                        </span>
                    </WarningNotice>
                )}
                {imager.problem && <ErrorNotice error={new Error(`The imager of ${imager.wanted} does not run. ${imager.problem}`)} />}
                <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-2 text-ui sm:grid-cols-[7rem_minmax(0,1fr)]">
                    <dt className="text-muted">Commit</dt>
                    <dd className="flex min-w-0 flex-wrap items-center gap-2 max-sm:-mt-1.5">
                        {imager.running
                            ? (
                                    <>
                                        <span className="font-mono text-xs">{imager.running}</span>
                                        {imager.runningSince && <span className="text-xs text-muted">{'running since '}<Ago at={imager.runningSince} /></span>}
                                    </>
                                )
                            : <span className="text-muted">{imager.wanted ? `${imager.wanted}, not running` : 'Comes with the next build and deploy'}</span>}
                    </dd>
                    {imager.listensAt && (
                        <>
                            <dt className="text-muted">Listens at</dt>
                            <dd className="min-w-0 truncate font-mono text-xs max-sm:-mt-1.5">{imager.listensAt}</dd>
                        </>
                    )}
                    <dt className="text-muted">Address</dt>
                    <dd className="flex min-w-0 flex-col gap-1 max-sm:-mt-1.5">
                        <span className="flex min-w-0 items-center gap-1">
                            {imager.address
                                ? (
                                        <a href={`${imager.address}/`} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 font-mono text-xs text-accent hover:underline">
                                            <span className="truncate">{imager.address}</span>
                                            <ExternalLink className="size-3 shrink-0" />
                                        </a>
                                    )
                                : <span className="text-warn">none: nothing is drawn from it yet</span>}
                            {client.canManage && <IconButton label="Change the imager's address" icon={<Pencil />} small onClick={() => setEditing(true)} />}
                        </span>
                        {imager.address && imager.running && <Sample key={`${imager.address} ${imager.runningSince}`} address={imager.address} listensAt={imager.listensAt} />}
                    </dd>
                </dl>
                {imager.log.length > 0 && <FoldedLog log={imager.log} running={imager.status !== 'absent'} />}
            </div>
            {editing && <AddressForm address={imager.address} suggested={imagerAddressFor(client)} listensAt={imager.listensAt} onClose={() => setEditing(false)} />}
        </Panel>
    );
};
