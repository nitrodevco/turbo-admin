import { useApprovalCount } from '#/api/approvals';
import { useUnpublishedCount } from '#/api/bundles';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';

import type { NavEntry } from './nav';

/** A count in a pill by an entry's name, 99+ past 99, its whole number in its label; nothing at zero. */
const Pill = ({ count, label, tone }: { count: number; label: string; tone: 'accent' | 'warn' }) =>
    count > 0
        ? (
                <span
                    aria-label={label}
                    title={label}
                    className={cx(
                        'grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1 text-2xs leading-none font-semibold tabular-nums',
                        tone === 'accent' ? 'bg-accent-solid text-on-accent' : 'bg-warn-soft text-warn',
                    )}
                >
                    {count > 99 ? '99+' : count}
                </span>
            )
        : null;

const ApprovalCount = () => {
    const pending = useApprovalCount().data?.pending ?? 0;

    return <Pill count={pending} label={`${pending} waiting`} tone="accent" />;
};

const UnpublishedCount = () => {
    const unpublished = useUnpublishedCount().data ?? 0;

    return <Pill count={unpublished} label={`${plural(unpublished, 'file')} not published`} tone="warn" />;
};

/**
 * What waits by an entry's name, in the sidebar and the More sheet: approvals to decide, in the
 * accent, or files players can't load until they are published, in amber. Nothing when none wait.
 */
export const NavCount = ({ counter }: { counter: NavEntry['counter'] }) =>
    counter === 'approvals' ? <ApprovalCount /> : counter === 'publish' ? <UnpublishedCount /> : null;
