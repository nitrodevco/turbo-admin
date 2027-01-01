import { Hammer } from 'lucide-react';
import { useState } from 'react';

import { type ClientOverview, type ClientRepository, useBuildClient, useCommits } from '#/api/clientReleases';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { Button, ErrorNotice, Field, Labeled, Select, WarningNotice } from '#/components/ui';
import { fromNow } from '#/lib/time';

import { type BuiltCommit, commitChoices, targetsOf } from './publishing';
import { ShuffleChoice } from './ShuffleChoice';

const NEWEST = '';
const OTHER = 'other';

interface BuildDialogProps {
    repository: ClientRepository;
    client: ClientOverview;
    /** The commit of an earlier release, to build that one again; null starts at the newest. */
    commit: BuiltCommit | null;
    onClose: () => void;
}

/** Asks which commit of the branch goes live and how, and has it built and deployed. */
export const BuildDialog = ({ repository, client, commit, onClose }: BuildDialogProps) => {
    const [ choice, setChoice ] = useState(commit?.name ?? NEWEST);
    const [ typed, setTyped ] = useState('');
    const [ shuffle, setShuffle ] = useState(client.shuffleOnRelease);
    const commits = useCommits();
    const build = useBuildClient();
    const chosen = choice === OTHER ? typed.trim() : choice;

    return (
        <Modal open onClose={onClose} title={`Build and deploy ${repository.branch}`} className="sm:h-fit! sm:max-w-lg">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    build.mutate({ commit: choice === NEWEST ? null : chosen, shuffle }, { onSuccess: onClose });
                }}
            >
                <p className="text-sm">{`The server builds it, which takes a few minutes the first time, and publishes it to ${targetsOf(client)}.`}</p>
                <Labeled label="Commit" hint={commits.isPending ? 'Reading the branch\'s commits…' : undefined}>
                    <Select value={choice} onChange={event => setChoice(event.target.value)}>
                        <option value={NEWEST}>{`The newest of ${repository.branch}`}</option>
                        {commitChoices(commits.data ?? [], commit).map(({ name, title, committedAt }) => (
                            <option key={name} value={name}>{`${name} ${title}${committedAt ? ` (${fromNow(committedAt)})` : ''}`}</option>
                        ))}
                        <option value={OTHER}>An older one, by its hash</option>
                    </Select>
                </Labeled>
                {commits.error && <ErrorNotice error={commits.error} />}
                {choice === OTHER && (
                    <Field
                        name="commit"
                        label="Hash"
                        hint={`Of a commit on ${repository.branch}, or its first 7 or more digits.`}
                        value={typed}
                        onChange={event => setTyped(event.target.value)}
                        pattern="\s*[0-9a-fA-F]{7,40}\s*"
                        title="A commit's hash, or its first 7 or more digits"
                        className="w-full font-mono"
                        autoComplete="off"
                        spellCheck={false}
                        required
                        autoFocus
                    />
                )}
                {choice !== NEWEST && client.deployOnPush && <WarningNotice>Auto deploy is turned off with it, so the next push does not replace this commit.</WarningNotice>}
                <ShuffleChoice client={client} shuffle={shuffle} onChange={setShuffle} />
                {build.error && <ErrorNotice error={build.error} />}
                <ModalActions>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Hammer />} disabled={build.isPending}>{build.isPending && choice !== NEWEST ? 'Finding the commit…' : 'Build and deploy'}</Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};
