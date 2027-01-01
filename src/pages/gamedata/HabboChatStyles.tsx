import { FileUp, MonitorDown, Package, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { type ChatStyleClientPreview, type ChatStyleImportResult, useCanManageContent, useChatStyleImportPreview, useImportChatStyles, useResetChatStyles } from '#/api/content';
import { followedRelease, type HabboClientRelease, useHabboClient } from '#/api/gamedata';
import { useMe } from '#/api/queries';
import { ask } from '#/components/confirm';
import { toast, toastError } from '#/components/toast';
import { Button, ButtonLink, Checkbox, FileButton, Panel } from '#/components/ui';
import { plural } from '#/lib/plural';

import { HabboWaiting } from './frame';
import { HabboUpdate, ReviewItem } from './parts';

/** What a take-in did, as its toast says it. */
const tookIn = ({ added, updated, kept }: ChatStyleImportResult) =>
    `Took in ${plural(added + updated, 'chat style')}: ${added} new, ${updated} changed${kept ? `, ${kept} kept as changed here` : ''}.`;

const PART_NAMES: Record<string, string> = { assetId: 'asset id', staffOverrideable: 'staff flag', allowHTML: 'HTML flag', notification: 'notification flag', regPoints: 'reg points' };

/** What of a style's look differs, in words: its fields by name, its bitmaps by the client's file names. */
const changesOf = (changes: string[]) => changes.map(x => PART_NAMES[x] ?? x).join(', ');

/**
 * The chat styles of Habbo's HTML client (`release`, the one the hotel builds from): what taking
 * them in would add, update and keep as changed here, to review and take in, as the furniture data
 * is. A style changed here since it was taken from the client keeps the hotel's look unless the
 * viewer ticks to replace those too, which also puts back Habbo's look of one Habbo left as it was.
 * A habbo-free-flow-chat-com bundle file (another hotel's, or one built elsewhere) is taken in here
 * too; styles that come in a pack (`content/chat-styles.json`) are where the Packs button leads.
 * Taking in needs content.manage; `preview` is undefined while it is worked out.
 */
export const HabboChatStyles = ({ release, preview, error, defaultOpen }: { release: HabboClientRelease; preview: ChatStyleClientPreview | undefined; error: unknown; defaultOpen?: boolean }) => {
    const canManage = useCanManageContent();
    const canViewPlugins = useMe().data?.canViewPlugins;
    const take = useImportChatStyles();
    const reset = useResetChatStyles();
    const [ replace, setReplace ] = useState(false);
    const replacing = replace && !!preview && preview.changedHere > 0;
    const waiting = preview ? preview.added + preview.updated + preview.kept : 0;

    const run = (from: File | 'client' | 'client-replace') => take.mutate(from, {
        onSuccess: (result) => {
            setReplace(false);
            toast(tookIn(result));
        },
        onError: toastError,
    });

    const body = [
        `${plural(preview?.added ?? 0, 'style')} added and ${preview?.updated ?? 0} updated to Habbo's look.`,
        replacing
            ? `The ${plural(preview!.changedHere, 'style')} changed here take Habbo's look too.`
            : preview?.kept ? `${plural(preview.kept, 'style')} changed here keep the hotel's look.` : null,
        'Players see the new looks once they are published.',
    ].filter(Boolean).join(' ');

    return (
        <>
            <HabboUpdate
                defaultOpen={defaultOpen}
                title="chat styles"
                version={{ name: release.version, holds: preview ? plural(preview.styles, 'style') : 'chat library', foundAt: release.downloadedAt, importedAt: preview?.takenAt ?? null }}
                preview={preview && { ...preview, truncated: false, listed: preview.items.length }}
                error={error}
                extra={replacing && <span><span className="text-warn">{preview!.changedHere.toLocaleString()}</span> changed here replaced</span>}
                file="chat-styles"
                canManage={canManage}
                canTake={waiting > 0 || replacing}
                confirm={{ title: 'Take in Habbo\'s chat styles?', body }}
                onTake={() => run(replacing ? 'client-replace' : 'client')}
                taking={take.isPending}
                takeError={null}
            >
                {preview?.items.map(item => (
                    <ReviewItem key={item.clientStyleId} action={item.action} name={item.assetId} kind={`#${item.clientStyleId}`}>
                        {item.changes.length > 0 && (
                            <span className={item.action === 2 ? 'text-xs text-warn' : 'text-xs text-muted'}>
                                {item.action === 2 ? `Changed here; Habbo has a new ${changesOf(item.changes)}` : changesOf(item.changes)}
                            </span>
                        )}
                    </ReviewItem>
                ))}
            </HabboUpdate>
            {canManage && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3">
                    <div className="min-w-0 flex-[1_1_16rem]">
                        {preview && preview.changedHere > 0 && (
                            <Checkbox
                                label={`Replace the ${plural(preview.changedHere, 'style')} changed here too`}
                                hint="They were changed here since they were taken from Habbo's client. Left off, they keep the hotel's look."
                                checked={replace}
                                disabled={take.isPending}
                                onChange={setReplace}
                            />
                        )}
                    </div>
                    <Button
                        variant="ghost"
                        icon={<RotateCcw />}
                        disabled={take.isPending || reset.isPending}
                        title="Every style Habbo's client has, put back to Habbo's own"
                        onClick={() => ask(
                            {
                                title: 'Reset the chat styles to Habbo\'s?',
                                body: `Every style in Habbo's ${release.version} gets Habbo's look back, and who may speak with it (club, ambassadors, staff, bought) as Habbo has it. Every change made here to those styles is lost. Styles the hotel added itself are left. Players see it once published.`,
                                confirm: 'Reset',
                            },
                            () => reset.mutate(undefined, {
                                onSuccess: (result) => {
                                    setReplace(false);
                                    toast(`Reset ${plural(result.updated, 'chat style')} to Habbo's${result.added ? `, and added ${result.added}` : ''}.`);
                                },
                                onError: toastError,
                            }),
                        )}
                    >
                        Reset to Habbo's
                    </Button>
                    <FileButton accept=".nitro" icon={<FileUp />} variant="ghost" busy={take.isPending} title="A habbo-free-flow-chat-com bundle: another hotel's, or one built elsewhere" onFile={file => run(file)}>
                        Take in a bundle file
                    </FileButton>
                    {canViewPlugins && <ButtonLink to="/plugins" icon={<Package />}>Packs</ButtonLink>}
                </div>
            )}
        </>
    );
};

/** In the chat styles' place before a release of Habbo's HTML client is downloaded, under the note that says so: where to get one. */
export const NoClientRelease = () => (
    <Panel>
        <div className="flex items-center gap-3 px-4 py-3 text-sm text-muted">
            <MonitorDown className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
                Its chat styles are taken in here once one is. Check Habbo to download its newest release; it is listed under
                {' '}
                <Link to="/gamedata/updates/publish" className="text-accent hover:underline">Publish</Link>
                .
            </span>
        </div>
    </Panel>
);

/**
 * On Chat bubbles, which no longer takes styles in itself: how many changes Habbo's client has to
 * the chat styles that the hotel hasn't taken in, with a way to their category on Sync & publish.
 * Nothing when none wait. Only for a viewer who may see the gamedata, as that page needs.
 */
export const WaitingChatStyles = () => {
    const followed = followedRelease(useHabboClient().data);
    const { data } = useChatStyleImportPreview(followed?.version ?? null, true);
    const waiting = data ? data.added + data.updated + data.kept : 0;

    return waiting > 0 ? <HabboWaiting what={plural(waiting, 'chat style change')} pick="chat-styles" /> : null;
};
