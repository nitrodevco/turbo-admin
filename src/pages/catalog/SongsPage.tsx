import { Disc3, Plus, Save, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useCatalogTree } from '#/api/catalog';
import { songCalls, type SongDetail, type SongInput, useSong, useSongEdit, useSongs } from '#/api/songs';
import { ask, LEAVE_UNSAVED } from '#/components/confirm';
import { closeOrAsk } from '#/components/dialog';
import { Modal, ModalActions, ModalBody } from '#/components/Modal';
import { toast } from '#/components/toast';
import { Badge, Button, EmptyState, ErrorNotice, Field, Labeled, Loading, PageBody, PageHeader, Panel, Switch, Textarea } from '#/components/ui';
import { cx, rowFill } from '#/lib/cx';
import { plural } from '#/lib/plural';

import { catalogTabs } from './catalogTabs';

/** Seconds as minutes and seconds, as the jukebox shows them. */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** "3:25", "205" or "3m25s" back to seconds; null when it says none. */
const secondsOf = (text: string) => {
    const parts = text.trim().split(':');

    if (parts.length === 2)
        return Number(parts[0]) * 60 + Number(parts[1]);

    return Number(text.trim()) || null;
};

const inputOf = (song: SongDetail | null): SongInput => ({
    name: song?.name ?? '',
    author: song?.author ?? '',
    track: song?.track ?? '',
    length: song?.length ?? 0,
    official: song?.official ?? true,
    code: song?.code ?? null,
});

/** One song's fields: what it is called, who made it, its track and length, and how the catalog sells it. */
const SongEditor = ({ song, canManage, onSaved, onClose, onUnsaved }: { song: SongDetail | null; canManage: boolean; onSaved: (id: number) => void; onClose: () => void; onUnsaved: (unsaved: boolean) => void }) => {
    const [ start ] = useState(() => inputOf(song));
    const [ startLength ] = useState(() => (song ? clock(song.length) : ''));
    const [ draft, setDraft ] = useState(start);
    const [ length, setLength ] = useState(startLength);
    const save = useSongEdit(song ? (input: SongInput) => songCalls.update(song.id, input) : songCalls.create);
    const remove = useSongEdit(songCalls.delete);
    const set = <K extends keyof SongInput>(key: K, value: SongInput[K]) => setDraft({ ...draft, [key]: value });

    const unsaved = length !== startLength || JSON.stringify(draft) !== JSON.stringify(start);

    // The dialog asks before it closes on changes not saved; none are left once this is gone.
    useEffect(() => {
        onUnsaved(unsaved);

        return () => onUnsaved(false);
    }, [ unsaved, onUnsaved ]);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        save.mutate([ { ...draft, length: secondsOf(length) ?? 0 } ], {
            onSuccess: (saved) => {
                toast(song ? `Saved ${saved.name}.` : `Added ${saved.name}.`);
                onSaved(saved.id);
            },
        });
    };

    return (
        <ModalBody onSubmit={submit}>
            <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name" name="song-name" value={draft.name} onChange={event => set('name', event.target.value)} required maxLength={100} disabled={!canManage} />
                <Field label="Author" name="song-author" value={draft.author} onChange={event => set('author', event.target.value)} maxLength={50} disabled={!canManage} />
                <Field
                    label="Length"
                    name="song-length"
                    value={length}
                    onChange={event => setLength(event.target.value)}
                    placeholder="3:25"
                    hint="Minutes:seconds, or seconds. It has to match the track: the jukebox moves on when it's up."
                    required
                    disabled={!canManage}
                    className="font-mono"
                />
                <Field
                    label="Catalog code"
                    name="song-code"
                    value={draft.code ?? ''}
                    onChange={event => set('code', event.target.value.trim() || null)}
                    placeholder="optional, e.g. habbo_theme"
                    hint="Product data SONG <code> names the disc in the catalog. It can't start with a digit."
                    maxLength={50}
                    spellCheck={false}
                    disabled={!canManage}
                    className="font-mono"
                />
            </div>
            <Labeled label="Track" hint="The song in the client's trax format, as the trax machine writes it (1:0,4;2:0,4;…).">
                <Textarea value={draft.track} onChange={event => set('track', event.target.value)} rows={5} required spellCheck={false} disabled={!canManage} className="font-mono" />
            </Labeled>
            <Switch label="Official" hint="Only official songs are sold on song discs." checked={draft.official} onChange={value => set('official', value)} disabled={!canManage} />
            {(save.error ?? remove.error) && <ErrorNotice error={save.error ?? remove.error} />}
            <ModalActions>
                {song && canManage && (
                    <Button
                        variant="danger-ghost"
                        icon={<Trash2 />}
                        disabled={remove.isPending || song.discs > 0}
                        onClick={() => ask({ title: `Delete ${song.name}?`, confirm: 'Delete' }, () => remove.mutate([ song.id ], {
                            onSuccess: () => {
                                toast(`Deleted ${song.name}.`);
                                onClose();
                            },
                        }))}
                    >
                        Delete
                    </Button>
                )}
                {song && canManage && song.discs > 0 && <span className="text-xs text-muted">{song.discs} disc{song.discs === 1 ? ' carries' : 's carry'} it, so it can't be deleted.</span>}
                <span className="flex-1" />
                <Button variant="ghost" onClick={() => closeOrAsk(onClose, unsaved ? LEAVE_UNSAVED : null)}>{canManage ? 'Cancel' : 'Close'}</Button>
                {canManage && <Button type="submit" icon={<Save />} disabled={save.isPending}>{song ? 'Save song' : 'Add song'}</Button>}
            </ModalActions>
        </ModalBody>
    );
};

