import { PackageCheck } from 'lucide-react';
import { useId, useState } from 'react';

import { type PackResult, type PackSource, useInstallPack } from '#/api/packs';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { Button, ErrorNotice, SuccessNotice } from '#/components/ui';

import { NEW_PACK_DRAFT, usePackPlan } from './packDraft';
import { PackPlan } from './PackPlan';
import { PackReport } from './PackReport';

/**
 * Installs a pack, chosen from disk or one the hotel has, after its plan. The server is first
 * asked what would happen, which changes nothing; only then is it installed, and what it did is
 * shown in place of the plan (`PackPlan`).
 */
export const PackPlanDialog = ({ source, onClose }: { source: PackSource; onClose: () => void }) => {
    const id = useId();
    const install = useInstallPack();
    const [ draft, setDraft ] = useState(NEW_PACK_DRAFT);
    const [ done, setDone ] = useState<PackResult | null>(null);
    const { planned, options, ready } = usePackPlan(id, source, draft);
    const plan = planned.data;
    const running = install.isPending;
    const name = plan?.name ? `${plan.name} ${plan.version}` : source.name;
    const title = done ? `Installed ${name}` : plan?.replaces ? `Update ${name}?` : `Install ${name}?`;

    return (
        <Modal open onClose={onClose} title={title} className="sm:h-fit! sm:max-w-2xl">
            <ModalBody
                data-testid="pack-plan"
                onSubmit={(event) => {
                    event.preventDefault();

                    if (!done)
                        install.mutate({ source, options }, { onSuccess: setDone });
                }}
            >
                {done
                    ? (
                            <>
                                <SuccessNotice>{done.message}</SuccessNotice>
                                {done.report && <PackReport report={done.report} empty="It brought nothing." />}
                                <ModalActions>
                                    <Button type="button" onClick={onClose}>Done</Button>
                                </ModalActions>
                            </>
                        )
                    : (
                            <>
                                <PackPlan planned={planned} draft={draft} onChange={setDraft} disabled={running} />
                                {install.error && <ErrorNotice error={install.error} />}
                                <ModalActions>
                                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                                    <Button type="submit" icon={<PackageCheck />} disabled={!ready || running}>{plan?.replaces ? 'Update' : 'Install'}</Button>
                                </ModalActions>
                            </>
                        )}
            </ModalBody>
        </Modal>
    );
};
