import { RefreshCw, Wrench } from 'lucide-react';
import { useState } from 'react';

import { ApiError } from '#/api/client';
import { useVendingRepair, useVendingRepairPreview, type VendingRepairItem } from '#/api/gamedata';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { Pagination } from '#/components/Pagination';
import { toast } from '#/components/toast';
import { Badge, Button, CHECK_CLASS, Checkbox, EmptyState, ErrorNotice, Loading, WarningNotice } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';
import { FurniThumb } from '#/pages/catalog/ProductIcon';

import { USAGE_POLICIES } from './fields';

const policyName = (value: number) => USAGE_POLICIES.find(policy => policy.value === value)?.label ?? `Unknown (${value})`;

/** The logic in a definition's fields as the preview writes them, which may not be readable JSON. */
const logicOf = (serialized: string) => {
    try {
        return String((JSON.parse(serialized) as { logic?: unknown }).logic ?? 'unknown');
    } catch {
        return 'unreadable JSON';
    }
};

/** With the default access chosen, what is written differs from the preview's in that alone. */
const withDefaultAccess = (item: VendingRepairItem) =>
    JSON.stringify({ ...JSON.parse(item.after!) as object, usagepolicy: item.defaultUsagePolicy }, null, 2);

const RepairRow = ({ item, checked, useDefault, disabled, onCheck, onDefault }: {
    item: VendingRepairItem;
    checked: boolean;
    useDefault: boolean;
    disabled: boolean;
    onCheck: (checked: boolean) => void;
    onDefault: (checked: boolean) => void;
}) => {
    const before = logicOf(item.before);
    const after = item.after === null ? null : logicOf(item.after);

    return (
        <li className="flex items-start gap-3 px-3 py-3">
            <input
                type="checkbox"
                checked={checked}
                onChange={event => onCheck(event.target.checked)}
                disabled={after === null || disabled}
                aria-label={`Repair ${item.className}`}
                className={cx(CHECK_CLASS, 'mt-2.5 sm:mt-3')}
            />
            <FurniThumb name={item.className} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs text-muted">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-ui font-medium break-all text-ink">{item.className}</span>
                    {item.animates && <Badge>animates</Badge>}
                    {after === null && <Badge tone="amber">fix by hand</Badge>}
                </div>
                <span>{`Hand items: ${item.handItems.join(', ') || 'none'}`}</span>
                {after === null
                    ? <span className="text-ink">{item.reason ?? 'It can\'t be repaired for you: open it and correct it there.'}</span>
                    : (
                            <>
                                {before !== after && <span>Logic: <code>{before}</code> → <code className="text-ink">{after}</code></span>}
                                <span>{`Who may use it: ${policyName(item.currentUsagePolicy)}`}</span>
                                {item.currentUsagePolicy !== item.defaultUsagePolicy && (
                                    <Checkbox
                                        label={<span className="text-xs">{`Change it to the default, ${policyName(item.defaultUsagePolicy)}`}</span>}
                                        checked={useDefault}
                                        onChange={onDefault}
                                        disabled={!checked || disabled}
                                    />
                                )}
                                <details>
                                    <summary className="cursor-pointer">Saved fields, before and after</summary>
                                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                        <pre className="max-h-48 overflow-auto rounded-lg bg-canvas p-2 whitespace-pre-wrap">{item.before}</pre>
                                        <pre className="max-h-48 overflow-auto rounded-lg bg-canvas p-2 whitespace-pre-wrap">{useDefault ? withDefaultAccess(item) : item.after}</pre>
                                    </div>
                                </details>
                            </>
                        )}
            </div>
        </li>
    );
};

/**
 * The known vending machines among the furniture selected that have no hand items, with what each
 * would be given: those that can be repaired are ticked, to take out any that shouldn't be. What
 * is applied is what is shown: one changed since is refused, and shown again as it is now.
 */
