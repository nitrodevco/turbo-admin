import type { AssetBundle, BundleKind } from '#/api/bundles';
import type { GamedataStatus } from '#/api/gamedata';
import { WaitingFromHabbo } from '#/pages/gamedata/frame';

import { BundleList } from './BundleList';
import { useFoundChecks } from './checkLists';
import { CheckCard } from './Checks';

/** The checks about each kind's bundles that its own tab shows. */
const KIND_CHECKS: Record<BundleKind, string[]> = {
    furniture: [ 'furniture-missing', 'furniture-unused' ],
    figure: [],
    effect: [ 'effects-missing' ],
    pet: [ 'pets-missing' ],
    template: [],
    room: [],
    'furni-icon': [],
    'catalog-icon': [],
    badge: [],
    'catalog-image': [],
    sound: [],
    'library-image': [],
};

/**
 * A kind of bundle with no gamedata file of its own to edit (effects, pets, badges), laid out as
 * every kind's tab is: what Habbo has that the hotel lacks, what the checks found, then the
 * bundles. With `onOpen`, a bundle opens to what the tab has for it instead of its files.
 */
export const BundleKindTab = ({ kind, status, canManage, onOpen }: { kind: BundleKind; status: GamedataStatus; canManage: boolean; onOpen?: (bundle: AssetBundle) => void }) => {
    const { items } = useFoundChecks(KIND_CHECKS[kind]);

    return (
        <>
            <WaitingFromHabbo status={status} bundles={kind} />
            {items.length > 0 && <ul className="flex flex-col gap-2">{items.map(check => <CheckCard key={check.id} check={check} />)}</ul>}
            <BundleList kind={kind} canManage={canManage} onOpen={onOpen} />
        </>
    );
};
