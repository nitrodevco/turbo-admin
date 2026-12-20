import { Package } from 'lucide-react';
import { useState } from 'react';

import { downloadPluginPackage, type PluginContentSelection } from '#/api/noCode';
import { type PluginContentSectionInfo, useContentKeys, useContentSections } from '#/api/plugins';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Button, Checkbox, ErrorNotice, Input, Labeled, Loading, WarningNotice } from '#/components/ui';

/** What is taken of one section: nothing (undefined), every row (null), or the rows under these keys. */
type Choice = string[] | null | undefined;

/** The ids in what was typed, each once: `12, 345` or one a line. */
const idsOf = (text: string) => [ ...new Set(text.split(/\D+/).filter(Boolean).map(id => String(Number(id)))) ];

/**
 * One kind of hotel data whose rows are not offered to choose from (rooms: a hotel has too many):
 * the ones to carry are named by the id the hotel knows them by.
 */
const IdsChoice = ({ section, value, onChange }: { section: PluginContentSectionInfo; value: Choice; onChange: (value: Choice) => void }) => {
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
const SectionChoice = ({ section, value, onChange }: { section: PluginContentSectionInfo; value: Choice; onChange: (value: Choice) => void }) => {
    const choosing = Array.isArray(value);
    const keys = useContentKeys(section.name, choosing);

    return (
        <li className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Checkbox label={section.title} checked={value !== undefined} onChange={checked => onChange(checked ? null : undefined)} />
                {value !== undefined && (
                    <button type="button" className="text-xs text-accent hover:underline" onClick={() => onChange(choosing ? null : [])}>
                        {choosing ? 'Take every row' : 'Choose rows'}
                    </button>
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
 * Makes a data plugin of a theme or the hotel's own changes as this hotel has them: a zip another
 * hotel installs on its Plugins page. A theme's carries this hotel's style values as its defaults.
 * It may carry hotel data too (room models, the navigator's lists, currencies...), each kind whole
 * or row by row, for the kinds the staff member may see; rooms are named by their id. As a `pack`
 * it holds that data and nothing else, so it needs some. A `preset` opens it with a key, a name
 * and data already chosen, as a room's Export does with that room.
 */
export const PackageDialog = ({ pluginKey, pack = false, preset, open, onClose }: {
    pluginKey: string;
    pack?: boolean;
    preset?: { key: string; name: string; content: Record<string, string[] | null> };
    open: boolean;
    onClose: () => void;
}) => {
    const [ key, setKey ] = useState(preset?.key ?? (pack ? 'my-pack' : `${pluginKey === 'hotel' ? 'our' : 'my'}-${pluginKey}`));
    const [ name, setName ] = useState(preset?.name ?? '');
    const [ version, setVersion ] = useState('1.0.0');
    const [ busy, setBusy ] = useState(false);
    const [ chosen, setChosen ] = useState<Record<string, Choice>>(preset?.content ?? {});
    const sections = useContentSections(open);
    const offered = (sections.data ?? []).filter(section => section.canExport);
    const content: PluginContentSelection[] = offered
        .map(section => ({ section: section.name, keys: chosen[section.name] }))
        .filter((x): x is PluginContentSelection => x.keys === null || (Array.isArray(x.keys) && x.keys.length > 0));

    return (
        <Modal title={pack ? 'Make a pack' : 'Make a plugin'} open={open} onClose={onClose} className="sm:h-fit! sm:max-w-lg">
            <ModalBody
                onSubmit={(event) => {
                    event.preventDefault();
                    setBusy(true);
                    downloadPluginPackage(pluginKey, { key: key.trim(), name: name.trim(), version: version.trim(), author: null, content, contentOnly: pack })
                        .then(() => {
                            toast(`${key}-${version}.zip: made.`);
                            onClose();
                        })
                        .catch(toastError)
                        .finally(() => setBusy(false));
                }}
            >
                <p className="text-sm text-muted">
                    {pack
                        ? 'A data plugin holding the hotel data chosen here and nothing else: install the zip on another hotel\'s Plugins page.'
                        : 'A data plugin with no code: install the zip on another hotel\'s Plugins page.'}
                </p>
                <Labeled label="Key" hint="Letters, digits, '.', '_' and '-'.">
                    <Input value={key} onChange={event => setKey(event.target.value)} className="w-full font-mono" />
                </Labeled>
                <Labeled label="Name">
                    <Input value={name} onChange={event => setName(event.target.value)} placeholder={pack ? 'Our rooms' : 'Our theme'} className="w-full" />
                </Labeled>
                <Labeled label="Version">
                    <Input value={version} onChange={event => setVersion(event.target.value)} className="w-32" />
                </Labeled>
                {pack && sections.error && <ErrorNotice error={sections.error} />}
                {pack && sections.isPending && <Loading />}
                {pack && sections.data && offered.length === 0 && (
                    <WarningNotice>You may not package any of the hotel&apos;s data: each kind needs the node that shows it in the panel.</WarningNotice>
                )}
                {offered.length > 0 && (
                    <Labeled label="Hotel data" hint={pack ? 'Installed on the other hotel as its own rows.' : 'Optional. Installed on the other hotel as its own rows.'} group>
                        <ul className="flex flex-col gap-2" data-testid="package-content">
                            {offered.map((section) => {
                                const Row = section.listed ? SectionChoice : IdsChoice;

                                return <Row key={section.name} section={section} value={chosen[section.name]} onChange={value => setChosen(was => ({ ...was, [section.name]: value }))} />;
                            })}
                        </ul>
                    </Labeled>
                )}
                <ModalActions>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon={<Package />} disabled={busy || !key.trim() || !name.trim() || !version.trim() || (pack && content.length === 0)}>Download the zip</Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};
