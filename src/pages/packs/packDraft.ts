import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { PACK_PLAN_KEY, type PackChoices, type PackInstallOptions, type PackSource, planPack } from '#/api/packs';
import { useDebounced } from '#/lib/debounce';

/** What staff chose on a pack's plan, as its fields hold it. */
export interface PackDraft {
    choices: PackChoices;
    /** Null until staff type one: the server then goes by whoever was named before. */
    owner: string | null;
    withoutFurni: boolean;
    catalogParentId: number | null;
    publishCatalog: boolean;
    prune: boolean;
}

export const NEW_PACK_DRAFT: PackDraft = { choices: {}, owner: null, withoutFurni: false, catalogParentId: null, publishCatalog: false, prune: false };

/** The choices as the install takes them. */
export const optionsOf = (draft: PackDraft): PackInstallOptions => ({
    choices: draft.choices,
    roomOwner: draft.owner === null ? null : draft.owner.trim(),
    roomsWithoutMissingFurni: draft.withoutFurni,
    catalogParentId: draft.catalogParentId,
    publishCatalog: draft.publishCatalog,
    prune: draft.prune,
});

/**
 * What installing the pack with these choices would do, asked again as they change; `id` tells two
 * plans on one page apart. `ready` says that what is shown is what an install with `options` does:
 * what is typed or ticked is planned before it can be confirmed.
 */
export const usePackPlan = (id: string, source: PackSource, draft: PackDraft) => {
    const roomOwner = useDebounced(draft.owner === null ? null : draft.owner.trim());
    // A row of ticks is one plan: each sends the whole package again.
    const choices = useDebounced(draft.choices, 500);
    const options: PackInstallOptions = { ...optionsOf(draft), choices, roomOwner };
    // The plan before stays up while the next is asked for, so a field being typed in is not taken away.
    const planned = useQuery({
        queryKey: [ PACK_PLAN_KEY, id, options ],
        queryFn: () => planPack(source, options),
        gcTime: 0,
        staleTime: Infinity,
        retry: false,
        placeholderData: keepPreviousData,
    });
    const settling = draft.choices !== choices || (draft.owner !== null && draft.owner.trim() !== roomOwner);

    return { planned, options, ready: !!planned.data?.report && !planned.isFetching && !planned.isError && !settling };
};
