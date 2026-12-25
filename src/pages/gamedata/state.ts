import { useSearchParams } from 'react-router';

import { useAssetsStatus } from '#/api/bundles';
import { useGamedataStatus } from '#/api/gamedata';

/** The gamedata's state, which every gamedata page is drawn from. Whoever may change the gamedata may change its bundles. */
export const useGamedata = () => {
    const { data: status, error } = useGamedataStatus();

    return { status, error, canManage: !!status?.canManage };
};

/** The gamedata's state and the assets', for the page about both: the assets' checks every bundle to answer. */
export const useGamedataAndAssets = () => {
    const state = useGamedata();
    const { data: assets, error } = useAssetsStatus();

    return { ...state, assets, error: state.error ?? error, canManage: state.canManage && !!assets?.canManage };
};

/** What a link opened a tab with; a tab opened again from the search, with something else found, starts over with it. */
export const useFoundKey = () => {
    const [ params ] = useSearchParams();

    return [ 'q', 'id', 'open', 'tag', 'status', 'view' ].map(x => params.get(x)).join('|');
};
