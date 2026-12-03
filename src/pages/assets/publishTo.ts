import { type AssetTarget, usePublish } from '#/api/bundles';
import { ask } from '#/components/confirm';
import { toastError } from '#/components/toast';
import { plural } from '#/lib/plural';

/**
 * Publishing to a target: a dry run at once (it only counts), a publish after saying what it sends
 * and whether it deletes. The target's card and the steps over Sync & publish both publish so.
 */
export const usePublishTo = () => {
    const publish = usePublish();

    const start = (target: AssetTarget, dryRun: boolean, deleteRemoved: boolean) =>
        publish.mutate({ id: target.id, dryRun, deleteRemoved }, { onError: toastError });

    const confirm = (target: AssetTarget, deleteRemoved: boolean) => ask(
        {
            title: `Publish to ${target.name}?`,
            body: `${target.pending > 0 ? `Sends the ${plural(target.pending, 'file')} it lacks or holds an older copy of, so players can load them.` : 'It looks up to date; only what changed is sent.'} ${deleteRemoved ? 'What the hotel no longer has is deleted from it.' : 'Nothing is deleted from it.'}`,
            confirm: 'Publish',
            danger: deleteRemoved,
        },
        () => start(target, false, deleteRemoved),
    );

    return { dryRun: (target: AssetTarget, deleteRemoved: boolean) => start(target, true, deleteRemoved), confirm, isPending: publish.isPending };
};
