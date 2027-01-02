import { Armchair, File, House, MessageCircle, Shirt, Store } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';

import { type PackSectionInfo, usePackRows } from '#/api/packs';
import { useRoomSearch } from '#/api/queries';
import type { RoomSearchMode } from '#/api/types';
import { Pagination } from '#/components/Pagination';
import { SearchInput } from '#/components/SearchInput';
import { SectionNav } from '#/components/SectionNav';
import { Checkbox, EmptyState, ErrorNotice, ListPanel, Loading, Segmented, TextButton } from '#/components/ui';
import { useDebounced } from '#/lib/debounce';
import { plural } from '#/lib/plural';

import { type Chosen, matching, ticked, treeOf } from './makePack';

/** The most rows drawn at once: past it the rest are found by searching. */
const SHOWN = 200;

const ICONS: Record<string, ReactNode> = {
    furniture: <Armchair />,
    clothing: <Shirt />,
    'catalog-pages': <Store />,
    'chat-styles': <MessageCircle />,
    rooms: <House />,
};

/** What a row is called, and its key where that is another. */
const RowWords = ({ name, detail }: { name: string | null; detail: string }) => (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        {name && <span className="max-w-full truncate">{name}</span>}
        <span className="font-mono text-xs break-all text-muted">{detail}</span>
    </span>
);

/** The bar over a section's rows: how they are found, and what is done with all that are. */
const Bar = ({ children }: { children: ReactNode }) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2.5">{children}</div>
);

const ROWS_CLASS = 'flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-4 py-3 max-lg:max-h-[60dvh]';

/**
 * The hotel's rows of one section, ticked one by one, all those a search finds, or every one. A
 * catalog page is under its parent, and ticking it ticks the pages under it too.
 */
const RowsChoice = ({ section, value, onChange }: { section: PackSectionInfo; value: string[] | null; onChange: (value: string[] | null) => void }) => {
    const { data, error } = usePackRows(section.name);
    const [ text, setText ] = useState('');
    const words = useDebounced(text).trim();
    const tree = useMemo(() => treeOf(data ?? []), [ data ]);
    const found = useMemo(() => {
        const keys = new Set(matching(tree.map(x => x.row), words).map(x => x.key));

        return tree.filter(x => keys.has(x.row.key));
    }, [ tree, words ]);

    if (error)
        return <div className="p-4"><ErrorNotice error={error} /></div>;

    if (!data)
        return <Loading />;

    if (data.length === 0)
        return <EmptyState>The hotel has none of its own.</EmptyState>;

    const keys = value ?? data.map(x => x.key);
    const isTicked = new Set(keys);
    const tick = (rows: string[], on: boolean) => onChange(ticked(keys, rows, on));

    return (
        <>
            <Bar>
                <SearchInput value={text} onValueChange={setText} placeholder={`Search ${section.title.toLowerCase()}`} className="min-w-48 flex-1" />
                {words
                    ? <TextButton type="button" className="text-xs" disabled={found.length === 0} onClick={() => tick(found.map(x => x.row.key), true)}>Tick the {found.length.toLocaleString()} found</TextButton>
                    : <Checkbox label={`All ${data.length.toLocaleString()}`} checked={data.every(x => isTicked.has(x.key))} onChange={all => onChange(all ? null : [])} />}
            </Bar>
            <ul className={ROWS_CLASS} aria-label={section.title}>
                {found.slice(0, SHOWN).map(({ row, depth, under }) => (
                    <li key={row.key} style={{ paddingLeft: words ? 0 : `${depth * 1.25}rem` }}>
                        <Checkbox
                            label={<RowWords name={row.name} detail={row.key} />}
                            checked={isTicked.has(row.key)}
                            onChange={on => tick([ row.key, ...under ], on)}
                        />
                    </li>
                ))}
                {found.length === 0 && <li><EmptyState>None match.</EmptyState></li>}
                {found.length > SHOWN && <li className="pt-1 text-xs text-muted">The first {SHOWN} of {found.length.toLocaleString()}. Search to find the others.</li>}
            </ul>
        </>
    );
};

/** The hotel's rooms, found as the Rooms page finds them: there are too many to list. */
const RoomsChoice = ({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) => {
    const [ text, setText ] = useState('');
    const [ by, setBy ] = useState<RoomSearchMode>('name');
    const [ page, setPage ] = useState(1);
    const { data, error } = useRoomSearch(useDebounced(text).trim(), by, page, null);

    return (
        <>
            <Bar>
                <SearchInput
                    value={text}
                    onValueChange={(next) => {
                        setText(next);
                        setPage(1);
                    }}
                    placeholder="Search rooms"
                    className="min-w-48 flex-1"
                />
                <Segmented
                    label="Search by"
                    value={by}
                    onChange={(next) => {
                        setBy(next as RoomSearchMode);
                        setPage(1);
                    }}
                    options={[ { value: 'name', label: 'Name' }, { value: 'owner', label: 'Owner' }, { value: 'id', label: 'Id' } ]}
                />
                {data && <Pagination offset={(data.page - 1) * data.pageSize} limit={data.pageSize} total={data.total} onChange={offset => setPage(offset / data.pageSize + 1)} />}
            </Bar>
            {error && <div className="p-4"><ErrorNotice error={error} /></div>}
            {!data && !error && <Loading />}
            {data && (
                <ul className={ROWS_CLASS} aria-label="Rooms">
                    {data.rooms.map((room) => {
                        const key = String(room.id);

                        return (
                            <li key={key}>
                                <Checkbox label={<RowWords name={room.name} detail={`#${key} by ${room.ownerName}`} />} checked={value.includes(key)} onChange={on => onChange(ticked(value, [ key ], on))} />
                            </li>
                        );
                    })}
                    {data.rooms.length === 0 && <li><EmptyState>No room matches.</EmptyState></li>}
                </ul>
            )}
        </>
    );
};

/** What of the hotel goes into a new pack: its kinds of content beside the rows of the one open, each with how many are ticked. */
export const PackChooser = ({ sections, chosen, onChange }: { sections: PackSectionInfo[]; chosen: Chosen; onChange: (section: string, value: string[] | null) => void }) => {
    const [ open, setOpen ] = useState(() => sections.find(x => chosen[x.name])?.name ?? sections[0]?.name);
    const section = sections.find(x => x.name === open);

    if (!section)
        return null;

    const value = chosen[section.name];

    return (
        <ListPanel title="What it holds" description="What a row needs of the hotel's own comes with it: a clothing furni its clothing, a page its furni and pictures.">
            <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[13.5rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
                <div className="min-h-0 min-w-0 md:overflow-y-auto md:border-r md:border-line md:[&>nav]:border-r-0">
                    <SectionNav
                        sections={sections.map((x) => {
                            const taken = chosen[x.name];

                            return {
                                id: x.name,
                                title: x.title,
                                icon: ICONS[x.name] ?? <File />,
                                mark: taken === null ? 'all' : taken?.length ? <span className="tabular-nums" title={plural(taken.length, 'row')}>{taken.length.toLocaleString()}</span> : null,
                            };
                        })}
                        value={section.name}
                        onChange={setOpen}
                    />
                </div>
                <div className="flex min-h-0 min-w-0 flex-col">
                    {section.listed
                        ? <RowsChoice key={section.name} section={section} value={value === undefined ? [] : value} onChange={next => onChange(section.name, next)} />
                        : <RoomsChoice value={value ?? []} onChange={next => onChange(section.name, next)} />}
                </div>
            </div>
        </ListPanel>
    );
};
