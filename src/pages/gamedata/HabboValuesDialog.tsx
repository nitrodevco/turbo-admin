import { RotateCcw } from 'lucide-react';
import { useState } from 'react';

import { useHabboValuesPreview, useTakeHabboValues } from '#/api/gamedata';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast } from '#/components/toast';
import { Button, Checkbox, EmptyState, ErrorNotice, Loading, TextButton, WarningNotice } from '#/components/ui';

import { FIELDS } from './fields';

/** The fields Habbo has a value of. */
const HABBO_FIELDS = FIELDS.filter(field => !field.server);
const HABBO_KEYS = HABBO_FIELDS.map(field => field.key);

/**
 * Habbo's values put back over the hotel's on the furniture selected, in the fields chosen: after a
 * first import kept the hotel's server columns (can put stuff on, recyclable, ...), or to undo
 * edits made field by field. Only the fields where some of them differ are offered, each with how
 * many. It is one change set in the history, and rolls back as one.
 */
export const HabboValuesDialog = ({ ids, onClose }: { ids: number[]; onClose: () => void }) => {
    const [ chosen, setChosen ] = useState<string[]>([]);
    const { data: all, error } = useHabboValuesPreview(HABBO_KEYS, ids);
    const { data: preview, error: chosenError, isFetching } = useHabboValuesPreview(chosen, ids);
    const take = useTakeHabboValues();

    const differing = HABBO_FIELDS.filter(field => (all?.byField[field.key] ?? 0) > 0);
    const affected = chosen.length > 0 ? preview?.definitions ?? 0 : 0;
    const toggle = (key: string, on: boolean) => setChosen(current => (on ? [ ...current, key ] : current.filter(x => x !== key)));

    return (
        <Modal title="Use Habbo's values" open onClose={onClose} className="sm:max-w-2xl">
            <ModalBody>
                <p className="text-sm text-muted">
                    {`Habbo's values${all?.release ? ` from ${all.release.revision.replace(/^PRODUCTION-/, '')}` : ''} replace the hotel's in the fields you choose, on the ${ids.length.toLocaleString()} selected. Furniture of the hotel's own is left alone.`}
                </p>
                {!all && !error && <Loading />}
                {all && !all.release && <WarningNotice>Habbo hasn't been checked yet, so there are no values of Habbo's to use.</WarningNotice>}
                {all?.release && differing.length === 0 && <EmptyState>Nothing here differs from Habbo.</EmptyState>}
                {differing.length > 0 && (
                    <fieldset className="flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-3">
                            <legend className="contents text-xs font-medium text-muted">Fields that differ from Habbo</legend>
                            <TextButton onClick={() => setChosen(chosen.length === differing.length ? [] : differing.map(x => x.key))}>
                                {chosen.length === differing.length ? 'None' : 'All'}
                            </TextButton>
                        </div>
                        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                            {differing.map(field => (
                                <Checkbox
                                    key={field.key}
                                    label={field.label}
                                    hint={`${all!.byField[field.key]!.toLocaleString()} differ`}
                                    checked={chosen.includes(field.key)}
                                    onChange={on => toggle(field.key, on)}
                                />
                            ))}
                        </div>
                    </fieldset>
                )}
                {(error ?? chosenError ?? take.error) && <ErrorNotice error={error ?? chosenError ?? take.error} />}
                <ModalActions>
                    <span className="mr-auto text-xs text-muted">You can roll it back from the history.</span>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button
                        icon={<RotateCcw />}
                        disabled={take.isPending || isFetching || affected === 0}
                        onClick={() => take.mutate({ fields: chosen, ids }, {
                            onSuccess: ({ changeSet }) => {
                                toast(changeSet?.summary ?? 'Those fields already had Habbo\'s values.');
                                onClose();
                            },
                        })}
                    >
                        {affected > 0 ? `Use on ${affected.toLocaleString()} furniture` : 'Use Habbo\'s'}
                    </Button>
                </ModalActions>
            </ModalBody>
        </Modal>
    );
};
