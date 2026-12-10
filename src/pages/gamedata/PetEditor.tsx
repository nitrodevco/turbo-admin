import { MessageCircle, Package, Palette, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { type PetBreed, type PetLine, useCanManageContent, useDeletePetLine, usePets, useSavePet } from '#/api/content';
import { useMe } from '#/api/queries';
import { ask } from '#/components/confirm';
import { Modal } from '#/components/Modal';
import { PetHead } from '#/components/PetHead';
import { SECTION_GRID, SectionNav } from '#/components/SectionNav';
import { AddRow, Badge, Button, CHECK_CLASS, ErrorNotice, IconButton, Input, Label, Loading } from '#/components/ui';
import { BundleFacts } from '#/pages/assets/BundleDetail';

/** The pet type an editor is open on: its number (none for a bundle that names no type) and the bundle it is drawn from (none when no bundle carries it). */
export interface OpenPet {
    typeId: number | null;
    bundle: string | null;
}

/** One palette: its body, rarity and whether the catalogue sells it, edited where it is listed. */
const PaletteRow = ({ breed, canManage }: { breed: PetBreed; canManage: boolean }) => {
    const [ draft, setDraft ] = useState(breed);
    const save = useSavePet();
    const changed = JSON.stringify(draft) !== JSON.stringify(breed);
    // Each named beside it, where a touch screen can see what it is.
    const number = (field: 'breedId' | 'rarityLevel' | 'colorTag', label: string) => (
        <label className="flex items-center gap-1 text-xs text-muted">
            {label}
            <Input
                value={draft[field]}
                onChange={event => setDraft({ ...draft, [field]: Number(event.target.value.replace(/[^-\d]/g, '')) || 0 })}
                inputMode="numeric"
                className="w-16"
                disabled={!canManage}
            />
        </label>
    );

    return (
        <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 text-sm">
            <PetHead typeId={breed.typeId} paletteId={breed.paletteId} />
            <span className="w-20 font-mono text-xs">{`palette ${breed.paletteId}`}</span>
            {number('breedId', 'Breed')}
            {number('rarityLevel', 'Rarity')}
            {number('colorTag', 'Colour tag')}
            <label className="flex items-center gap-1 text-xs">
                <input type="checkbox" className={CHECK_CLASS} checked={draft.sellable} onChange={event => setDraft({ ...draft, sellable: event.target.checked })} disabled={!canManage} />
                sold
            </label>
            <label className="flex items-center gap-1 text-xs">
                <input type="checkbox" className={CHECK_CLASS} checked={draft.rare} onChange={event => setDraft({ ...draft, rare: event.target.checked })} disabled={!canManage} />
                rare
            </label>
            {canManage && changed && <IconButton label="Save" icon={<Save />} disabled={save.isPending} onClick={() => save.mutate({ kind: 'breeds', id: breed.id, body: { ...draft } })} />}
            {save.error && <ErrorNotice error={save.error} />}
        </li>
    );
};

/** The type's palettes, and the form that adds one. */
const Palettes = ({ typeId, breeds, canManage }: { typeId: number; breeds: PetBreed[]; canManage: boolean }) => {
    const save = useSavePet();
    const [ paletteId, setPaletteId ] = useState('');

    return (
        <div className="flex max-w-3xl flex-col gap-3">
            <p className="text-xs text-muted">Breed is the body the info stand names; rarity weighs breeding; the catalogue sells only the sold ones. Pets in rooms use a change at once.</p>
            <div className="rounded-xl border border-line">
                {breeds.length === 0
                    ? <p className="px-3 py-4 text-sm text-muted">It has no palette: the hotel has no pet of this type to sell or breed.</p>
                    : <ul className="divide-y divide-line">{breeds.map(x => <PaletteRow key={x.id} breed={x} canManage={canManage} />)}</ul>}
                {canManage && (
                    <AddRow
                        onSubmit={(event) => {
                            event.preventDefault();
                            save.mutate({ kind: 'breeds', id: null, body: { typeId, paletteId: Number(paletteId), sellable: true } }, { onSuccess: () => setPaletteId('') });
                        }}
                    >
                        <Input value={paletteId} onChange={event => setPaletteId(event.target.value.replace(/\D/g, ''))} placeholder="palette" inputMode="numeric" className="w-24" aria-label="Palette" />
                        <Button type="submit" variant="secondary" icon={<Plus />} disabled={!paletteId || save.isPending}>Add palette</Button>
                    </AddRow>
                )}
            </div>
            {save.error && <ErrorNotice error={save.error} />}
        </div>
    );
};

/** One line pets say, edited where it is listed. */
const LineRow = ({ line, canManage }: { line: PetLine; canManage: boolean }) => {
    const [ text, setText ] = useState(line.line);
    const save = useSavePet();
    const remove = useDeletePetLine();

    return (
        <li className="flex flex-wrap items-center gap-2 px-3 py-1.5">
            <Input value={text} onChange={event => setText(event.target.value)} className="min-w-0 flex-1" disabled={!canManage} aria-label="Line" />
            {canManage && text !== line.line && <IconButton label="Save" icon={<Save />} disabled={save.isPending || !text.trim()} onClick={() => save.mutate({ kind: 'speech', id: line.id, body: { line: text } })} />}
            {canManage && <IconButton label="Remove" icon={<Trash2 />} tone="bad" disabled={remove.isPending} onClick={() => ask({ title: 'Remove this line?', body: line.line, confirm: 'Remove' }, () => remove.mutate(line.id))} />}
            {(save.error ?? remove.error) && <ErrorNotice error={save.error ?? remove.error} />}
        </li>
    );
};

/** A list of lines and the form that adds to it: the type's own (`typeId`), or those every type shares (null). */
const Lines = ({ typeId, lines, empty, canManage }: { typeId: number | null; lines: PetLine[]; empty: string; canManage: boolean }) => {
    const save = useSavePet();
    const [ text, setText ] = useState('');

    return (
        <>
            <div className="rounded-xl border border-line">
                {lines.length === 0
                    ? <p className="px-3 py-4 text-sm text-muted">{empty}</p>
                    : <ul className="divide-y divide-line">{lines.map(x => <LineRow key={x.id} line={x} canManage={canManage} />)}</ul>}
                {canManage && (
                    <AddRow
                        onSubmit={(event) => {
                            event.preventDefault();
                            save.mutate({ kind: 'speech', id: null, body: { typeId, line: text } }, { onSuccess: () => setText('') });
                        }}
                    >
                        <Input value={text} onChange={event => setText(event.target.value)} placeholder="Woof!" className="min-w-0 flex-1" aria-label={typeId === null ? 'A line for every type' : 'A line'} />
                        <Button type="submit" variant="secondary" icon={<Plus />} disabled={!text.trim() || save.isPending}>Add line</Button>
                    </AddRow>
                )}
            </div>
            {save.error && <ErrorNotice error={save.error} />}
        </>
    );
};

/** What the type says: its own lines, then the ones every type without lines of its own says. */
const Speech = ({ typeId, speech, canManage }: { typeId: number; speech: PetLine[]; canManage: boolean }) => {
    const own = speech.filter(x => x.typeId === typeId);
    const shared = speech.filter(x => x.typeId === null);

    return (
        <div className="flex max-w-3xl flex-col gap-3">
            <p className="text-xs text-muted">A type with lines of its own says those; the rest say the lines for every type. Pets in rooms use a change at once.</p>
            <Lines typeId={typeId} lines={own} empty="It has no lines of its own: it says the ones for every type." canManage={canManage} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <Label as="h3">Every type</Label>
                <Badge>shared</Badge>
                <span className="text-xs text-muted">{own.length > 0 ? 'Not said by this type, which has its own. A change here is for every type without.' : 'Said by this type, and by every other without lines of its own.'}</span>
            </div>
            <Lines typeId={null} lines={shared} empty="No lines for every type." canManage={canManage} />
        </div>
    );
};

const EditorBody = ({ pet, canManageAssets, onClose }: { pet: OpenPet; canManageAssets: boolean; onClose: () => void }) => {
    // The palettes and lines are the game's content: seen and changed with its permissions, not the assets'.
    const canView = (useMe().data?.canViewContent ?? false) && pet.typeId !== null;
    const { data, error } = usePets(canView);
    const canManage = useCanManageContent(canView);
    const breeds = data?.breeds.filter(x => x.typeId === pet.typeId) ?? [];
    const own = data?.speech.filter(x => x.typeId === pet.typeId).length ?? 0;
    const count = (value: number) => data && <span className="text-xs text-muted tabular-nums">{value}</span>;
    const sections = [
        ...(canView
            ? [
                    { id: 'palettes', title: 'Palettes', icon: <Palette />, mark: count(breeds.length) },
                    { id: 'speech', title: 'What it says', icon: <MessageCircle />, mark: count(own) },
                ]
            : []),
        { id: 'bundle', title: 'Bundle', icon: <Package /> },
    ];
    const [ section, setSection ] = useState(sections[0]!.id);
    const shown = sections.find(x => x.id === section) ?? sections[0]!;

    return (
        <div className={SECTION_GRID}>
            <SectionNav sections={sections} value={shown.id} onChange={setSection} />
            <div className="min-w-0 p-4 sm:p-5">
                <h3 className="mb-4 text-base font-semibold">{shown.title}</h3>
                {shown.id !== 'bundle' && error && <ErrorNotice error={error} />}
                {shown.id !== 'bundle' && !data && !error && <Loading />}
                {shown.id === 'palettes' && data && <Palettes typeId={pet.typeId!} breeds={breeds} canManage={canManage} />}
                {shown.id === 'speech' && data && <Speech typeId={pet.typeId!} speech={data.speech} canManage={canManage} />}
                {shown.id === 'bundle' && (
                    <div className="flex max-w-2xl flex-col gap-4">
                        {pet.bundle
                            ? <BundleFacts bundle={{ kind: 'pet', name: pet.bundle }} canManage={canManageAssets} onDeleted={onClose} />
                            : <p className="rounded-lg bg-warn-soft px-3 py-2.5 text-sm text-warn">No pet bundle carries this type, so the client has nothing to draw its pets from. A sync from Habbo takes it in, or upload your own.</p>}
                    </div>
                )}
            </div>
        </div>
    );
};

/**
 * One pet type, opened from the library's list: its palettes (the body each has, how rare it is in
 * breeding, whether the catalogue sells it), the lines it says, and the bundle it is drawn from.
 * Each row is saved where it is, at once.
 */
export const PetEditor = ({ pet, canManageAssets, onClose }: { pet: OpenPet | null; canManageAssets: boolean; onClose: () => void }) => (
    <Modal
        open={!!pet}
        onClose={onClose}
        className="sm:min-h-[70dvh] sm:max-w-5xl"
        title={pet && (
            <span className="flex min-w-0 items-center gap-2.5">
                {pet.typeId !== null && <PetHead typeId={pet.typeId} paletteId={0} />}
                <span className="min-w-0 truncate font-mono">{pet.bundle ?? `type ${pet.typeId}`}</span>
                {pet.bundle && pet.typeId !== null && <span className="shrink-0 text-sm font-normal text-muted">{`type ${pet.typeId}`}</span>}
            </span>
        )}
    >
        {pet && <EditorBody key={`${pet.typeId}:${pet.bundle}`} pet={pet} canManageAssets={canManageAssets} onClose={onClose} />}
    </Modal>
);
