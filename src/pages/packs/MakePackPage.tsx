import { Package } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { downloadPack, usePackContents, usePackSections } from '#/api/packs';
import { toast, toastError } from '#/components/toast';
import { Button, EmptyState, ErrorNotice, Input, Labeled, ListPanel, Loading, PageBody, PageHeader, WarningNotice } from '#/components/ui';
import { useDebounced } from '#/lib/debounce';

import { type Chosen, keyFor, offeredOf, selectionsOf, ticked } from './makePack';
import { PackChooser } from './PackChooser';
import { PackContents } from './PackContents';

/**
 * Makes a pack of the hotel's own content, for another hotel to install from its Import page:
 * furniture, clothing, catalog pages, chat bubbles, rooms and every other kind the staff member
 * may see. Beside what they tick is what the pack would hold, which the server answers: the rows
 * ticked and the hotel's own those use. A room's Export opens it with that room ticked
 * (`?room=` and its `name`).
 */
export const MakePackPage = () => {
    const [ params ] = useSearchParams();
    const room = params.get('room');
    const [ chosen, setChosen ] = useState<Chosen>(room ? { rooms: [ room ] } : {});
    const [ name, setName ] = useState(params.get('name') ?? '');
    // Null until staff type one: the key follows the name.
    const [ ownKey, setOwnKey ] = useState<string | null>(room ? `room-${room}` : null);
    const [ version, setVersion ] = useState('1.0.0');
    const [ author, setAuthor ] = useState('');
    const [ busy, setBusy ] = useState(false);
    const sections = usePackSections();
    const offered = useMemo(() => offeredOf(sections.data ?? []), [ sections.data ]);
    const content = useMemo(() => selectionsOf(chosen), [ chosen ]);
    // A row of ticks is one question, not one a tick.
    const asked = useDebounced(content, 300);
    const contents = usePackContents(asked);
    const key = (ownKey ?? keyFor(name)).trim();
    const isCurrent = asked === content && !contents.isPlaceholderData && !contents.isFetching && contents.data !== undefined;
    const choose = (section: string, value: string[] | null) => setChosen(was => ({ ...was, [section]: value }));

    const make = () => {
        setBusy(true);
        downloadPack({ key, name: name.trim(), version: version.trim(), author: author.trim() || null, content })
            .then(() => toast(`${key}-${version.trim()}.zip: made.`))
            .catch(toastError)
            .finally(() => setBusy(false));
    };

    return (
        <>
            <PageHeader title="Make a pack" back={{ to: '/packs', label: 'Packs' }} description="The hotel's own content in a zip, which another hotel installs on its Import page" />
            <PageBody>
                {sections.error && <ErrorNotice error={sections.error} />}
                {sections.isPending && <Loading />}
                {sections.data && offered.length === 0 && (
                    <WarningNotice>You may not pack any of the hotel&apos;s content: each kind needs the node that shows it in the panel.</WarningNotice>
                )}
                {offered.length > 0 && (
                    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6">
                        <PackChooser sections={offered} chosen={chosen} onChange={choose} />
                        <ListPanel title="The pack">
                            <form
                                className="flex min-h-0 flex-1 flex-col"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    make();
                                }}
                            >
                                <div className="min-h-0 flex-1 overflow-y-auto">
                                    <div className="grid grid-cols-2 gap-3 border-b border-line p-4">
                                        <Labeled label="Name" className="col-span-2">
                                            <Input value={name} onChange={event => setName(event.target.value)} placeholder="Spring furniture" className="w-full" />
                                        </Labeled>
                                        <Labeled label="Key" className="col-span-2" hint="What tells it from other packs. Made again with the same key and a higher version, it updates the hotels that have it.">
                                            <Input value={ownKey ?? keyFor(name)} onChange={event => setOwnKey(event.target.value)} placeholder="spring-furniture" className="w-full font-mono" />
                                        </Labeled>
                                        <Labeled label="Version">
                                            <Input value={version} onChange={event => setVersion(event.target.value)} className="w-full" />
                                        </Labeled>
                                        <Labeled label="Author">
                                            <Input value={author} onChange={event => setAuthor(event.target.value)} placeholder="Optional" className="w-full" />
                                        </Labeled>
                                    </div>
                                    {content.length === 0 && <EmptyState>Nothing ticked yet.</EmptyState>}
                                    {content.length > 0 && contents.error && <div className="p-4"><ErrorNotice error={contents.error} /></div>}
                                    {content.length > 0 && !contents.error && !contents.data && <Loading />}
                                    {content.length > 0 && !contents.error && contents.data && (
                                        <PackContents
                                            contents={contents.data}
                                            whole={section => chosen[section] === null}
                                            onRemove={(section, row) => choose(section, ticked(chosen[section] ?? [], [ row ], false))}
                                        />
                                    )}
                                </div>
                                <div className="border-t border-line p-3">
                                    <Button type="submit" icon={<Package />} className="w-full" disabled={busy || !isCurrent || content.length === 0 || !key || !name.trim() || !version.trim()}>
                                        {busy ? 'Making it…' : 'Download the zip'}
                                    </Button>
                                </div>
                            </form>
                        </ListPanel>
                    </div>
                )}
            </PageBody>
        </>
    );
};
