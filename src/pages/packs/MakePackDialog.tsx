import { Package } from 'lucide-react';
import { useState } from 'react';

import { downloadPack, type PackSectionInfo, type PackSelection, usePackKeys, usePackSections } from '#/api/packs';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Button, Checkbox, ErrorNotice, Input, Labeled, Loading, TextButton, WarningNotice } from '#/components/ui';

/** What is taken of one section: nothing (undefined), every row (null), or the rows under these keys. */
type Choice = string[] | null | undefined;

/** The ids in what was typed, each once: `12, 345` or one a line. */
const idsOf = (text: string) => [ ...new Set(text.split(/\D+/).filter(Boolean).map(id => String(Number(id)))) ];

/**
 * One kind of hotel data whose rows are not offered to choose from (rooms: a hotel has too many):
 * the ones to carry are named by the id the hotel knows them by.
 */
const IdsChoice = ({ section, value, onChange }: { section: PackSectionInfo; value: Choice; onChange: (value: Choice) => void }) => {
    const [ text, setText ] = useState((value ?? []).join(', '));

    return (
        <li className="flex flex-col gap-1.5">
            <Checkbox label={section.title} checked={value !== undefined} onChange={checked => onChange(checked ? idsOf(text) : undefined)} />
            {value !== undefined && (
                <div className="ml-6 flex flex-col gap-1">
                    <Input
                        value={text}
                        onChange={(event) => {
                            setText(event.target.value);
                            onChange(idsOf(event.target.value));
                        }}
                        placeholder="12, 345"
                        aria-label={`${section.title}: their ids`}
                        className="w-full font-mono"
                    />
                    <span className="text-xs text-muted">Their ids, separated by commas: the number in the address of each one&apos;s page.</span>
                </div>
            )}
        </li>
    );
};

/** One kind of hotel data to carry: all of its rows, or the ones ticked once "Choose rows" lists them. */
const SectionChoice = ({ section, value, onChange }: { section: PackSectionInfo; value: Choice; onChange: (value: Choice) => void }) => {
    const choosing = Array.isArray(value);
    const keys = usePackKeys(section.name, choosing);

    return (
        <li className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Checkbox label={section.title} checked={value !== undefined} onChange={checked => onChange(checked ? null : undefined)} />
                {value !== undefined && (
                    <TextButton type="button" className="text-xs" onClick={() => onChange(choosing ? null : [])}>
                        {choosing ? 'Take every row' : 'Choose rows'}
                    </TextButton>
                )}
            </div>
            {choosing && keys.isPending && <Loading />}
            {choosing && keys.error && <ErrorNotice error={keys.error} />}
            {choosing && keys.data && (keys.data.length === 0
                ? <p className="ml-6 text-xs text-muted">The hotel has none.</p>
                : (
                        <ul className="ml-6 grid max-h-44 gap-x-4 gap-y-1 overflow-y-auto sm:grid-cols-2">
                            {keys.data.map(key => (
                                <li key={key}>
                                    <Checkbox
                                        label={<code className="font-mono text-xs break-all">{key}</code>}
                                        checked={value.includes(key)}
                                        onChange={checked => onChange(checked ? [ ...value, key ] : value.filter(x => x !== key))}
                                    />
                                </li>
                            ))}
                        </ul>
                    ))}
        </li>
    );
};

/**
 * Makes a pack of the hotel's own data: room models, the navigator's lists, currencies, catalog
 * pages, rooms... each kind whole or row by row (rooms by their id), for the kinds the staff
 * member may see. Another hotel installs the zip on its Packs page. A `preset` opens it with a
 * key, a name and data already chosen, as a room's Export does with that room.
 */
export const MakePackDialog = ({ preset, onClose }: {
    preset?: { key: string; name: string; content: Record<string, string[] | null> };
    onClose: () => void;
}) => {
    const [ key, setKey ] = useState(preset?.key ?? 'my-pack');
    const [ name, setName ] = useState(preset?.name ?? '');
    const [ version, setVersion ] = useState('1.0.0');
    const [ author, setAuthor ] = useState('');
    const [ busy, setBusy ] = useState(false);
    const [ chosen, setChosen ] = useState<Record<string, Choice>>(preset?.content ?? {});
    const sections = usePackSections();
    const offered = (sections.data ?? []).filter(section => section.canExport);
    const content: PackSelection[] = offered
        .map(section => ({ section: section.name, keys: chosen[section.name] }))
        .filter((x): x is PackSelection => x.keys === null || (Array.isArray(x.keys) && x.keys.length > 0));

    return (
        <Modal title="Make a pack" open onClose={onClose} className="sm:h-fit! sm:max-w-lg">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    setBusy(true);
                    downloadPack({ key: key.trim(), name: name.trim(), version: version.trim(), author: author.trim() || null, content })
                        .then(() => {
                            toast(`${key.trim()}-${version.trim()}.zip: made.`);
                            onClose();
                        })
                        .catch(toastError)
                        .finally(() => setBusy(false));
                }}
            >
                <p className="text-sm text-muted">A zip of the data chosen here, which another hotel installs on its Packs page. Make it again with the same key and a higher version to update the hotels that have it.</p>
                <Labeled label="Key" hint="What tells it from other packs. Letters, digits, '.', '_' and '-'.">
                    <Input value={key} onChange={event => setKey(event.target.value)} className="w-full font-mono" />
                </Labeled>
                <Labeled label="Name">
                    <Input value={name} onChange={event => setName(event.target.value)} placeholder="Our rooms" className="w-full" />
                </Labeled>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Labeled label="Version">
                        <Input value={version} onChange={event => setVersion(event.target.value)} className="w-full" />
                    </Labeled>
                    <Labeled label="Author">
                        <Input value={author} onChange={event => setAuthor(event.target.value)} placeholder="Optional" className="w-full" />
                    </Labeled>
                </div>
                {sections.error && <ErrorNotice error={sections.error} />}
                {sections.isPending && <Loading />}
                {sections.data && offered.length === 0 && (
                    <WarningNotice>You may not pack any of the hotel&apos;s data: each kind needs the node that shows it in the panel.</WarningNotice>
                )}
                {offered.length > 0 && (
                    <Labeled label="What it holds" group>
                        <ul className="flex flex-col gap-2" data-testid="pack-content">
                            {offered.map((section) => {
                                const Row = section.listed ? SectionChoice : IdsChoice;

                                return <Row key={section.name} section={section} value={chosen[section.name]} onChange={value => setChosen(was => ({ ...was, [section.name]: value }))} />;
                            })}
                        </ul>
                    </Labeled>
                )}
                <ModalActions>
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Package />} disabled={busy || !key.trim() || !name.trim() || !version.trim() || content.length === 0}>Download the zip</Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};
