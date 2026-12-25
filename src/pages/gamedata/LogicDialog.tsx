import { Cpu } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { useLogicTypes, useSetLogic } from '#/api/gamedata';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast } from '#/components/toast';
import { Button, ErrorNotice } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';

import { LogicSelect } from './LogicSelect';

/** One of the ways to give a logic: picked anywhere on it. */
const Way = ({ title, hint, checked, onPick }: { title: string; hint: ReactNode; checked: boolean; onPick: () => void }) => (
    <label className={cx('flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors', checked ? 'border-accent bg-accent-soft/50' : 'border-line hover:bg-subtle/60')}>
        <input type="radio" name="logic-way" checked={checked} onChange={onPick} className="mt-0.5 size-4 shrink-0 accent-accent-solid" />
        <span className="min-w-0">
            <span className="block text-sm font-medium">{title}</span>
            <span className="block text-xs text-muted">{hint}</span>
        </span>
    </label>
);

/** Logics for the furniture selected: each its matching one, or one for all of them. One change set in the history. */
export const LogicDialog = ({ ids, onClose }: { ids: number[]; onClose: () => void }) => {
    const { data: logics } = useLogicTypes();
    const set = useSetLogic();
    const [ matching, setMatching ] = useState(true);
    const [ logic, setLogic ] = useState('');

    return (
        <Modal title="Set logic" open onClose={onClose} className="sm:max-w-lg">
            <ModalBody>
                <p className="text-sm text-muted">{`What the ${ids.length.toLocaleString()} selected do in a room. Rooms load a new logic as they reload.`}</p>
                <div role="radiogroup" aria-label="Logic to give" className="flex flex-col gap-2">
                    <Way
                        title="Each its matching logic"
                        hint="The one the server has for its classname or its asset file. Furniture without one keeps what it has."
                        checked={matching}
                        onPick={() => setMatching(true)}
                    />
                    <Way title="One logic for all" hint="Replaces the logic of every one selected." checked={!matching} onPick={() => setMatching(false)} />
                </div>
                {!matching && <LogicSelect inline value={logic} logics={logics} onChange={setLogic} />}
                {set.error && <ErrorNotice error={set.error} />}
                <ModalActions>
                    <span className="mr-auto text-xs text-muted">You can roll it back from the history.</span>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button
                        icon={<Cpu />}
                        disabled={set.isPending || (!matching && !logic)}
                        onClick={() => set.mutate(matching ? { ids } : { ids, logic }, {
                            onSuccess: ({ changeSet }) => {
                                toast(changeSet ? `${plural(changeSet.changeCount, 'logic')} changed.` : 'Every one already had that logic.');
                                onClose();
                            },
                        })}
                    >
                        Set logic
                    </Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};
