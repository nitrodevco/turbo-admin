import { GitBranch, Save } from 'lucide-react';
import { useEffect, useState } from 'react';

import { type ClientRepository, useFindBranches, useSaveRepository } from '#/api/clientReleases';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast } from '#/components/toast';
import { Button, Checkbox, ErrorNotice, Field, Labeled, Select } from '#/components/ui';

/**
 * Sets the repository the client is built from, or edits it. The server reads its branches, with
 * the access token when it is private. The saved token is never sent back: left empty it is kept,
 * while the address stays on the same host, and it can be cleared on purpose.
 */
export const RepositoryForm = ({ repository, onClose }: { repository: ClientRepository | null; onClose: () => void }) => {
    const [ url, setUrl ] = useState(repository?.url ?? '');
    const [ user, setUser ] = useState(repository?.user ?? '');
    const [ token, setToken ] = useState('');
    const [ clearToken, setClearToken ] = useState(false);
    const [ branch, setBranch ] = useState(repository?.branch ?? '');
    const { mutate: find, reset: forget, ...found } = useFindBranches();
    const save = useSaveRepository();
    const input = { url: url.trim(), user: user.trim(), branch, token: clearToken ? '' : token || undefined };
    const branches = found.data?.branches ?? (branch ? [ branch ] : []);

    const savedUrl = repository?.url;
    const savedUser = repository?.user ?? '';

    // The branches of the repository that is set, so another is chosen without asking for them. Not
    // again when the page learns of a newer commit: another address may be half entered by then.
    useEffect(() => {
        if (savedUrl)
            find({ url: savedUrl, user: savedUser, branch: '' });
    }, [ find, savedUrl, savedUser ]);

    /** What is entered changed: the branches found were another repository's. */
    const change = (apply: () => void) => {
        apply();
        setBranch('');
        forget();
    };

    return (
        <Modal open onClose={onClose} title={repository ? 'Edit the repository' : 'Set the repository'} className="sm:h-fit! sm:max-w-xl">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    save.mutate(input, {
                        onSuccess: () => {
                            toast(`The client is built from ${branch}.`);
                            onClose();
                        },
                    });
                }}
            >
                <Field
                    label="Repository"
                    name="client-repository"
                    type="url"
                    value={url}
                    onChange={event => change(() => setUrl(event.target.value))}
                    placeholder="https://github.com/owner/nitro-next.git"
                    hint="The web address of any git host, as git clone takes it."
                    required
                    autoFocus={repository === null}
                    className="w-full font-mono"
                />

                <div className="flex flex-col gap-1.5">
                    <Field
                        label="Access token"
                        name="client-repository-token"
                        type="password"
                        autoComplete="new-password"
                        value={token}
                        disabled={clearToken}
                        onChange={event => change(() => setToken(event.target.value))}
                        placeholder={repository?.hasToken ? 'Leave empty to keep' : ''}
                        hint={repository?.hasToken
                            ? 'Leave empty to keep the saved one. An address on another host starts without it.'
                            : 'For a private repository: a token that may read its contents, and nothing more. It is kept sealed and never shown.'}
                        className="w-full"
                    />
                    {repository?.hasToken && (
                        <Checkbox
                            label="Clear the saved token"
                            checked={clearToken}
                            onChange={checked => change(() => {
                                setClearToken(checked);
                                setToken('');
                            })}
                        />
                    )}
                </div>

                {(token !== '' || (repository?.hasToken && !clearToken)) && (
                    <Field
                        label="User name"
                        name="client-repository-user"
                        autoComplete="off"
                        value={user}
                        onChange={event => change(() => setUser(event.target.value))}
                        placeholder="x-access-token"
                        hint="Only where the host wants a certain name beside the token: a GitLab deploy token's own, or x-token-auth on Bitbucket."
                        className="w-full font-mono"
                    />
                )}

                <Labeled label="Branch" hint="Its newest commit is what gets built." group>
                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            aria-label="Branch"
                            value={branch}
                            disabled={branches.length === 0}
                            required
                            onChange={event => setBranch(event.target.value)}
                            className="min-w-0 flex-1 font-mono"
                        >
                            <option value="" disabled>{found.isPending ? 'Reading the repository…' : found.data ? 'Choose a branch' : 'Find the branches first'}</option>
                            {branches.map(x => <option key={x} value={x}>{x}</option>)}
                        </Select>
                        <Button
                            variant="secondary"
                            icon={<GitBranch />}
                            disabled={input.url === '' || found.isPending}
                            onClick={() => find(input, { onSuccess: next => setBranch(now => (next.branches.includes(now) ? now : next.default ?? '')) })}
                        >
                            {found.isPending ? 'Finding…' : 'Find branches'}
                        </Button>
                    </div>
                </Labeled>

                {(save.error ?? found.error) && <ErrorNotice error={save.error ?? found.error} />}

                <ModalActions>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Save />} disabled={save.isPending || input.url === '' || branch === ''}>{save.isPending ? 'Saving…' : 'Save'}</Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};
