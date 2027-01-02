import { Navigate, useLocation } from 'react-router';

import { useMe } from '#/api/queries';
import { Loading } from '#/components/ui';

import { useNav } from './nav';

/**
 * The address a place's pages are under, on its own (`/logs`, `/rewards`): the first of them the
 * viewer may open, keeping what was searched for, or the overview for someone who may open none.
 */
export const PlaceHome = () => {
    const me = useMe().data;
    const { pathname, search, hash } = useLocation();
    const under = `${pathname.replace(/\/+$/, '')}/`;
    const to = useNav().flatMap(section => section.entries).flatMap(entry => entry.shown).find(page => page.to.startsWith(under))?.to;

    if (to)
        return <Navigate to={{ pathname: to, search, hash }} replace />;

    return me ? <Navigate to="/" replace /> : <Loading />;
};
