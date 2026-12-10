import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';

import { useTargetPending, useTargets } from '#/api/bundles';
import { useMe } from '#/api/queries';
import { plural } from '#/lib/plural';

/** Where the template bundles go under a target's folder, as its pending files' paths have it. */
const TEMPLATES = 'bundled/templates/';

/**
 * A small warning over the studio while window template bundles are built here but not published:
 * the studio draws from the published ones, so those windows are missing or older in it. Counted
 * on the target that lacks the most; nothing for staff who can't see the gamedata, or when none wait.
 */
export const UnpublishedTemplates = () => {
    const allowed = useMe().data?.canViewGamedata ?? false;
    const { data: targets } = useTargets(allowed);
    const behind = [ ...(targets?.items ?? []) ].sort((a, b) => b.pending - a.pending)[0];
    const { data: pending } = useTargetPending(behind && behind.pending > 0 ? behind.id : null, TEMPLATES, 0);

    if (!pending || pending.matched === 0)
        return null;

    return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-warn-line bg-warn-soft px-3 py-1.5 text-xs">
            <TriangleAlert className="size-3.5 shrink-0 text-warn" aria-hidden />
            <span className="min-w-0 flex-1">
                {plural(pending.matched, 'window template bundle')} {pending.matched === 1 ? 'is' : 'are'} not published to {behind!.name}: the studio shows {pending.matched === 1 ? 'it' : 'them'} once published.
            </span>
            <Link to="/gamedata/updates/publish" className="font-medium text-accent hover:underline">Publish</Link>
        </div>
    );
};
