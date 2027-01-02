import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';

import type { ClothingBundle } from '#/api/import';
import { Button, Checkbox, IconButton, Labeled, Segmented, Select, WarningNotice } from '#/components/ui';
import { ItemPicker } from '#/pages/catalog/ProductsEditor';
import { GENDERS, KIND_LABELS, labelOf } from '#/pages/gamedata/clothingKinds';
import { HiddenLayers } from '#/pages/gamedata/HiddenLayers';

import { type Access, type ClothingForm as Form, type Giver, isOutOfReach, layersOf, type PieceForm, withPiece } from './clothing';

const ACCESS: { value: Access; label: string }[] = [
    { value: 'everyone', label: 'Everyone' },
    { value: 'club', label: 'Club' },
    { value: 'owned', label: 'Only who owns it' },
];

/** What a layer is coloured by: one of the piece's two colours, or as it is drawn. */
const COLOURS = [
    { value: 1, label: 'First colour' },
    { value: 2, label: 'Second colour' },
    { value: 0, label: 'Fixed' },
];

/** A picture the server drew from a bundle, or a blank in its place. */
const Drawn = ({ png, alt, className }: { png: string | null | undefined; alt: string; className: string }) => (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-canvas ${className}`}>
        {png
            ? <img src={`data:image/png;base64,${png}`} alt={alt} className="max-h-full max-w-full object-contain [image-rendering:pixelated]" />
            : <span className="text-2xs text-muted">no picture</span>}
    </span>
);

/** A piece's layers, one row each in the order they are drawn: the guess at their colours is wrong more often than not, so they are always in sight. */
const Layers = ({ piece, bundles, pickable, onChange }: { piece: PieceForm; bundles: ClothingBundle[]; pickable: boolean; onChange: (layers: PieceForm['layers']) => void }) => {
    const count = Math.max(...bundles.map(x => layersOf(x).length));
    const left = Array.from({ length: count }, (_, at) => at).filter(at => !piece.layers.some(x => x.at === at));
    const numberOf = (bundle: ClothingBundle, at: number) => layersOf(bundle)[at];
    const typesAt = (at: number) => [ ...new Set(bundles.flatMap(bundle => bundle.parts.filter(x => x.number === numberOf(bundle, at)).map(x => x.type))) ].join(' ');
    const swap = (index: number, by: number) => {
        const next = [ ...piece.layers ];

        [ next[index], next[index + by] ] = [ next[index + by]!, next[index]! ];
        onChange(next);
    };

    return (
        <div className="flex flex-col gap-2">
            <ul className="divide-y divide-line rounded-lg border border-line">
                {piece.layers.map((layer, index) => (
                    <li key={layer.at} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                        {bundles.map(bundle => (
                            <Drawn key={bundle.name} png={bundle.layers.find(x => x.number === numberOf(bundle, layer.at))?.image} alt={`Layer ${layer.at + 1} of ${bundle.name}`} className="size-12" />
                        ))}
                        <span className="min-w-28 flex-1 text-ui">
                            {`Layer ${layer.at + 1}`}
                            <span className="ml-2 font-mono text-2xs text-muted">{typesAt(layer.at)}</span>
                        </span>
                        <Select
                            aria-label={`Colour of layer ${layer.at + 1}`}
                            value={layer.color}
                            onChange={event => onChange(piece.layers.map(x => (x === layer ? { ...x, color: Number(event.target.value) } : x)))}
                            className="w-36"
                        >
                            {COLOURS.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
                        </Select>
                        <span className="flex">
                            <IconButton small label="Draw it further back" icon={<ArrowUp />} disabled={index === 0} onClick={() => swap(index, -1)} />
                            <IconButton small label="Draw it further in front" icon={<ArrowDown />} disabled={index === piece.layers.length - 1} onClick={() => swap(index, 1)} />
                            {pickable && <IconButton small label="Not in this piece" icon={<X />} onClick={() => onChange(piece.layers.filter(x => x !== layer))} />}
                        </span>
                    </li>
                ))}
                {piece.layers.length === 0 && <li className="px-3 py-2 text-ui text-muted">No layers.</li>}
            </ul>
            {left.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {left.map(at => (
                        <Button key={at} variant="ghost" small icon={<Plus />} onClick={() => onChange([ ...piece.layers, { at, color: 0 } ])}>{`Layer ${at + 1} (${typesAt(at)})`}</Button>
                    ))}
                </div>
            )}
        </div>
    );
};

/** The clothing furni that gives the pieces to who uses it: one of the hotel's, or one dropped at the same time. */
const GiverPicker = ({ giver, offered, onChange }: { giver: Giver | null; offered: { item: number; name: string }[]; onChange: (giver: Giver | null) => void }) => (
    <Labeled label="Given by" hint="A floor furni: used, it gives its owner the piece. One that gives clothing already gives this too; plain furniture becomes a clothing furni." group>
        <div className="flex flex-col gap-2">
            {giver && (
                <span className="flex items-center gap-2 font-mono text-ui">
                    {giver.from === 'hotel' ? giver.name : offered.find(x => x.item === giver.item)?.name}
                    <IconButton small label="None" icon={<X />} onClick={() => onChange(null)} />
                </span>
            )}
            {offered.filter(x => giver?.from !== 'import' || giver.item !== x.item).map(x => (
                <Button key={x.item} variant="secondary" className="self-start" onClick={() => onChange({ from: 'import', item: x.item })}>{`Use ${x.name}, made here`}</Button>
            ))}
            <ItemPicker type="floor" from="gamedata" value={{ id: giver?.from === 'hotel' ? giver.id : null, name: giver?.from === 'hotel' ? giver.name : null }} onPick={x => onChange({ from: 'hotel', id: x.id, name: x.name })} />
        </div>
    </Labeled>
);

/** What a piece is and who may wear it. */
const PieceFields = ({ piece, pair, onChange }: { piece: PieceForm; pair: boolean; onChange: (piece: PieceForm) => void }) => (
    <div className="grid gap-3 sm:grid-cols-2">
        <Labeled label="Kind">
            <Select value={piece.kind} onChange={event => onChange({ ...piece, kind: event.target.value })}>
                {!(piece.kind in KIND_LABELS) && <option value={piece.kind}>{piece.kind ? labelOf(piece.kind) : 'Choose one'}</option>}
                {Object.entries(KIND_LABELS).map(([ type, label ]) => <option key={type} value={type}>{label}</option>)}
            </Select>
        </Labeled>
        {pair
            ? <Labeled label="Gender" group><span className="text-ui text-muted">A piece for men and one for women, each from its own file.</span></Labeled>
            : (
                    <Labeled label="Gender">
                        <Select value={piece.gender} onChange={event => onChange({ ...piece, gender: event.target.value })}>
                            {GENDERS.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
                        </Select>
                    </Labeled>
                )}
        <Labeled label="Who can wear it" group>
            <Segmented label="Who can wear it" value={piece.access} onChange={access => onChange({ ...piece, access: access as Access })} options={ACCESS} />
        </Labeled>
        <Labeled label="Hides other clothing" hint="The part types not drawn while it is worn: a hat hides hair (hr, hrb), a long shirt the trousers (lg)." group>
            <HiddenLayers layers={piece.hides} onChange={hides => onChange({ ...piece, hides })} disabled={false} />
        </Labeled>
    </div>
);

/**
 * The piece a clothing bundle makes, filled in from its name and its pictures for staff to look
 * over: a bundle only holds pictures, and nobody can wear them without one. The men's and women's
 * files of a piece are one form that makes two; a file of several pieces has one added for each,
 * with its own layers. `folded` closes all but the colours, which need a look every time.
 */
export const ClothingForm = ({ bundles, form, onChange, offered, folded, skippable }: {
    bundles: ClothingBundle[];
    form: Form;
    onChange: (form: Form) => void;
    /** The floor furni made in the same import. */
    offered: { item: number; name: string }[];
    folded: boolean;
    /** Offers to keep the file and make no piece of it yet. */
    skippable?: boolean;
}) => {
    const set = (index: number, piece: PieceForm) => onChange({ ...form, pieces: form.pieces.map((x, i) => (i === index ? piece : x)) });
    const several = form.pieces.length > 1;
    const owned = form.pieces.some(x => x.access === 'owned');

    return (
        <div className="flex flex-col gap-4">
            {skippable && <Checkbox label="Make it wearable" hint="Left out, the file is kept and waits under Not wearable yet on the Clothing page." checked={form.make} onChange={make => onChange({ ...form, make })} />}
            {form.make && form.pieces.map((piece, index) => (
                <section key={index} className="flex flex-col gap-3">
                    {several && (
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold">{`Piece ${index + 1}`}</h3>
                            <IconButton small label="Leave this piece out" tone="bad" icon={<Trash2 />} onClick={() => onChange({ ...form, pieces: form.pieces.filter((_, i) => i !== index) })} />
                        </div>
                    )}
                    <div className="flex flex-wrap items-start gap-4">
                        <div className="flex gap-2">
                            {bundles.map(x => <Drawn key={x.name} png={x.picture} alt={x.name} className="h-36 w-24" />)}
                        </div>
                        <div className="min-w-64 flex-1">
                            <Layers piece={piece} bundles={bundles} pickable={several} onChange={layers => set(index, { ...piece, layers })} />
                        </div>
                    </div>
                    <details open={!folded || !piece.kind || undefined}>
                        <summary className="cursor-pointer text-xs text-muted">
                            {[ piece.kind ? labelOf(piece.kind) : 'No kind yet', bundles.length > 1 ? 'Men and women' : GENDERS.find(x => x.value === piece.gender)?.label, ACCESS.find(x => x.value === piece.access)!.label ].join(' · ')}
                        </summary>
                        <div className="pt-3">
                            <PieceFields piece={piece} pair={bundles.length > 1} onChange={next => set(index, next)} />
                        </div>
                    </details>
                </section>
            ))}
            {form.make && owned && <GiverPicker giver={form.giver} offered={offered} onChange={giver => onChange({ ...form, giver })} />}
            {form.make && isOutOfReach(form) && <WarningNotice>Nobody can get it yet: no furni gives it. You can pick one later, or give it on a player's inventory.</WarningNotice>}
            {form.make && <Button variant="ghost" icon={<Plus />} className="self-start" onClick={() => onChange(withPiece(form))}>Add another piece</Button>}
        </div>
    );
};
