import { CloudDownload } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';

import { type HotelViewHabboEntry, useFetchHotelViewPictures, useHabboHotelView, useHabboHotelViewTexts } from '#/api/hotelView';
import { Modal, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Badge, Button, Checkbox, EmptyState, ErrorNotice, GroupHeading, Loading, Segmented } from '#/components/ui';
import { plural } from '#/lib/plural';
import { fromNow } from '#/lib/time';

import type { HotelViewDraft } from './draft';
import { CATALOG_PROMO_TEXTS, elementTextKeys, parseConf, readValue } from './model';

/** How much of Habbo's reception to take, and what each brings. */
const SCOPES = [
    { value: 'current', label: 'Current view', what: 'The view Habbo shows now and has scheduled next: its slots, backgrounds and look, and the promos in them.' },
    { value: 'everything', label: 'Everything Habbo has', what: 'Thousands of variables: nearly all are promos from years past, which nothing shows. That many may be more than your web server lets through when you save.' },
];

/** The texts a reception's variables show: each column's elements', the slots' headings, the catalogue promo's. */
const textKeysOf = (variables: HotelViewHabboEntry[]) => [ ...new Set([
    ...variables.flatMap(x => (x.key.endsWith('.conf')
        ? parseConf(readValue(x.value)).flatMap(elementTextKeys)
        : x.key.endsWith('.title') ? [ readValue(x.value) ] : [])),
    ...CATALOG_PROMO_TEXTS.map(x => x.key),
]) ].filter(Boolean).sort();

const Change = ({ entry, text }: { entry: HotelViewHabboEntry; text?: boolean }) => (
    <li className="grid gap-x-3 gap-y-1 px-4 py-2.5 sm:grid-cols-[4.5rem_minmax(10rem,1fr)_2fr]">
        <span><Badge tone={entry.current === null ? 'green' : 'accent'}>{entry.current === null ? 'new' : 'changed'}</Badge></span>
        <span className="min-w-0 truncate font-mono text-xs" title={entry.key}>{entry.key}</span>
        <span className="flex min-w-0 flex-col gap-0.5 font-mono text-xs break-words">
            {entry.current !== null && <span className="text-muted line-through decoration-muted/50">{text ? entry.current : readValue(entry.current)}</span>}
            <span>{text ? entry.value : readValue(entry.value)}</span>
        </span>
    </li>
);

const Section = ({ title, count, children }: { title: string; count: number; children: ReactNode }) => (
    <section className="flex flex-col">
        <GroupHeading count={count}>{title}</GroupHeading>
        <ul className="divide-y divide-line">{children}</ul>
    </section>
);

/**
 * Habbo's reception as its external variables have it now, read from Habbo when opened, against
 * the hotel's - the view it shows and has scheduled next, or every promo it ever ran: the variables
 * it would change or add, the texts its promos show (from the newest of Habbo's texts the hotel has
 * found), and - when asked - the hotel's reception variables that are not among them, to remove.
 * Taking it puts all of it among the editor's changes, to look at in the preview and save as any
 * edit: one change set, which rolls back as one. Habbo's full addresses of its image library come
 * as the client's library's (`${image.library.url}...`), and the pictures it shows that the
 * hotel's own image library lacks are copied at once, as an asset job, for the hotel to host.
 */
