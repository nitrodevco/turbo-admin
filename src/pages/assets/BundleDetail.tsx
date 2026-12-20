import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { type BundleKind, bundleNoun, downloadBundle, isBundleKind, useBundle, useDeleteBundle, useSetEffectDuration } from '#/api/bundles';
import { ask } from '#/components/confirm';
import { Modal, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Ago, Badge, Button, ErrorNotice, Input, Kv, Label, Loading } from '#/components/ui';
import { formatBytes } from '#/lib/format';
import { plural } from '#/lib/plural';

import { BundleIcon } from './BundleIcon';

/**
 * How long one use of an effect lasts: its own length in seconds, or nothing for the hotel's usual
 * one (`Turbo:Effects:DefaultDurationSeconds`). Staff who manage the assets can change it.
 */
const EffectLength = ({ effectId, seconds, canManage }: { effectId: number; seconds: number | null; canManage: boolean }) => {
    const save = useSetEffectDuration();
    const [ draft, setDraft ] = useState(seconds === null ? '' : String(seconds));
    const wanted = draft.trim() === '' ? null : Number(draft);
    const valid = wanted === null || (Number.isInteger(wanted) && wanted >= 1);

    if (!canManage)
        return <>{seconds === null ? 'the hotel\'s usual' : `${seconds} s`}</>;

    return (
        <span className="flex items-center justify-end gap-2">
            <Input
                small
                type="number"
                min={1}
                className="w-28 text-right"
                aria-label="Seconds one use lasts"
                placeholder="usual"
                value={draft}
                onChange={event => setDraft(event.target.value)}
            />
            <Button
                small
                variant="secondary"
                disabled={!valid || wanted === seconds || save.isPending}
                onClick={() => save.mutate({ effectId, seconds: wanted }, {
                    onSuccess: () => toast(wanted === null ? 'The effect lasts the hotel\'s usual length.' : `The effect lasts ${wanted} seconds.`),
                    onError: toastError,
                })}
            >
                Save
            </Button>
        </span>
    );
};

/**
 * What there is to know of one bundle: where it came from, its hash, and what its zip holds; it
 * can be downloaded, and deleted by staff who manage the assets (a Habbo library comes back with
 * the next sync). The inside of `BundleDetail`, and of an editor that shows its bundle in a section.
 */
export const BundleFacts = ({ bundle, canManage, onDeleted }: { bundle: { kind: BundleKind; name: string }; canManage: boolean; onDeleted: () => void }) => {
    const { data, error } = useBundle(bundle);
    const remove = useDeleteBundle();
    const [ downloading, setDownloading ] = useState(false);
    const total = data?.files.reduce((sum, file) => sum + file.size, 0) ?? 0;
    const effectId = data?.ids[0];

    const download = () => {
        setDownloading(true);
        downloadBundle(bundle.kind, bundle.name).catch(toastError).finally(() => setDownloading(false));
    };

    if (error) return <ErrorNotice error={error} />;
    if (!data) return <Loading />;

    return (
        <>
            <div className="flex flex-wrap items-center gap-1.5">
                <Badge>{data.kind}</Badge>
                <Badge tone={data.source === 'habbo' ? 'neutral' : 'accent'}>{data.source}</Badge>
                {data.error ? <Badge tone="red">failed</Badge> : <Badge tone="green">ok</Badge>}
                {!data.used && <Badge tone="amber">unused</Badge>}
            </div>

            {data.error && <ErrorNotice error={new Error(data.error)} />}

            <dl className="rounded-xl border border-line">
                <Kv label="Revision" mono>{data.revision ?? '-'}</Kv>
                <Kv label="Size" mono>{formatBytes(data.size)}</Kv>
                <Kv label={data.kind === 'pet' ? 'Pet type' : data.kind === 'effect' ? 'Effect' : 'Ids'} mono>{data.ids.length > 0 ? data.ids.join(', ') : '-'}</Kv>
                {data.kind === 'effect' && effectId !== undefined && (
                    <Kv label="One use lasts (seconds)">
                        <EffectLength key={`${effectId}:${data.effectDurationSeconds ?? ''}`} effectId={effectId} seconds={data.effectDurationSeconds} canManage={canManage} />
                    </Kv>
                )}
                <Kv label="Updated"><Ago at={data.updatedAt} /></Kv>
                <Kv label="Path" mono><span className="break-all">{data.path}</span></Kv>
                <Kv label="Hash" mono><span className="text-xs break-all">{data.hash ?? '-'}</span></Kv>
            </dl>

            {isBundleKind(bundle.kind) && (
                <div>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                        <Label>In the zip</Label>
                        <span className="font-mono text-xs text-muted">{`${plural(data.files.length, 'file')}, ${formatBytes(total)}`}</span>
                    </div>
                    {data.files.length > 0
                        ? (
                                <ul className="divide-y divide-line rounded-xl border border-line font-mono text-xs">
                                    {data.files.map(file => (
                                        <li key={file.name} className="flex items-center justify-between gap-3 px-3 py-2">
                                            <span className="min-w-0 truncate" title={file.name}>{file.name}</span>
                                            <span className="shrink-0 text-muted tabular-nums">{formatBytes(file.size)}</span>
                                        </li>
                                    ))}
                                </ul>
                            )
                        : <p className="text-sm text-muted">It has no file.</p>}
                </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                {canManage
                    ? (
                            <Button
                                variant="danger"
                                icon={<Trash2 />}
                                disabled={remove.isPending}
                                onClick={() => ask(
                                    `Delete the ${bundleNoun(bundle.kind)} ${bundle.name}? ${data.source === 'habbo' ? 'The next sync downloads it again from Habbo.' : data.source === 'built' ? 'It is built again on the next change to what it is built from.' : 'It was uploaded, so it is gone until it is uploaded again.'}`,
                                    () => remove.mutate(bundle, {
                                        onSuccess: () => {
                                            toast(`Deleted ${bundle.name}.`);
                                            onDeleted();
                                        },
                                        onError: toastError,
                                    }),
                                )}
                            >
                                Delete
                            </Button>
                        )
                    : <span />}
                <Button icon={<Download />} disabled={downloading || (isBundleKind(bundle.kind) ? data.files.length === 0 : !data.hash)} onClick={download}>
                    {downloading ? 'Downloading' : isBundleKind(bundle.kind) ? 'Download .nitro' : 'Download'}
                </Button>
            </div>
        </>
    );
};

/** One bundle, opened from its list. */
export const BundleDetail = ({ bundle, canManage, onClose }: { bundle: { kind: BundleKind; name: string } | null; canManage: boolean; onClose: () => void }) => {
    const { data } = useBundle(bundle);

    return (
        <Modal
            open={!!bundle}
            onClose={onClose}
            className="sm:h-fit! sm:max-w-2xl"
            title={bundle && (
                <span className="flex items-center gap-2.5">
                    <BundleIcon kind={bundle.kind} name={bundle.name} ids={data?.ids} className="size-8" />
                    <span className="truncate font-mono">{bundle.name}</span>
                </span>
            )}
        >
            {bundle && <ModalBody><BundleFacts bundle={bundle} canManage={canManage} onDeleted={onClose} /></ModalBody>}
        </Modal>
    );
};
