import type { CatalogHistoryItem, Membership, PageDisplay } from '#/api/catalog';
import { plural } from '#/lib/plural';

const DAYS_PER_MONTH = 31;

/** Where a page is shown, in words. */
export const DISPLAY_LABELS: Record<PageDisplay, string> = {
    regular: 'Catalog only',
    bc_only: 'Builders Club only',
    both: 'Catalog and Builders Club',
    invisible: 'Hidden',
};

/** Whether the Builders Club catalog shows the page. */
export const inBuildersClub = (display: PageDisplay) => display === 'bc_only' || display === 'both';

/** A membership's length in words: months, or months and days. */
export const lengthOf = (days: number) => {
    const months = Math.floor(days / DAYS_PER_MONTH);
    const rest = days % DAYS_PER_MONTH;
    const parts = [];

    if (months > 0)
        parts.push(plural(months, 'month'));

    if (rest > 0 || months === 0)
        parts.push(plural(rest, 'day'));

    return parts.join(' and ');
};

/** What a membership offer gives in words: its length, or the furni an upgrade adds. */
export const membershipSize = (days: number, furniLimitIncrease: number) =>
    furniLimitIncrease > 0 ? `${furniLimitIncrease.toLocaleString()} more furni` : lengthOf(days);

const LENGTH_NAME = /^(habbo_club|builders_club|loyalty_bc)_(\d{1,6})_(month|day)s?(?:_|$)/;
const UPGRADE_NAME = /^builders_club_addon_(\d{1,6})furnis?(?:_|$)/;

/** What a membership's name key says it gives. */
export interface NamedMembership {
    subscription: Membership;
    days: number;
    furniLimitIncrease: number;
}

/**
 * The membership a name key says, as Habbo and the server name them: `habbo_club_3_months` is 93
 * days of Habbo Club, `builders_club_31_days` and `loyalty_bc_31_days` 31 of Builders Club, and
 * `builders_club_addon_250furnis` 250 more furni for its members. Null for any other name key.
 */
export const membershipOfName = (name: string): NamedMembership | null => {
    const upgrade = Number(UPGRADE_NAME.exec(name.trim())?.[1] ?? 0);

    if (upgrade > 0)
        return { subscription: 'BuildersClub', days: 0, furniLimitIncrease: upgrade };

    const match = LENGTH_NAME.exec(name.trim());
    const count = Number(match?.[2] ?? 0);

    if (!match || !(count > 0))
        return null;

    return {
        subscription: match[1] === 'habbo_club' ? 'HabboClub' : 'BuildersClub',
        days: match[3] === 'month' ? count * DAYS_PER_MONTH : count,
        furniLimitIncrease: 0,
    };
};

/** A step's label as a sentence: the server writes them as the log does, lower case. */
export const stepLabel = (item: CatalogHistoryItem) => item.label.charAt(0).toUpperCase() + item.label.slice(1);