export const HabboPull = ({ open, onClose, draft }: { open: boolean; onClose: () => void; draft: HotelViewDraft }) => {
    const [ scope, setScope ] = useState('current');
    const everything = scope === 'everything';
    const { data: preview, error, isFetching } = useHabboHotelView(open, everything);
    const fetchPictures = useFetchHotelViewPictures();
    const [ removeMissing, setRemoveMissing ] = useState(false);
    const [ copyPictures, setCopyPictures ] = useState(true);
    const variables = useMemo(() => (preview?.variables ?? []).filter(x => x.value !== x.current), [ preview ]);
    const keys = useMemo(() => textKeysOf(preview?.variables ?? []), [ preview ]);
    const { data: texts, error: textsError } = useHabboHotelViewTexts(keys, open && !!preview);
    const textChanges = (texts?.texts ?? []).filter(x => x.value !== x.current);
    const missing = preview?.missing ?? [];
    const pictures = preview?.pictures ?? [];
    const copied = copyPictures ? pictures : [];
    const total = variables.length + textChanges.length + (removeMissing ? missing.length : 0);
    const missingWords = everything ? 'Habbo has none of' : 'Habbo\'s current view doesn\'t have';

    // What is the hotel's alone differs by how much is taken: removing it is asked again.
    const takeScope = (value: string) => {
        setScope(value);
        setRemoveMissing(false);
    };

    const take = () => {
        draft.setMany({
            ...Object.fromEntries(variables.map(x => [ x.key, x.value ])),
            ...(removeMissing ? Object.fromEntries(missing.map(key => [ key, null ])) : {}),
        });

        for (const text of textChanges)
            draft.setPhrase(text.key, text.value);

        if (copied.length > 0)
            fetchPictures.mutate(copied, {
                onSuccess: () => toast(`Copying ${plural(copied.length, 'picture')} from Habbo: follow it on the Assets page, then publish the assets for players to see them.`),
                onError: toastError,
            });

        onClose();
    };

    return (
        <Modal open={open} onClose={onClose} title={preview ? `Habbo's hotel view, from habbo.${preview.domain}` : 'Habbo\'s hotel view'} className="sm:h-fit! sm:max-w-4xl">
            <div className="flex flex-col items-start gap-2 border-b border-line px-4 py-3 sm:px-5">
                <Segmented label="How much to take" value={scope} onChange={takeScope} options={SCOPES} />
                <p className="text-xs text-muted">{SCOPES.find(x => x.value === scope)?.what}</p>
            </div>
            {error && <ModalBody><ErrorNotice error={error} /></ModalBody>}
            {!preview && !error && <Loading />}
            {preview && (
                <div className="flex flex-col">
                    <p className="px-4 py-3 text-ui text-muted sm:px-5">
                        What Habbo's has that yours doesn't. Taking it puts it among your changes: look at it in the preview, then save it as any edit, or discard it.
                    </p>
                    <div className="max-h-[45dvh] overflow-y-auto border-y border-line">
                        {variables.length === 0 && textChanges.length === 0 && missing.length === 0 && <EmptyState>Yours has all of it already.</EmptyState>}
                        {variables.length > 0 && (
                            <Section title="Variables" count={variables.length}>
                                {variables.map(entry => <Change key={entry.key} entry={entry} />)}
                            </Section>
                        )}
                        {textChanges.length > 0 && (
                            <Section title="Texts its promos show" count={textChanges.length}>
                                {textChanges.map(entry => <Change key={entry.key} entry={entry} text />)}
                            </Section>
                        )}
                        {missing.length > 0 && (
                            <Section title={`Yours that ${missingWords}`} count={missing.length}>
                                {missing.map(key => (
                                    <li key={key} className="grid gap-x-3 px-4 py-2.5 sm:grid-cols-[4.5rem_minmax(10rem,1fr)]">
                                        <span><Badge tone={removeMissing ? 'red' : 'neutral'}>{removeMissing ? 'remove' : 'kept'}</Badge></span>
                                        <span className="min-w-0 truncate font-mono text-xs">{key}</span>
                                    </li>
                                ))}
                            </Section>
                        )}
                    </div>
                    {textsError && <div className="px-4 pt-3 sm:px-5"><ErrorNotice error={textsError} /></div>}
                    <div className="flex flex-col gap-3 px-4 py-3 sm:px-5">
                        {keys.length > 0 && (
                            <p className="text-xs text-muted">
                                {texts?.checkedAt
                                    ? `Texts from Habbo's texts as last found, ${fromNow(texts.checkedAt)}.`
                                    : texts ? 'Habbo\'s texts haven\'t been found yet: check Habbo on the Sync & publish page to bring the promos\' words too.' : 'Reading Habbo\'s texts…'}
                            </p>
                        )}
                        {pictures.length > 0 && (
                            <Checkbox
                                label={`Copy the ${plural(pictures.length, 'picture')} your image library doesn't have`}
                                hint="They are copied from Habbo at once, whether or not you save the rest, and every sync keeps them after. A publish sends them to your asset host and points image.library.url there, for players to load them from it."
                                checked={copyPictures}
                                onChange={setCopyPictures}
                            />
                        )}
                        {missing.length > 0 && (
                            <Checkbox
                                label={`Also remove the ones of yours ${missingWords}`}
                                hint="Your own promos and slots go with them; leave it off to keep them."
                                checked={removeMissing}
                                onChange={setRemoveMissing}
                            />
                        )}
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button variant="ghost" onClick={onClose}>Cancel</Button>
                            <Button icon={<CloudDownload />} disabled={(total === 0 && copied.length === 0) || isFetching} onClick={take}>
                                {total > 0 ? `Take ${plural(total, 'change')}` : copied.length > 0 ? `Copy ${plural(copied.length, 'picture')}` : 'Nothing to take'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </Modal>
    );
};
