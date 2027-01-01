import type { CatalogProductInput, EditableKind } from '#/api/catalog';

/** A product being edited, with the class name of the item picked for it, to show. */
export interface ProductDraft extends CatalogProductInput {
    key: number;
    definitionName: string | null;
}

/** What a product of this kind gives until it is changed: a month of Habbo Club for a membership. */
export const blankProduct = (type: EditableKind): CatalogProductInput => ({
    type,
    definitionId: null,
    extraParam: type === 'pet' ? '0' : null,
    quantity: 1,
    subscription: type === 'club' ? 'HabboClub' : null,
    subscriptionDays: type === 'club' ? 31 : 0,
    furniLimitIncrease: 0,
});

/** The fields that make a membership an upgrade: furni for a Builders Club member, and no days. */
export const UPGRADE = { subscription: 'BuildersClub', subscriptionDays: 0, furniLimitIncrease: 250 } satisfies Partial<CatalogProductInput>;

let nextKey = 1;

export const productDraft = (input: CatalogProductInput, definitionName: string | null = null): ProductDraft => ({ ...input, key: nextKey++, definitionName });
