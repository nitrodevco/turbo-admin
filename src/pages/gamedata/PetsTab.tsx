import { ChevronRight, PawPrint } from 'lucide-react';
import { useState } from 'react';

import { usePetBundles } from '#/api/bundles';
import { usePets } from '#/api/content';
import type { GamedataStatus } from '#/api/gamedata';
import { useMe } from '#/api/queries';
import { PetHead } from '#/components/PetHead';
import { Panel } from '#/components/ui';
import { plural } from '#/lib/plural';
import { BundleKindTab } from '#/pages/assets/BundleKindTab';

import { type OpenPet, PetEditor } from './PetEditor';

/**
 * The pet types the hotel has palettes or lines for and no bundle to draw them from: listed over
 * the bundles, so each can still be opened and edited. Nothing while every type has its bundle.
 */
const WithoutBundle = ({ onOpen }: { onOpen: (pet: OpenPet) => void }) => {
    const canView = useMe().data?.canViewContent ?? false;
    const { data: pets } = usePets(canView);
    const { data: bundles } = usePetBundles(canView);

    if (!pets || !bundles)
        return null;

    const carried = new Set(bundles.flatMap(x => x.ids));
    const types = [ ...new Set([ ...pets.breeds.map(x => x.typeId), ...pets.speech.map(x => x.typeId) ]) ]
        .filter((x): x is number => x !== null && !carried.has(x))
        .sort((a, b) => a - b);

    if (types.length === 0)
        return null;

    return (
        <Panel title="Without a bundle" count={types.length} description="The hotel has palettes or lines for these types, and no pet bundle carries them.">
            <ul className="divide-y divide-line">
                {types.map(typeId => (
                    <li key={typeId}>
                        <button
                            type="button"
                            onClick={() => onOpen({ typeId, bundle: null })}
                            className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-subtle/60 focus-visible:bg-subtle focus-visible:outline-none sm:px-4"
                        >
                            <PetHead typeId={typeId} paletteId={pets.breeds.find(x => x.typeId === typeId)?.paletteId ?? 0} fallback={<PawPrint className="size-4 text-muted" aria-hidden />} />
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span className="truncate font-mono text-ui font-medium">{`type ${typeId}`}</span>
                                <span className="truncate font-mono text-2xs text-muted">
                                    {`${plural(pets.breeds.filter(x => x.typeId === typeId).length, 'palette')} · ${plural(pets.speech.filter(x => x.typeId === typeId).length, 'line')}`}
                                </span>
                            </span>
                            <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                        </button>
                    </li>
                ))}
            </ul>
        </Panel>
    );
};

/**
 * The library's pets: a pet type per bundle, laid out as every kind's tab is. A type opens to its
 * editor - its palettes, the lines it says and its bundle - as a furniture opens to its own.
 */
export const PetsTab = ({ status, canManage }: { status: GamedataStatus; canManage: boolean }) => {
    const [ open, setOpen ] = useState<OpenPet | null>(null);

    return (
        <>
            <WithoutBundle onOpen={setOpen} />
            <BundleKindTab kind="pet" status={status} canManage={canManage} onOpen={bundle => setOpen({ typeId: bundle.ids[0] ?? null, bundle: bundle.name })} />
            <PetEditor pet={open} canManageAssets={canManage} onClose={() => setOpen(null)} />
        </>
    );
};
