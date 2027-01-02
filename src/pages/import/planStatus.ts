import { useEffect } from 'react';

import type { ImportItem, PlanStatus } from './items';

/** Tells the page what a plan says of itself, as it changes. */
export const usePlanStatus = ({ ready, idle, deletes }: PlanStatus, onChange: (change: Partial<ImportItem>) => void) => {
    useEffect(() => {
        onChange({ plan: { ready, idle, deletes } });
        // Only what it says: the page hands a new function every time.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ ready, idle, deletes ]);
};
