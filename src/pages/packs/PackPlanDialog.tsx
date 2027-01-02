import { PackageCheck } from 'lucide-react';
import { useId, useState } from 'react';

import { type Pack, type PackResult, useInstallPack } from '#/api/packs';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { Button, ErrorNotice, SuccessNotice } from '#/components/ui';

import { NEW_PACK_DRAFT, usePackPlan } from './packDraft';
import { PackPlan } from './PackPlan';
import { PackReport } from './PackReport';

/**
 * Installs a pack the hotel has again, from the files the server keeps of it, after its plan. The
 * server is first asked what would happen, which changes nothing; only then is it installed, and
 * what it did is shown in place of the plan (`PackPlan`).
 */
export const PackPlanDialog = ({ pack, onClose }: { pack: Pack; onClose: () => void }) => {
    const id = useId();
    const install = useInstallPack();
    const [ draft, setDraft ] = useState(NEW_PACK_DRAFT);
    const [ done, setDone ] = useState<PackResult | null>(null);
    const { planned, options, ready } = usePackPlan(id, pack, draft);
    const plan = planned.data;
    const running = install.isPending;
    const name = plan?.name ? `${plan.name} ${plan.version}` : pack.name;
    const title = done ? `Installed ${name}` : plan?.replaces ? `Update ${name}?` : `Install ${name}?`;

    return (
        <Modal open onClose={onClose} title={title} className="sm:h-fit! sm:max-w-2xl">
            <ModalBody
                data-testid="pack-plan"
                onSubmit={(event) => {
                    event.preventDefault();

                    if (!done)
                        install.mutate({ source: pack, options }, { onSuccess: setDone });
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
