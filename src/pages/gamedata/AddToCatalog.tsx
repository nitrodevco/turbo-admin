import { PackagePlus, Send } from 'lucide-react';
import { useState } from 'react';

import { catalogCalls, useCatalogEdit, useCatalogTree } from '#/api/catalog';
import type { FurnitureCreated } from '#/api/gamedata';
import { toast, toastError } from '#/components/toast';
import { Button, ErrorNotice, Loading } from '#/components/ui';
import { PageSelect, type Price, PriceFields } from '#/pages/catalog/fields';

import { FieldGroup } from './parts';

/** Puts furni just made on a catalog page, an offer each at one price. */
export const AddToCatalog = ({ made }: { made: FurnitureCreated }) => {
    const tree = useCatalogTree();
    const [ target, setTarget ] = useState<number | null>(null);
    const [ price, setPrice ] = useState<Price>({ costCredits: 3, costCurrency: 0, currencyTypeId: null });
    const [ added, setAdded ] = useState(false);
    const add = useCatalogEdit(catalogCalls.addFurni);
    const publish = useCatalogEdit(catalogCalls.publish);

    const submit = () => {
        if (!target)
            return;

        add.mutate([ target, { definitionIds: made.ids, ...price, clubLevel: 0, canGift: true, visible: true, sortBy: null } ], {
            onSuccess: (done) => {
                toast(`Added ${done.done} to the catalog. Publish to put them live.`);
                setAdded(true);
            },
            onError: toastError,
        });
    };

    return (
        <FieldGroup title="Add to the catalog">
            {tree.error && <ErrorNotice error={tree.error} />}
            {!tree.data && !tree.error && <Loading />}
            {tree.data && (
                <div className="flex flex-col gap-3">
                    <p className="text-xs text-muted">{`An offer for each of the ${made.ids.length} on one page, at one price. Nothing reaches players until the catalog is published.`}</p>
                    <div className="flex flex-wrap items-center gap-2">
                        <PageSelect tree={tree.data} value={target} onChange={setTarget} className="flex-1 sm:w-64 sm:flex-none" />
                        <PriceFields tree={tree.data} value={price} onChange={setPrice} />
                        <Button icon={<PackagePlus />} disabled={!tree.data.canManage || !target || added || add.isPending || (price.costCurrency > 0 && !price.currencyTypeId)} onClick={submit}>
                            {add.isPending ? 'Adding…' : added ? 'Added' : 'Add to catalog'}
                        </Button>
                    </div>
                    {added && (
                        <div className="flex items-center gap-2">
                            <Button
                                variant="secondary"
                                icon={<Send />}
                                disabled={publish.isPending}
                                onClick={() => publish.mutate([], { onSuccess: () => toast('The catalog is published.'), onError: toastError })}
                            >
                                {publish.isPending ? 'Publishing…' : 'Publish the catalog'}
                            </Button>
                            <span className="text-xs text-muted">Publishes every change waiting in the catalog, not only these.</span>
                        </div>
                    )}
                </div>
            )}
        </FieldGroup>
    );
};
