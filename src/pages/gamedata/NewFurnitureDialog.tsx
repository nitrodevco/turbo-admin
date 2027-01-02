import { CheckCircle2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { type FurnitureCreated, type FurnitureDraft, useCreateDefinitions, useFurnitureDraft } from '#/api/gamedata';
import { Modal, ModalBody } from '#/components/Modal';
import { Button, ErrorNotice, Loading } from '#/components/ui';

import { AddToCatalog } from './AddToCatalog';
import { definitionsOf, furnitureFormOf } from './furnitureDraft';
import { FurnitureDraftForm } from './FurnitureDraftForm';

const Made = ({ made, onClose }: { made: FurnitureCreated; onClose: () => void }) => (
    <ModalBody>
        <p className="inline-flex items-center gap-2 text-sm text-good">
            <CheckCircle2 className="size-4" />
            {made.ids.length === 1 ? `Made ${made.definition.className}.` : `Made ${made.definition.className} and ${made.ids.length - 1} colours of it.`}
            <Link to={`/gamedata/library/furniture?id=${made.ids[0]}`} onClick={onClose} className="font-medium text-accent hover:underline">Open it</Link>
        </p>

        <AddToCatalog made={made} />

        <div className="flex justify-end">
            <Button variant="ghost" onClick={onClose}>Done</Button>
        </div>
    </ModalBody>
);

const DraftForm = ({ draft, onMade }: { draft: FurnitureDraft; onMade: (made: FurnitureCreated) => void }) => {
    const [ form, setForm ] = useState(() => furnitureFormOf(draft));
    const create = useCreateDefinitions();

    return (
        <ModalBody>
            <FurnitureDraftForm draft={draft} form={form} onChange={setForm} />

            {create.error && <ErrorNotice error={create.error} />}

            <div className="flex justify-end">
                <Button icon={<Sparkles />} disabled={create.isPending || !String(form.values.classname ?? '').trim()} onClick={() => create.mutate(definitionsOf(form), { onSuccess: onMade })}>
                    {create.isPending ? 'Making…' : form.colors.length > 0 ? `Make ${form.colors.length + 1} definitions` : 'Make the definition'}
                </Button>
            </div>
        </ModalBody>
    );
};

/**
 * A furniture definition made from an uploaded bundle: the bundle's own data prefills it, staff
 * change what they like and make it (with a classname*N for each colour chosen), then add it to a
 * catalog page.
 */
export const NewFurnitureDialog = ({ bundle, onClose }: { bundle: string | null; onClose: () => void }) => {
    const draft = useFurnitureDraft(bundle);
    const [ made, setMade ] = useState<FurnitureCreated | null>(null);

    const close = () => {
        setMade(null);
        onClose();
    };

    return (
        <Modal open={bundle !== null} onClose={close} title={<span className="font-mono">{`New furniture from ${bundle ?? ''}`}</span>} className="sm:h-fit! sm:max-w-3xl">
            {made && <Made made={made} onClose={close} />}
            {!made && draft.error && <ModalBody><ErrorNotice error={draft.error} /></ModalBody>}
            {!made && !draft.data && !draft.error && <Loading />}
            {!made && draft.data && draft.data.bundle === bundle && <DraftForm key={bundle} draft={draft.data} onMade={setMade} />}
        </Modal>
    );
};
