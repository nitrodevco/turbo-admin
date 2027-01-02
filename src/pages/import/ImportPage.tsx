import { Download, FileUp } from 'lucide-react';
import { type DragEvent, useState } from 'react';
import { useSearchParams } from 'react-router';

import { ask } from '#/components/confirm';
import { Button, PageBody, PageHeader, TextButton } from '#/components/ui';
import { usePlace } from '#/layout/nav';
import { cx } from '#/lib/cx';
import { isFolder, kindFor } from '#/lib/importTo';
import { plural } from '#/lib/plural';

import { clothingProblem } from './clothing';
import { ClothingCard, ImportCard } from './ImportCards';
import { formOf, groupsOf, isGroup, jobsOf } from './items';
import { useImport } from './useImport';

const DropArea = ({ onFiles }: { onFiles: (files: FileList) => void }) => {
    const [ over, setOver ] = useState(false);

    const drop = (event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        onFiles(event.dataTransfer.files);
    };

    return (
        <label
            onDragOver={(event) => {
                event.preventDefault();
                setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={drop}
            className={cx(
                'flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors focus-within:border-accent',
                over ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-accent',
            )}
        >
            <FileUp className="size-7 text-muted" aria-hidden />
            <span className="text-sm font-medium">Drop files here, or choose them</span>
            <span className="max-w-xl text-xs text-muted">
                Content packs (.zip), furniture, clothing, effects, pets and chat bubbles (.swf, .hab, .nitro), badges and any other picture, sounds (.mp3), rooms, and captures of Habbo&apos;s catalog or reward tracks (.json). Each is read for what it is; nothing is changed before you install.
            </span>
            <input
                type="file"
                multiple
                className="sr-only"
                onChange={(event) => {
                    if (event.target.files)
                        onFiles(event.target.files);

                    event.target.value = '';
                }}
            />
        </label>
    );
};

/** What the page was opened for from elsewhere: the name the next file is kept as, or the folder its pictures go to. */
const HandedOver = ({ to, onClear }: { to: string; onClear: () => void }) => (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-accent-soft px-3 py-2 text-xs" role="status">
        <span>
            {isFolder(to) ? 'Pictures are kept in ' : `The next ${kindFor(to)} is kept as `}
            <span className="font-mono break-all">{to}</span>
        </span>
        <TextButton inline onClick={onClear}>Use its own name</TextButton>
    </p>
);

/**
 * The one place anything is brought into the hotel: files of any kind dropped together, each
 * recognised by what is in it and shown with what it would do, and one button that installs them
 * all. What a file needs of staff is on its card; one that waits for them, or can't be taken, stays
 * on the page while the rest is installed. A page with a file missing or to be replaced sends staff
 * here with what to keep it as (`?to=`, `lib/importTo.ts`).
 */
export const ImportPage = () => {
    const place = usePlace();
    const { items, forms, installing, add, change, rename, install, setForm, remove } = useImport();
    const [ params, setParams ] = useSearchParams();
    const to = params.get('to');
    const shown = groupsOf(items);
    const { jobs, ready, warnings } = jobsOf(items, forms);
    const left = items.filter(x => x.done === null).length;
    // The floor furni made here, which a piece of clothing can be given by.
    const offered = items.flatMap(x => (x.furniture && (x.furniture.make || x.made) && x.furniture.form.kind === 'floor'
        ? [ { item: x.id, name: String(x.furniture.form.values.classname ?? '') } ]
        : []));
    const isOnlyClothing = shown.filter(isGroup).length === 1;

    const drop = (files: FileList) => {
        if (to !== null && add(files, to) === null)
            setParams({}, { replace: true });
        else if (to === null)
            add(files, null);
    };

    const start = () => {
        if (warnings.length === 0) {
            void install(jobs);

            return;
        }

        ask({ title: `Install ${plural(ready.length, 'file')}?`, body: warnings.join(' '), confirm: 'Install', danger: true }, () => void install(jobs));
    };

    return (
        <>
            <PageHeader {...place} description="Anything the hotel can take, dropped in one place">
                {items.some(x => x.done !== null) && <Button variant="ghost" onClick={() => remove(items.filter(x => x.done !== null))} disabled={installing}>Clear the installed</Button>}
            </PageHeader>
            <PageBody>
                {to && <HandedOver to={to} onClear={() => setParams({}, { replace: true })} />}
                <DropArea onFiles={drop} />
                {shown.length > 0 && (
                    <ul className="flex flex-col gap-3">
                        {shown.map((x) => {
                            if (!isGroup(x))
                                return <ImportCard key={x.id} item={x} disabled={installing} onChange={to => change(x.id, to)} onRename={name => rename(x, name)} onRemove={() => remove([ x ])} />;

                            const form = formOf(forms, x);

                            return (
                                <ClothingCard
                                    key={x.key}
                                    group={x}
                                    form={form}
                                    problem={form.make ? clothingProblem(form) : null}
                                    folded={!isOnlyClothing}
                                    offered={offered}
                                    disabled={installing}
                                    onForm={next => setForm(x.key, next)}
                                    onChange={(item, to) => change(item.id, to)}
                                    onRename={rename}
                                    onRemove={item => remove([ item ])}
                                />
                            );
                        })}
                    </ul>
                )}
                {left > 0 && (
                    <div className="save-bar flex flex-wrap items-center gap-3 p-3">
                        <span className="mr-auto text-xs text-muted">
                            {ready.length === left ? plural(left, 'file') : `${ready.length} of ${plural(left, 'file')} ready`}
                            {ready.length > 0 && ready.length < left && '. The others stay here.'}
                        </span>
                        <Button icon={<Download />} disabled={ready.length === 0 || installing} onClick={start}>{installing ? 'Installing…' : 'Install'}</Button>
                    </div>
                )}
            </PageBody>
        </>
    );
};
