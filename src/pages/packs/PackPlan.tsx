import type { UseQueryResult } from '@tanstack/react-query';

import { useCatalogTree } from '#/api/catalog';
import type { PackItem, PackReport as Report, PackResult } from '#/api/packs';
import { Checkbox, ErrorNotice, Input, Labeled, Loading } from '#/components/ui';
import { cx } from '#/lib/cx';
import { PageSelect } from '#/pages/catalog/fields';

import { PackConflicts } from './PackConflicts';
import type { PackDraft } from './packDraft';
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
 * What installing a pack would do, item by item, and what staff choose about it. What staff
 * changed, what is the hotel's own and what staff deleted come first, each with the hotel's value
 * beside the pack's and a tick for the pack's (`PackConflicts`). A pack that brings rooms asks whose
 * they become (the hotel's owner unless a player is named, and whoever was named before on a later
 * install), and a room that waits for furni the hotel lacks can be built without them. One that
 * brings catalog pages asks which page the new ones go under, for those that name no page the hotel
 * has, and whether the catalog is published with them. Pages it gave before and no longer has stay
 * unless staff tick to delete them. Each choice plans again (`usePackPlan`), so what is confirmed is
 * what is shown.
 */
export const PackPlan = ({ planned, draft, onChange, disabled }: { planned: UseQueryResult<PackResult>; draft: PackDraft; onChange: (draft: PackDraft) => void; disabled: boolean }) => {
    const plan = planned.data;
    const report = plan?.report;
    const rooms = toMake(report, ROOMS);
    const pages = toMake(report, CATALOG_PAGES);
    // Read only for a pack that brings pages; without it they go where the pack says, or become tabs.
    const tree = useCatalogTree(draft.catalogParentId !== null || pages.length > 0);
    const set = (change: Partial<PackDraft>) => onChange({ ...draft, ...change });

    return (
        <>
            {planned.isPending && <Loading />}
            {planned.error && <ErrorNotice error={planned.error} />}
            {plan && report && (
                <div className={cx('flex flex-col gap-4 transition-opacity', planned.isFetching && 'opacity-60')}>
                    <p className="text-sm">{plan.message}</p>
                    <PackConflicts report={report} choices={draft.choices} onChange={choices => set({ choices })} disabled={disabled} />
                    <PackReport report={report} empty="It brings nothing." choosing />
                </div>
            )}
            {(draft.prune || dropsAny(report)) && (
                <Checkbox
                    label="Delete the catalog pages it gave before and no longer has"
                    hint="Only pages still as it gave them. One staff changed stays, and the catalog is backed up first."
                    checked={draft.prune}
                    onChange={prune => set({ prune })}
                    disabled={disabled}
                />
            )}
            {(draft.owner !== null || rooms.length > 0) && (
                <Labeled label="Its rooms are built for" hint="A player's name; left empty, the hotel's owner. The rooms and everything in them become theirs.">
                    <Input
                        value={draft.owner ?? report?.roomOwner ?? ''}
                        onChange={event => set({ owner: event.target.value })}
                        placeholder="The hotel's owner"
                        autoComplete="off"
                        disabled={disabled}
                        className="w-full sm:w-64"
                        data-testid="plan-room-owner"
                    />
                </Labeled>
            )}
            {(draft.withoutFurni || rooms.some(room => room.outcome === 'waiting')) && (
                <Checkbox
                    label="Build its rooms without what the hotel lacks"
                    hint="Those furni, clothes, effects and pets are left out of the rooms for good. Unticked, such a room waits and is built once the hotel has them."
                    checked={draft.withoutFurni}
                    onChange={withoutFurni => set({ withoutFurni })}
                    disabled={disabled}
                />
            )}
            {tree.data && (draft.catalogParentId !== null || pages.length > 0) && (
                <Labeled label="Its new catalog pages go under" hint="A page that names a page the hotel has goes there. The rest go under the page chosen here, and can be moved afterwards.">
                    <PageSelect tree={tree.data} value={draft.catalogParentId} onChange={catalogParentId => set({ catalogParentId })} placeholder="A new tab each" className="w-full sm:w-64" />
                </Labeled>
            )}
            {(draft.publishCatalog || savesPages(report)) && (
                <Checkbox
                    label="Publish the catalog once its pages are saved"
                    hint="Every unpublished catalog edit goes live with them, not only this pack's. Unticked, its pages wait for the next publish."
                    checked={draft.publishCatalog}
                    onChange={publishCatalog => set({ publishCatalog })}
                    disabled={disabled}
                />
            )}
        </>
    );
};