export const VendingRepairDialog = ({ ids, onClose }: { ids: number[]; onClose: () => void }) => {
    const [ page, setPage ] = useState(0);
    const [ skipped, setSkipped ] = useState<ReadonlySet<number>>(() => new Set());
    const [ defaults, setDefaults ] = useState<ReadonlySet<number>>(() => new Set());
    const { data: preview, error, isFetching, refetch } = useVendingRepairPreview(ids, page);
    const repair = useVendingRepair();

    const items = preview?.items ?? [];
    const chosen = items.filter(item => item.after !== null && !skipped.has(item.id));
    const stale = repair.error instanceof ApiError && repair.error.status === 409;
    const busy = isFetching || repair.isPending;

    const toggled = (set: ReadonlySet<number>, id: number, on: boolean) => {
        const next = new Set(set);

        if (on)
            next.add(id);
        else
            next.delete(id);

        return next;
    };

    const refresh = () => {
        repair.reset();
        void refetch();
    };

    const apply = () => repair.mutate(
        { items: chosen.map(item => ({ id: item.id, version: item.version, useDefaultUsagePolicy: defaults.has(item.id) })) },
        {
            onSuccess: ({ changeSet }) => {
                toast(changeSet?.summary ?? 'Nothing needed changing.');

                // More than a page of them: the next ones take the place of those repaired.
                if (preview && preview.total > items.length)
                    setPage(0);
                else
                    onClose();
            },
        },
    );

    return (
        <Modal title="Repair vending" open onClose={onClose} className="sm:max-w-2xl">
            <ModalBody>
                <p className="text-sm text-muted">Gives known vending machines the hand items they are missing. Loaded rooms take it as they reload.</p>
                {!preview && !error && <Loading />}
                {preview?.total === 0 && <EmptyState>{`Of the ${ids.length.toLocaleString()} selected, no known vending machine is missing its hand items.`}</EmptyState>}
                {preview && items.length > 0 && (
                    <div className="overflow-clip rounded-xl border border-line">
                        <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle/40 px-3 py-1.5 text-xs font-medium text-muted">
                            <span>{`${plural(preview.total, 'machine')} without hand items`}</span>
                            {preview.total > preview.pageSize && (
                                <Pagination offset={preview.page * preview.pageSize} limit={preview.pageSize} total={preview.total} onChange={offset => setPage(Math.round(offset / preview.pageSize))} />
                            )}
                        </div>
                        <ul className={cx('divide-y divide-line transition-opacity', isFetching && 'opacity-60')}>
                            {items.map(item => (
                                <RepairRow
                                    key={item.id}
                                    item={item}
                                    checked={item.after !== null && !skipped.has(item.id)}
                                    useDefault={defaults.has(item.id)}
                                    disabled={busy || stale}
                                    onCheck={on => setSkipped(current => toggled(current, item.id, !on))}
                                    onDefault={on => setDefaults(current => toggled(current, item.id, on))}
                                />
                            ))}
                        </ul>
                    </div>
                )}
                {error && <ErrorNotice error={error} />}
                {repair.error && !stale && <ErrorNotice error={repair.error} />}
                {stale && (
                    <WarningNotice>
                        <span className="flex flex-wrap items-center justify-between gap-2">
                            Some of these changed since they were listed, so nothing was repaired.
                            <Button small variant="secondary" icon={<RefreshCw />} onClick={refresh}>Show them as they are</Button>
                        </span>
                    </WarningNotice>
                )}
                <ModalActions>
                    {items.length > 0 && <span className="mr-auto text-xs text-muted">You can roll it back from the history.</span>}
                    <Button variant="ghost" onClick={onClose}>{items.length > 0 ? 'Cancel' : 'Close'}</Button>
                    {items.length > 0 && (
                        <Button icon={<Wrench />} disabled={busy || stale || chosen.length === 0} onClick={apply}>
                            {chosen.length > 0 ? `Repair ${chosen.length.toLocaleString()}` : 'Repair'}
                        </Button>
                    )}
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};
