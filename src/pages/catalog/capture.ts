import type { ImportPlan, ImportPlans, ImportRequest } from '#/api/catalog';

/** How a capture is taken in, beside the capture itself. */
export type CaptureOptions = Omit<ImportRequest, 'capture'>;

export const NEW_CAPTURE: CaptureOptions = { removeUnknownPages: false, addMissingCurrencies: false, publish: true };

export const plansOf = (data: ImportPlans) => [ data.normal, data.buildersClub ].filter((x): x is ImportPlan => x !== null);

/** The offers and pages taking a capture in would delete. */
export const removedBy = (data: ImportPlans) => ({
    offers: plansOf(data).reduce((sum, x) => sum + x.offersRemoved, 0),
    pages: plansOf(data).reduce((sum, x) => sum + x.pagesTakenOut.filter(p => p.action === 'remove').length, 0),
});
