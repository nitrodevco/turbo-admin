import { Save } from 'lucide-react';
import { useState } from 'react';

import { DEFAULT_PORTS, PROTOCOLS, type PublishTarget, type PublishTargetInput, type TargetProtocol } from '#/api/targets';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast } from '#/components/toast';
import { Button, Checkbox, ErrorNotice, Field, Labeled, Segmented, Switch } from '#/components/ui';

const blank: PublishTargetInput = { name: '', protocol: 'sftp', host: '', port: 0, user: '', password: '', remotePath: '', publicUrl: '', allowSelfSigned: false, cloudflareZoneId: '', cloudflareToken: '' };

const inputOf = (target: PublishTarget | null): PublishTargetInput => target
    ? { name: target.name, protocol: target.protocol, host: target.host, port: target.port, user: target.user, password: '', remotePath: target.remotePath, publicUrl: target.publicUrl, allowSelfSigned: target.allowSelfSigned, cloudflareZoneId: target.cloudflareZoneId, cloudflareToken: '' }
    : blank;

/** The examples and hints that depend on what is published there. */
export interface TargetWords {
    name: string;
    host: string;
    remotePath: string;
    folder: string;
    remoteHint: string;
    folderHint: string;
    publicUrl: string;
    publicUrlHint: string;
}

interface SaveTarget {
    mutate: (change: { id: number | null; input: PublishTargetInput }, options: { onSuccess: () => void }) => void;
    isPending: boolean;
    error: Error | null;
}

/**
 * Adds a publish target, or edits one (`target`). The saved password and Cloudflare token are never
 * sent back: left empty they are kept, and they can be cleared on purpose.
 */
