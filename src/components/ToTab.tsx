import { Navigate, useLocation } from 'react-router';

/**
 * Goes to a page's first tab, by a path from where the address is now (`overview` from
 * `/rooms/5`, `../products` from `/gamedata/nothing`), keeping what it searched for and the place
 * on the page it named (`#<theme>`).
 */
export const ToTab = ({ to }: { to: string }) => {
    const { search, hash } = useLocation();

    return <Navigate to={{ pathname: to, search, hash }} relative="path" replace />;
};