/**
 * The hotel's trax songs, which jukeboxes play off song discs: the list, and one to add or change.
 * Official songs are sold on discs from the catalog (a song disc is the song_disk furni carrying
 * the song's number); the Song discs builder makes a soundmachine page of them. Picking a song
 * opens it in a dialog over the list; the open song lives in the address.
 */
export const SongsPage = () => {
    const [ params, setParams ] = useSearchParams();
    const opened = params.get('song');
    const selected = opened === 'new' ? 'new' : Number(opened) || null;
    const songs = useSongs();
    const song = useSong(typeof selected === 'number' ? selected : null);
    const canManage = useCatalogTree().data?.canManage ?? false;

    const [ unsaved, setUnsaved ] = useState(false);

    const open = (id: number | 'new' | null) => setParams(id === null ? {} : { song: String(id) });

    return (
        <>
            <PageHeader title="Catalog" tabs={catalogTabs('songs')} description={songs.data && `${plural(songs.data.songs.length, 'song')} · ${songs.data.songs.filter(x => x.official).length.toLocaleString()} official`}>
                {canManage && <Button icon={<Plus />} onClick={() => open('new')}>New song</Button>}
            </PageHeader>
            <PageBody>
                <Panel className="overflow-clip">
                    {songs.error && <div className="p-4"><ErrorNotice error={songs.error} /></div>}
                    {songs.isPending && <Loading />}
                    {songs.data && (songs.data.songs.length === 0
                        ? <EmptyState>No songs yet. Add one, then sell it on song discs with the Song discs builder on a soundmachine page.</EmptyState>
                        : (
                                <ul className="divide-y divide-line">
                                    {songs.data.songs.map(x => (
                                        <li key={x.id}>
                                            <button type="button" onClick={() => open(x.id)} className={cx('flex w-full items-center gap-3 px-4 py-2.5 text-left', rowFill(selected === x.id))}>
                                                <Disc3 className={cx('size-5 shrink-0', x.official ? 'text-accent' : 'text-muted')} />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm">{x.name}</span>
                                                    <span className="block truncate text-xs text-muted">{x.author || 'unknown'}{x.code ? ` · ${x.code}` : ''}</span>
                                                </span>
                                                {x.discs > 0 && <Badge>{plural(x.discs, 'disc')}</Badge>}
                                                {x.official && <Badge tone="accent">official</Badge>}
                                                <span className="font-mono text-xs text-muted">{clock(x.length)}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ))}
                </Panel>
                <Modal
                    open={selected !== null}
                    onClose={() => open(null)}
                    leave={unsaved ? LEAVE_UNSAVED : null}
                    title={selected === 'new'
                        ? 'New song'
                        : (
                                <span className="flex min-w-0 items-baseline gap-2">
                                    <span className="min-w-0 truncate">{song.data?.name ?? 'Song'}</span>
                                    {song.data && <span className="shrink-0 text-sm font-normal text-muted">#{song.data.id}</span>}
                                </span>
                            )}
                >
                    {selected === 'new' && <SongEditor key="new" song={null} canManage={canManage} onSaved={open} onClose={() => open(null)} onUnsaved={setUnsaved} />}
                    {typeof selected === 'number' && song.isPending && <Loading />}
                    {typeof selected === 'number' && song.error && <ModalBody><ErrorNotice error={song.error} /></ModalBody>}
                    {typeof selected === 'number' && song.data && <SongEditor key={JSON.stringify(song.data)} song={song.data} canManage={canManage} onSaved={open} onClose={() => open(null)} onUnsaved={setUnsaved} />}
                </Modal>
            </PageBody>
        </>
    );
};