export const TargetForm = ({ target, words, save, onClose }: { target: PublishTarget | null; words: TargetWords; save: SaveTarget; onClose: () => void }) => {
    const [ input, setInput ] = useState(() => inputOf(target));
    const [ clearPassword, setClearPassword ] = useState(false);
    const [ clearToken, setClearToken ] = useState(false);
    const remote = input.protocol !== 'folder';
    const set = (change: Partial<PublishTargetInput>) => setInput(current => ({ ...current, ...change }));

    const submit = () => {
        const password = !remote ? null : target === null ? input.password : clearPassword ? '' : input.password ? input.password : null;
        const body: PublishTargetInput = {
            ...input,
            name: input.name.trim(),
            host: remote ? input.host.trim() : '',
            port: remote ? input.port : 0,
            user: remote ? input.user.trim() : '',
            password,
            remotePath: input.remotePath.trim(),
            publicUrl: input.publicUrl.trim(),
            allowSelfSigned: input.protocol === 'ftps' && input.allowSelfSigned,
            cloudflareZoneId: input.cloudflareZoneId.trim(),
            cloudflareToken: target === null ? input.cloudflareToken : clearToken ? '' : input.cloudflareToken ? input.cloudflareToken : null,
        };

        save.mutate({ id: target?.id ?? null, input: body }, {
            onSuccess: () => {
                toast(target ? `Saved ${body.name}.` : `Added ${body.name}.`);
                onClose();
            },
        });
    };

    return (
        <Modal open onClose={onClose} title={target ? `Edit ${target.name}` : 'Add a publish target'} className="sm:h-fit! sm:max-w-xl">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    submit();
                }}
            >
                <Field label="Name" name="target-name" value={input.name} onChange={event => set({ name: event.target.value })} placeholder={words.name} required autoFocus />

                <Labeled label="Protocol">
                    <Segmented label="Protocol" value={input.protocol} onChange={value => set({ protocol: value as TargetProtocol })} options={PROTOCOLS} />
                </Labeled>

                {remote && (
                    <>
                        <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3">
                            <Field label="Host" name="target-host" value={input.host} onChange={event => set({ host: event.target.value })} placeholder={words.host} required className="w-full font-mono" />
                            <Field
                                label="Port"
                                name="target-port"
                                type="number"
                                min={0}
                                max={65535}
                                value={input.port === 0 ? '' : input.port}
                                onChange={event => set({ port: Number(event.target.value) || 0 })}
                                placeholder={String(DEFAULT_PORTS[input.protocol])}
                                className="w-full font-mono"
                            />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Field label="User" name="target-user" value={input.user} onChange={event => set({ user: event.target.value })} autoComplete="off" className="w-full font-mono" />
                            <div className="flex flex-col gap-1.5">
                                <Field
                                    label="Password"
                                    name="target-password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={input.password ?? ''}
                                    disabled={clearPassword}
                                    onChange={event => set({ password: event.target.value })}
                                    placeholder={target?.hasPassword ? 'Leave empty to keep' : ''}
                                    hint={target ? (target.hasPassword ? 'Leave empty to keep the saved one.' : 'None is saved.') : undefined}
                                />
                                {target?.hasPassword && (
                                    <Checkbox
                                        label="Clear the saved password"
                                        checked={clearPassword}
                                        onChange={(checked) => {
                                            setClearPassword(checked);
                                            set({ password: '' });
                                        }}
                                    />
                                )}
                            </div>
                        </div>
                    </>
                )}

                <Field
                    label="Remote path"
                    name="target-path"
                    value={input.remotePath}
                    onChange={event => set({ remotePath: event.target.value })}
                    placeholder={remote ? words.remotePath : words.folder}
                    hint={remote ? words.remoteHint : words.folderHint}
                    className="w-full font-mono"
                />
                <Field
                    label="Public URL"
                    name="target-url"
                    type="url"
                    value={input.publicUrl}
                    onChange={event => set({ publicUrl: event.target.value })}
                    placeholder={words.publicUrl}
                    hint={words.publicUrlHint}
                    className="w-full font-mono"
                />

                {input.protocol === 'ftps' && (
                    <Switch
                        label="Allow a self-signed certificate"
                        hint="Only for a server you run yourself."
                        checked={input.allowSelfSigned}
                        onChange={allowSelfSigned => set({ allowSelfSigned })}
                    />
                )}

                <fieldset className="flex flex-col gap-3 border-t border-line pt-4">
                    <legend className="mb-1 text-sm font-medium">Cloudflare</legend>
                    <p className="-mt-1 text-ui text-muted">Optional. After each publish, Cloudflare is asked to purge exactly the addresses sent, so a file that was missing is not served from its cache as missing.</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field
                            label="Zone ID"
                            name="target-cloudflare-zone"
                            value={input.cloudflareZoneId}
                            onChange={event => set({ cloudflareZoneId: event.target.value })}
                            placeholder="32 letters and digits"
                            hint="On the zone's Overview page. Needs the public URL."
                            autoComplete="off"
                            className="w-full font-mono"
                        />
                        <div className="flex flex-col gap-1.5">
                            <Field
                                label="API token"
                                name="target-cloudflare-token"
                                type="password"
                                autoComplete="new-password"
                                value={input.cloudflareToken ?? ''}
                                disabled={clearToken}
                                onChange={event => set({ cloudflareToken: event.target.value })}
                                placeholder={target?.hasCloudflareToken ? 'Leave empty to keep' : ''}
                                hint={target?.hasCloudflareToken ? 'Leave empty to keep the saved one.' : 'One allowed to purge the zone\'s cache.'}
                            />
                            {target?.hasCloudflareToken && (
                                <Checkbox
                                    label="Clear the saved token"
                                    checked={clearToken}
                                    onChange={(checked) => {
                                        setClearToken(checked);
                                        set({ cloudflareToken: '' });
                                    }}
                                />
                            )}
                        </div>
                    </div>
                </fieldset>

                {save.error && <ErrorNotice error={save.error} />}

                <ModalActions>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Save />} disabled={save.isPending || !input.name.trim()}>{target ? 'Save' : 'Add target'}</Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};
