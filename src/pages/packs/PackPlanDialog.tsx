import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PackageCheck } from 'lucide-react';
import { useId, useState } from 'react';

import { useCatalogTree } from '#/api/catalog';
import { PACK_PLAN_KEY, type PackChoices, type PackInstallOptions, type PackItem, type PackReport as Report, type PackResult, type PackSource, planPack, useInstallPack } from '#/api/packs';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { Button, Checkbox, ErrorNotice, Input, Labeled, Loading, SuccessNotice } from '#/components/ui';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { PageSelect } from '#/pages/catalog/fields';

import { PackConflicts } from './PackConflicts';
import { PackReport } from './PackReport';

/** The section whose items are whole rooms. */
const ROOMS = 'rooms';

/** The section whose items are catalog pages. */
const CATALOG_PAGES = 'catalog-pages';

const itemsOf = (report: Report | null | undefined, section: string): PackItem[] =>
    report?.sections.find(x => x.section === section)?.items ?? [];

/** Whether the report names a catalog page the pack gave and no longer has, or deletes one: the only rows an install may delete. */
const dropsAny = (report: Report | null | undefined) =>
    itemsOf(report, CATALOG_PAGES).some(item => item.outcome === 'dropped' || item.outcome === 'pruned');

/** The items of a section that are still to be made: how they are made is theirs to be told. */
const toMake = (report: Report | null | undefined, section: string) =>
    itemsOf(report, section).filter(item => item.outcome === 'given' || item.outcome === 'waiting' || item.outcome === 'refused');

/** Whether the install saves a catalog page, which players see once the catalog is published. */
const savesPages = (report: Report | null | undefined) =>
    itemsOf(report, CATALOG_PAGES).some(item => item.outcome === 'given' || item.outcome === 'updated');

/**
 * Installs a pack, chosen from disk or one the hotel has, after its plan. The server is first
 * asked what would happen, which changes nothing; only then is it installed, and what it did is
 * shown in place of the plan. What staff changed, what is the hotel's own and what staff deleted
 * come first, each with the hotel's value beside the pack's and a tick for the pack's
 * (`PackConflicts`). A pack that brings rooms asks whose they become (the hotel's owner unless a
 * player is named, and whoever was named before on a later install), and a room that waits for
 * furni the hotel lacks can be built without them. One that brings catalog pages asks which page
 * the new ones go under, for those that name no page the hotel has, and whether the catalog is
 * published with them. Pages it gave before and no longer has stay unless staff tick to delete
 * them. Each choice plans again, so what is confirmed is what is shown.
 */
export const PackPlanDialog = ({ source, onClose }: { source: PackSource; onClose: () => void }) => {
    const id = useId();
    const install = useInstallPack();
    const [ choices, setChoices ] = useState<PackChoices>({});
    // Null until staff type one: the server then goes by whoever was named before.
    const [ owner, setOwner ] = useState<string | null>(null);
    const [ withoutFurni, setWithoutFurni ] = useState(false);
    const [ catalogParentId, setCatalogParentId ] = useState<number | null>(null);
    const [ publishCatalog, setPublishCatalog ] = useState(false);
    const [ prune, setPrune ] = useState(false);
    const [ done, setDone ] = useState<PackResult | null>(null);
    const roomOwner = useDebounced(owner === null ? null : owner.trim());
    // A row of ticks is one plan: each sends the whole package again.
    const chosen = useDebounced(choices, 500);
    const options: PackInstallOptions = { choices: chosen, roomOwner, roomsWithoutMissingFurni: withoutFurni, catalogParentId, publishCatalog, prune };
    // The plan before stays up while the next is asked for, so a field being typed in is not taken away.
    const planned = useQuery({
        queryKey: [ PACK_PLAN_KEY, id, options ],
        queryFn: () => planPack(source, options),
        gcTime: 0,
        staleTime: Infinity,
        retry: false,
        placeholderData: keepPreviousData,
    });
    const plan = planned.data;
    const report = plan?.report;
    const rooms = toMake(report, ROOMS);
    const pages = toMake(report, CATALOG_PAGES);
    // Read only for a pack that brings pages; without it they go where the pack says, or become tabs.
    const tree = useCatalogTree(catalogParentId !== null || pages.length > 0);
    // What is typed or ticked is planned before it can be confirmed.
    const settling = choices !== chosen || (owner !== null && owner.trim() !== roomOwner);
    const running = install.isPending;
    const name = plan?.name ? `${plan.name} ${plan.version}` : source.name;
    const title = done ? `Installed ${name}` : plan?.replaces ? `Update ${name}?` : `Install ${name}?`;

    return (
        <Modal open onClose={onClose} title={title} className="sm:h-fit! sm:max-w-2xl">
            <ModalBody
                data-testid="pack-plan"
                onSubmit={(event) => {
                    event.preventDefault();

                    if (!done)
                        install.mutate({ source, options }, { onSuccess: setDone });
                }}
            >
                {done
                    ? (
                            <>
                                <SuccessNotice>{done.message}</SuccessNotice>
                                {done.report && <PackReport report={done.report} empty="It brought nothing." />}
                                <ModalActions>
                                    <Button type="button" onClick={onClose}>Done</Button>
                                </ModalActions>
                            </>
                        )
                    : (
                            <>
                                {planned.isPending && <Loading />}
                                {planned.error && <ErrorNotice error={planned.error} />}
                                {plan && report && (
                                    <div className={cx('flex flex-col gap-4 transition-opacity', planned.isFetching && 'opacity-60')}>
                                        <p className="text-sm">{plan.message}</p>
                                        <PackConflicts report={report} choices={choices} onChange={setChoices} disabled={running} />
                                        <PackReport report={report} empty="It brings nothing." choosing />
                                    </div>
                                )}
                                {(prune || dropsAny(report)) && (
                                    <Checkbox
                                        label="Delete the catalog pages it gave before and no longer has"
                                        hint="Only pages still as it gave them. One staff changed stays, and the catalog is backed up first."
                                        checked={prune}
                                        onChange={setPrune}
                                        disabled={running}
                                    />
                                )}
                                {(owner !== null || rooms.length > 0) && (
                                    <Labeled label="Its rooms are built for" hint="A player's name; left empty, the hotel's owner. The rooms and everything in them become theirs.">
                                        <Input
                                            value={owner ?? report?.roomOwner ?? ''}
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
                                {(publishCatalog || savesPages(report)) && (
                                    <Checkbox
                                        label="Publish the catalog once its pages are saved"
                                        hint="Every unpublished catalog edit goes live with them, not only this pack's. Unticked, its pages wait for the next publish."
                                        checked={publishCatalog}
                                        onChange={setPublishCatalog}
                                        disabled={running}
                                    />
                                )}
                                {install.error && <ErrorNotice error={install.error} />}
                                <ModalActions>
                                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                                    <Button type="submit" icon={<PackageCheck />} disabled={!report || planned.isFetching || planned.isError || settling || running}>{plan?.replaces ? 'Update' : 'Install'}</Button>
                                </ModalActions>
                            </>
                        )}
            </ModalBody>
        </Modal>
    );
};
