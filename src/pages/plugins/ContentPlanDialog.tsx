import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useId, useState } from 'react';

import type { PluginActionResponse, PluginContentReport } from '#/api/plugins';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast } from '#/components/toast';
import { Button, Checkbox, ErrorNotice, Loading, SuccessNotice } from '#/components/ui';
import { cx } from '#/lib/cx';

import { ContentReport } from './ContentReport';

/** Whether any item of the report is kept as the hotel's own, which replacing would change. */
const keepsAny = (report: PluginContentReport | null | undefined) =>
    !!report?.sections.some(section => section.items.some(item => item.outcome === 'kept'));

/**
 * The plan step of whatever installs a plugin's content: a package chosen from disk, a rollback,
 * or a plugin's content installed again. The server is first asked what would happen (`plan`,
 * which changes nothing): whether the package installs at all, and what becomes of each item of
 * its content. Only then is it done (`run`), and what it did is shown in place of the plan. Rows
 * the hotel keeps as its own are left alone unless staff tick to replace them, which plans again.
 */
export const ContentPlanDialog = ({ title, note, confirm, icon, plan, run, onClose }: {
    title: string;
    note?: ReactNode;
    confirm: string;
    icon: ReactNode;
    plan: (overwrite: boolean) => Promise<PluginActionResponse>;
    run: (overwrite: boolean) => Promise<PluginActionResponse>;
    onClose: () => void;
}) => {
    const id = useId();
    const [ overwrite, setOverwrite ] = useState(false);
    const [ running, setRunning ] = useState(false);
    const [ failure, setFailure ] = useState<unknown>(null);
    const [ done, setDone ] = useState<PluginActionResponse | null>(null);
    // Not under the plugins' key: the list being read again after the install must not plan again.
    const planned = useQuery({ queryKey: [ 'plugin-plan', id, overwrite ], queryFn: () => plan(overwrite), gcTime: 0, staleTime: Infinity, retry: false });

    const submit = async () => {
        setRunning(true);
        setFailure(null);

        try {
            const result = await run(overwrite);

            if (result.content) {
                setDone(result);

                return;
            }

            toast(result.message);
            onClose();
        } catch (error) {
            setFailure(error);
        } finally {
            setRunning(false);
        }
    };

    return (
        <Modal open onClose={onClose} title={title} className="sm:h-fit! sm:max-w-xl">
            <ModalBody
                data-testid="plugin-plan"
                onSubmit={(event) => {
                    event.preventDefault();
                    void submit();
                }}
            >
                {done
                    ? (
                            <>
                                <SuccessNotice>{done.message}</SuccessNotice>
                                {done.content && <ContentReport report={done.content} empty="It brought no content." />}
                                <ModalActions>
                                    <Button onClick={onClose}>Done</Button>
                                </ModalActions>
                            </>
                        )
                    : (
                            <>
                                {note && <p className="text-sm text-muted">{note}</p>}
                                {planned.isPending && <Loading />}
                                {planned.error && <ErrorNotice error={planned.error} />}
                                {planned.data && (
                                    <div className={cx('flex flex-col gap-4 transition-opacity', planned.isFetching && 'opacity-60')}>
                                        <p className="text-sm">{planned.data.message}</p>
                                        {planned.data.content && <ContentReport report={planned.data.content} empty="It brings no content." />}
                                    </div>
                                )}
                                {(overwrite || keepsAny(planned.data?.content)) && (
                                    <Checkbox
                                        label="Replace the rows the hotel keeps as its own"
                                        hint="A row that differs from the plugin's takes the plugin's values. What staff deleted stays deleted."
                                        checked={overwrite}
                                        onChange={setOverwrite}
                                        disabled={running}
                                    />
                                )}
                                {failure !== null && <ErrorNotice error={failure} />}
                                <ModalActions>
                                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                                    <Button type="submit" icon={icon} disabled={!planned.data || planned.isFetching || running}>{confirm}</Button>
                                </ModalActions>
                            </>
                        )}
            </ModalBody>
        </Modal>
    );
};
