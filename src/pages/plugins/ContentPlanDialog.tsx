import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type ReactNode, useId, useState } from 'react';

import { useCatalogTree } from '#/api/catalog';
import type { PluginActionResponse, PluginContentChoices, PluginContentItem, PluginContentReport } from '#/api/plugins';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast } from '#/components/toast';
import { Button, Checkbox, ErrorNotice, Input, Labeled, Loading, SuccessNotice } from '#/components/ui';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { PageSelect } from '#/pages/catalog/fields';

import { ContentReport } from './ContentReport';

/** Whether any item of the report is kept as the hotel's own, which replacing would change. */
const keepsAny = (report: PluginContentReport | null | undefined) =>
    !!report?.sections.some(section => section.items.some(item => item.outcome === 'kept'));

/** Whether the report names a row the plugin gave that its pack no longer has, or deletes one. */
const dropsAny = (report: PluginContentReport | null | undefined) =>
    !!report?.sections.some(section => section.items.some(item => item.outcome === 'dropped' || item.outcome === 'pruned'));

/** The section whose items are whole rooms. */
const ROOMS = 'rooms';

/** The section whose items are catalog pages. */
const CATALOG_PAGES = 'catalog-pages';

/** The items of a section of the report that are still to be made: how they are made is theirs to be told. */
const toMake = (report: PluginContentReport | null | undefined, name: string): PluginContentItem[] =>
    report?.sections.find(section => section.section === name)?.items.filter(item => item.outcome === 'given' || item.outcome === 'waiting' || item.outcome === 'refused') ?? [];

/** Whether the install saves a catalog page, which players see once the catalog is published. */
const savesPages = (report: PluginContentReport | null | undefined) =>
    !!report?.sections.find(section => section.section === CATALOG_PAGES)?.items.some(item => item.outcome === 'given' || item.outcome === 'updated');

/**
 * The plan step of whatever installs a plugin's content: a package chosen from disk, a rollback,
 * or a plugin's content installed again. The server is first asked what would happen (`plan`,
 * which changes nothing): whether the package installs at all, and what becomes of each item of
 * its content. Only then is it done (`run`), and what it did is shown in place of the plan. Rows
 * the hotel keeps as its own are left alone unless staff tick to replace them, which plans again.
 * A plugin that brings rooms asks whose they become (the hotel's owner unless a player is named,
 * and whoever was named before on a later install), and a room that waits for furni the hotel
 * lacks can be built without them. A plugin that brings catalog pages asks which page the new
 * ones go under, for those that name no page the hotel has (a tab unless one is chosen), and
 * whether the catalog is published with them. Rows it gave before that its pack no longer has
 * stay unless staff tick to delete them. Each choice plans again, so what is confirmed is what
 * is shown.
 */
