import { Shirt } from 'lucide-react';
import { useState } from 'react';

import { type ClothingBundle, useClothingBundles, useMakeClothing, useUnwornClothing } from '#/api/import';
import { OpenRow } from '#/components/RowList';
import { toast } from '#/components/toast';
import { Button, EmptyState, ErrorNotice, Loading, Panel } from '#/components/ui';
import { clothingFormOf, clothingProblem, pairUp, piecesOf } from '#/pages/import/clothing';
import { ClothingForm } from '#/pages/import/ClothingForm';

const Make = ({ bundles }: { bundles: ClothingBundle[] }) => {
    const [ form, setForm ] = useState(() => clothingFormOf(bundles));
    const make = useMakeClothing();
    const problem = clothingProblem(form);
    const giver = form.giver?.from === 'hotel' && form.pieces.some(x => x.access === 'owned') ? form.giver.id : null;

    return (
        <div className="flex flex-col gap-4">
            <ClothingForm bundles={bundles} form={form} onChange={setForm} offered={[]} folded={false} />
            {problem && <p className="text-xs text-warn">{problem}</p>}
            {make.error && <ErrorNotice error={make.error} />}
            <Button
                icon={<Shirt />}
                className="self-start"
                disabled={problem !== null || make.isPending}
                onClick={() => make.mutate({ pieces: piecesOf(form, bundles), furnitureId: giver }, { onSuccess: ids => toast(`Made ${ids.length === 1 ? 'the piece' : 'the pieces'} ${ids.join(', ')}.`) })}
            >
                {make.isPending ? 'Making…' : 'Make it wearable'}
            </Button>
        </div>
    );
};

const Unworn = ({ names }: { names: string[] }) => {
    const { data, error } = useClothingBundles(names);

    return (
        <>
            {error && <ErrorNotice error={error} />}
            {!data && !error && <Loading />}
            {data && <Make bundles={data} />}
        </>
    );
};

/**
 * The hotel's own clothing bundles no piece is made of: kept, and nobody can wear them. Each has
 * the form the Import page shows, which was skipped there.
 */
export const UnwornClothing = ({ canManage }: { canManage: boolean }) => {
    const { data, error } = useUnwornClothing();
    const [ open, setOpen ] = useState<string | null>(null);

    return (
        <Panel className="overflow-clip" title="Not wearable yet" count={data?.length} description="Uploaded clothing no piece is made of.">
            {error && <ErrorNotice error={error} />}
            {!data && !error && <Loading />}
            {data?.length === 0 && <EmptyState>Every clothing bundle of the hotel&apos;s own is worn by a piece.</EmptyState>}
            {data && data.length > 0 && (
                <ul className="divide-y divide-line">
                    {pairUp(data, x => x).map((names) => {
                        const key = names.join('+');

                        return (
                            <OpenRow key={key} open={canManage && open === key} onToggle={() => setOpen(open === key ? null : key)} summary={<span className="font-mono text-ui">{names.join(' and ')}</span>}>
                                <Unworn names={names} />
                            </OpenRow>
                        );
                    })}
                </ul>
            )}
        </Panel>
    );
};
