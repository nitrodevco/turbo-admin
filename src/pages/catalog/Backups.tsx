import { ArchiveRestore, DatabaseBackup, Download, Eraser, FileUp, Save, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';

import { type CatalogBackup, catalogCalls, type CatalogTree, downloadCatalogBackup, useCatalogBackups, useCatalogEdit } from '#/api/catalog';
import { ask } from '#/components/confirm';
import { toast, toastError } from '#/components/toast';
import { Badge, Button, Checkbox, EmptyState, ErrorNotice, FileButton, IconButton, Input, Loading } from '#/components/ui';
import { formatDateTime } from '#/lib/time';

/** The longest name a backup takes, as the server holds it. */
const NAME_MAX_LENGTH = 100;

const BackupRow = ({ backup, canManage, busy, downloading, onDownload, onRollback, onDelete }: { backup: CatalogBackup; canManage: boolean; busy: boolean; downloading: boolean; onDownload: () => void; onRollback: () => void; onDelete: () => void }) => (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium">{backup.name}</span>
                {backup.automatic && <Badge tone="amber">Automatic</Badge>}
            </div>
            <div className="truncate text-xs text-muted">
                {formatDateTime(backup.takenAtUtc)}
                {' · '}
                {backup.takenByName ?? `player ${backup.takenById}`}
            </div>
        </div>
        <div className="text-xs text-muted tabular-nums">
            {backup.pages.toLocaleString()} pages · {backup.offers.toLocaleString()} offers · {backup.featuredItems} featured
        </div>
        <div className="flex items-center gap-1.5">
            <Button variant="secondary" icon={<Download />} disabled={downloading} onClick={onDownload} title={`Save ${backup.fileName}: every row it keeps, as gzipped JSON`}>
                Download
            </Button>
            {canManage && (
                <>
                    <Button variant="secondary" icon={<ArchiveRestore />} disabled={busy} onClick={onRollback} title="Put the catalog back as this backup has it">
                        Roll back
                    </Button>
                    <IconButton label={`Delete the backup ${backup.name}`} icon={<Trash2 />} tone="bad" disabled={busy} onClick={onDelete} />
                </>
            )}
        </div>
    </li>
);

/**
 * The catalog's backups: copies of every page, offer, product and featured item as they were
 * saved when taken. Rolling back puts the catalog back as one is, ids included, as one change that
 * can be undone and goes live when published; what it replaces is backed up first, so a rollback
 * can itself be rolled back after a publish. Limited series stay as they are. Resetting empties
 * the catalog to its root, backed up first in the same way. Restoring from a file does what a
 * rollback does with a file from this computer: an SQL backup of the catalog's tables or a
 * backup's downloaded file, whose rows the server reads without running any of it. Anyone who can
 * see the catalog can download a backup's file, to keep a copy off the server.
 */
export const Backups = ({ tree }: { tree: CatalogTree }) => {
    const backups = useCatalogBackups();
    const take = useCatalogEdit(catalogCalls.backup);
    const rollback = useCatalogEdit(catalogCalls.rollback);
    const remove = useCatalogEdit(catalogCalls.deleteBackup);
    const reset = useCatalogEdit(catalogCalls.reset);
    const restore = useCatalogEdit(catalogCalls.restoreFile);
    const [ name, setName ] = useState('');
    const [ removeLimited, setRemoveLimited ] = useState(false);
    const [ downloading, setDownloading ] = useState(false);
    const busy = take.isPending || rollback.isPending || remove.isPending || reset.isPending || restore.isPending;
    const items = backups.data?.items ?? [];

    const doTake = () => take.mutate([ name ], {
        onSuccess: () => {
            setName('');
            toast('Backed up: every page, offer and featured item as saved now.');
        },
        onError: toastError,
    });

    const doRollback = (backup: CatalogBackup) => {
        ask({
            title: `Roll the catalog back to "${backup.name}"?`,
            body: 'Every page, offer and featured item goes back as it has them. What is there now is backed up first, and you can undo it. Players get it when you publish.',
            confirm: 'Roll back',
        }, () => {
            rollback.mutate([ backup.id ], {
                onSuccess: () => toast(`Rolled back to "${backup.name}". Publish to put it in front of players.`),
                onError: toastError,
            });
        });
    };

    const doRestore = (file: File) => {
        ask({
            title: `Restore the catalog from "${file.name}"?`,
            body: 'Every page, offer and featured item goes back as the file has them; a table it leaves out stays as it is. What is there now is backed up first, and you can undo it. Players get it when you publish.',
            confirm: 'Restore',
        }, () => {
            restore.mutate([ file ], {
                onSuccess: () => toast(`Restored the catalog from "${file.name}". Publish to put it in front of players.`),
                onError: toastError,
            });
        });
    };

    const doReset = () => {
        ask({
            title: 'Reset the catalog?',
            body: removeLimited
                ? 'Every page but the root, and every offer and featured item, is taken away, and every limited series with its raffle entries and sales. What is there now is backed up first, and you can undo it, but the limited series stay gone. Furni players already have is kept. Players get the empty catalog when you publish.'
                : 'Every page but the root, and every offer and featured item, is taken away. What is there now is backed up first, and you can undo it. Players get the empty catalog when you publish.',
            confirm: 'Reset',
        }, () => {
            reset.mutate([ removeLimited ], {
                onSuccess: () => toast('Reset: the catalog is empty, and what was there is kept as "Before resetting the catalog". Publish to put it in front of players.'),
                onError: toastError,
            });
        });
    };

    const doDownload = (backup: CatalogBackup) => {
        setDownloading(true);
        downloadCatalogBackup(backup).catch(toastError).finally(() => setDownloading(false));
    };

    const doDelete = (backup: CatalogBackup) => {
        ask({ title: `Delete the backup "${backup.name}"?`, body: 'It can\'t be brought back.', confirm: 'Delete' }, () => {
            remove.mutate([ backup.id ], {
                onSuccess: () => toast(`Deleted the backup "${backup.name}".`),
                onError: toastError,
            });
        });
    };

    return (
        <div className="flex flex-col gap-3">
            {tree.canManage && (
                <form
                    className="card flex flex-wrap items-center gap-3 p-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        doTake();
                    }}
                >
                    <span className="flex items-center gap-2 text-sm font-medium">
                        <DatabaseBackup className="size-4 text-accent" />
                        Back up the catalog
                    </span>
                    <Input value={name} onChange={event => setName(event.target.value)} maxLength={NAME_MAX_LENGTH} placeholder="Name it (optional)" aria-label="Backup name" className="min-w-0 flex-1 sm:max-w-sm" />
                    <Button type="submit" icon={<Save />} disabled={busy}>
                        Back up now
                    </Button>
                    <p className="w-full text-xs text-muted">
                        Keeps every page, offer and featured item as they are saved now, published or not. Rolling back is one change you can undo, and goes live when you publish.
                    </p>
                </form>
            )}

            {tree.canManage && (
                <div className="card flex flex-wrap items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-medium">
                            <FileUp className="size-4 text-accent" />
                            Restore from a file
                        </span>
                        <p className="text-xs text-muted">
                            An SQL backup from this computer (the Database page's, mysqldump's or phpMyAdmin's, gzipped or not), or a backup's downloaded file. Only the rows of the catalog's tables are read, and none of the file is run. It is one change you can undo, and goes live when you publish.
                        </p>
                    </div>
                    <FileButton accept=".sql,.gz,application/sql,application/gzip" icon={<Upload />} busy={busy} title="Choose an .sql, .sql.gz or .json.gz file" onFile={doRestore}>
                        {restore.isPending ? 'Restoring…' : 'Choose a file'}
                    </FileButton>
                </div>
            )}

            {backups.error && <ErrorNotice error={backups.error} />}
            {backups.isPending && <Loading />}
            {backups.data && items.length === 0 && (
                <EmptyState framed icon={<DatabaseBackup className="text-muted" />}>No backups yet.</EmptyState>
            )}
            {items.length > 0 && (
                <ul className="card divide-y divide-line overflow-hidden">
                    {items.map(backup => (
                        <BackupRow
                            key={backup.id}
                            backup={backup}
                            canManage={tree.canManage}
                            busy={busy}
                            downloading={downloading}
                            onDownload={() => doDownload(backup)}
                            onRollback={() => doRollback(backup)}
                            onDelete={() => doDelete(backup)}
                        />
                    ))}
                </ul>
            )}

            {tree.canManage && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-bad-line bg-bad-soft/50 p-3">
                    <div className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-medium">
                            <Eraser className="size-4 text-bad" />
                            Reset the catalog
                        </span>
                        <p className="text-xs text-muted">
                            Takes away every page but the root, and every offer, product and featured item, to start again or import a catalog into. It is backed up first, can be undone, and goes live when you publish.
                        </p>
                        <Checkbox
                            label="Remove limited series too"
                            hint="Every series goes with its raffle entries and sales, and an undo does not bring them back. Furni players already won or bought stays theirs. Without it, a catalog that sells limited series is not reset."
                            checked={removeLimited}
                            onChange={setRemoveLimited}
                            disabled={busy}
                        />
                    </div>
                    <Button variant="danger" icon={<Eraser />} disabled={busy} onClick={doReset}>
                        Reset
                    </Button>
                </div>
            )}
        </div>
    );
};