export const ContentPlanDialog = ({ title, note, confirm, icon, plan, run, onClose }: {
    title: string;
    note?: ReactNode;
    confirm: string;
    icon: ReactNode;
    plan: (choices: PluginContentChoices) => Promise<PluginActionResponse>;
    run: (choices: PluginContentChoices) => Promise<PluginActionResponse>;
    onClose: () => void;
}) => {
    const id = useId();
    const [ overwrite, setOverwrite ] = useState(false);
    // Null until staff type one: the server then goes by whoever was named before.
    const [ owner, setOwner ] = useState<string | null>(null);
    const [ withoutFurni, setWithoutFurni ] = useState(false);
    const [ catalogParentId, setCatalogParentId ] = useState<number | null>(null);
    const [ publishCatalog, setPublishCatalog ] = useState(false);
    const [ prune, setPrune ] = useState(false);
    const [ running, setRunning ] = useState(false);
    const [ failure, setFailure ] = useState<unknown>(null);
    const [ done, setDone ] = useState<PluginActionResponse | null>(null);
    const roomOwner = useDebounced(owner === null ? null : owner.trim());
    const choices: PluginContentChoices = { overwrite, roomOwner, roomsWithoutMissingFurni: withoutFurni, catalogParentId, publishCatalog, prune };
    // Not under the plugins' key: the list being read again after the install must not plan again.
    // The plan before stays up while the next is asked for, so a field being typed in is not taken away.
    const planned = useQuery({
        queryKey: [ 'plugin-plan', id, overwrite, roomOwner, withoutFurni, catalogParentId, publishCatalog, prune ],
        queryFn: () => plan(choices),
        gcTime: 0,
        staleTime: Infinity,
        retry: false,
        placeholderData: keepPreviousData,
    });
    const rooms = toMake(planned.data?.content, ROOMS);
    const pages = toMake(planned.data?.content, CATALOG_PAGES);
    // Read only for a plugin that brings pages; without it they go where their pack says, or become tabs.
    const tree = useCatalogTree(catalogParentId !== null || pages.length > 0);
    // What is typed is planned before it can be confirmed.
    const settling = owner !== null && owner.trim() !== roomOwner;

    const submit = async () => {
        setRunning(true);
        setFailure(null);

        try {
            const result = await run(choices);

            if (result.content) {
                setDone(result);

                return;
            }

            toast(result.message);
            onClose();
        } catch (error) {
            setFailure(error);
        } finally {
            setRunning(false);
        }
    };

    return (
        <Modal open onClose={onClose} title={title} className="sm:h-fit! sm:max-w-xl">
            <ModalBody
                data-testid="plugin-plan"
                onSubmit={(event) => {
                    event.preventDefault();
                    void submit();
                }}
            >
                {done
                    ? (
                            <>
                                <SuccessNotice>{done.message}</SuccessNotice>
                                {done.content && <ContentReport report={done.content} empty="It brought no content." />}
                                <ModalActions>
                                    <Button onClick={onClose}>Done</Button>
                                </ModalActions>
                            </>
                        )
                    : (
                            <>
                                {note && <p className="text-sm text-muted">{note}</p>}
                                {planned.isPending && <Loading />}
                                {planned.error && <ErrorNotice error={planned.error} />}
                                {planned.data && (
                                    <div className={cx('flex flex-col gap-4 transition-opacity', planned.isFetching && 'opacity-60')}>
                                        <p className="text-sm">{planned.data.message}</p>
                                        {planned.data.content && <ContentReport report={planned.data.content} empty="It brings no content." />}
                                    </div>
                                )}
                                {(overwrite || keepsAny(planned.data?.content)) && (
                                    <Checkbox
                                        label="Replace the rows the hotel keeps as its own"
                                        hint="A row that differs from the plugin's takes the plugin's values. What staff deleted stays deleted."
                                        checked={overwrite}
                                        onChange={setOverwrite}
                                        disabled={running}
                                    />
                                )}
                                {(prune || dropsAny(planned.data?.content)) && (
                                    <Checkbox
                                        label="Delete what it gave before and no longer has"
                                        hint="Only rows still as it gave them. One staff changed stays, and the catalog is backed up before a page is deleted."
                                        checked={prune}
                                        onChange={setPrune}
                                        disabled={running}
                                    />
                                )}
                                {(owner !== null || rooms.length > 0) && (
                                    <Labeled label="Its rooms are built for" hint="A player's name; left empty, the hotel's owner. The rooms and everything in them become theirs.">
                                        <Input
                                            value={owner ?? planned.data?.content?.roomOwner ?? ''}
                                            onChange={event => setOwner(event.target.value)}
                                            placeholder="The hotel's owner"
                                            autoComplete="off"
                                            disabled={running}
                                            className="w-full sm:w-64"
                                            data-testid="plan-room-owner"
                                        />
                                    </Labeled>
                                )}
                                {(withoutFurni || rooms.some(room => room.outcome === 'waiting')) && (
                                    <Checkbox
                                        label="Build its rooms without the furni the hotel lacks"
                                        hint="Those furni are left out of the rooms for good. Unticked, such a room waits and is built once the hotel has them."
                                        checked={withoutFurni}
                                        onChange={setWithoutFurni}
                                        disabled={running}
                                    />
                                )}
                                {tree.data && (catalogParentId !== null || pages.length > 0) && (
                                    <Labeled label="Its new catalog pages go under" hint="A page that names a page the hotel has goes there. The rest go under the page chosen here, and can be moved afterwards.">
                                        <PageSelect tree={tree.data} value={catalogParentId} onChange={setCatalogParentId} placeholder="A new tab each" className="w-full sm:w-64" />
                                    </Labeled>
                                )}
                                {(publishCatalog || savesPages(planned.data?.content)) && (
                                    <Checkbox
                                        label="Publish the catalog once its pages are saved"
                                        hint="Every unpublished catalog edit goes live with them, not only this plugin's. Unticked, its pages wait for the next publish."
                                        checked={publishCatalog}
                                        onChange={setPublishCatalog}
                                        disabled={running}
                                    />
                                )}
                                {failure !== null && <ErrorNotice error={failure} />}
                                <ModalActions>
                                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                                    <Button type="submit" icon={icon} disabled={!planned.data || planned.isFetching || planned.isError || settling || running}>{confirm}</Button>
                                </ModalActions>
                            </>
                        )}
            </ModalBody>
        </Modal>
    );
};
