import { Cpu, RotateCcw, Wrench, X } from 'lucide-react';
import { type ComponentType, type ReactNode, useState } from 'react';

import { Button } from '#/components/ui';

import { HabboValuesDialog } from './HabboValuesDialog';
import { LogicDialog } from './LogicDialog';
import { VendingRepairDialog } from './VendingRepairDialog';

/** What can be done to the furniture selected, each in a dialog of its own; `short`, its words on a phone. */
const ACTIONS: { label: string; short: string; icon: ReactNode; Dialog: ComponentType<{ ids: number[]; onClose: () => void }> }[] = [
    { label: 'Use Habbo\'s values', short: 'Values', icon: <RotateCcw />, Dialog: HabboValuesDialog },
    { label: 'Set logic', short: 'Logic', icon: <Cpu />, Dialog: LogicDialog },
    { label: 'Repair vending', short: 'Vending', icon: <Wrench />, Dialog: VendingRepairDialog },
];

/**
 * How many furniture are selected and what to do to them, along the bottom of the list while any
 * is: in sight wherever the list is scrolled to. The selection stays after an action, for the next
 * one, until it is cleared.
 */
export const SelectionBar = ({ ids, onClear }: { ids: number[]; onClear: () => void }) => {
    const [ open, setOpen ] = useState<number | null>(null);
    const Dialog = open === null ? null : ACTIONS[open]!.Dialog;

    return (
        <>
            <div role="toolbar" aria-label="Selected furniture" className="sticky bottom-0 z-10 flex animate-rise flex-wrap items-center gap-2 border-t border-accent/40 bg-surface/95 px-3 py-2.5 shadow-[0_-6px_12px_-8px_rgb(0_0_0/0.4)] backdrop-blur sm:px-4">
                <span role="status" className="flex items-center gap-2 text-ui font-medium">
                    <span className="grid h-6 min-w-6 place-items-center rounded-md bg-accent-solid px-1.5 text-xs font-semibold text-on-accent tabular-nums">{ids.length.toLocaleString()}</span>
                    selected
                </span>
                <span className="mx-1 h-5 w-px bg-line max-sm:hidden" aria-hidden />
                <div className="grid grid-cols-3 gap-2 max-sm:order-last max-sm:w-full sm:flex">
                    {ACTIONS.map((action, index) => (
                        <Button key={action.label} variant="secondary" icon={action.icon} aria-label={action.label} onClick={() => setOpen(index)}>
                            <span className="sm:hidden">{action.short}</span>
                            <span className="max-sm:hidden">{action.label}</span>
                        </Button>
                    ))}
                </div>
                <Button variant="ghost" icon={<X />} className="ml-auto" onClick={onClear}>Clear</Button>
            </div>
            {Dialog && <Dialog ids={ids} onClose={() => setOpen(null)} />}
        </>
    );
};
