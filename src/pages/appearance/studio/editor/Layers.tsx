import { ChevronDown, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { type DragEvent, type HTMLAttributes, useEffect, useMemo, useRef, useState } from 'react';

import { cx } from '#/lib/cx';

import { kindColour } from './kinds';
import { type Picked, samePick } from './picked';
import { type EditNode, type EditTree, keyOf, walk } from './tree';

/** What the drag of a row carries: its template and key. */
const ROW_MIME = 'application/x-turbo-window-row';

/** The window types that hold others, which a row dropped on its middle goes inside. */
const HOLDERS = /container|region|frame|border|itemlist|itemgrid|scrollable|header|tab_context|tab_content|selector|widget|bubble/;

export type DropWhere = 'before' | 'after' | 'last';

interface LayersProps {
    trees: readonly { tree: EditTree; label: string }[];
    selected: readonly Picked[];
    /** The element pointed at, here or on the canvas: its row lit, as the canvas outlines it. */
    hovered: Picked | null;
    onHover: (picked: Picked | null) => void;
    canEdit: boolean;
    onSelect: (picked: Picked, additive: boolean) => void;
    /** Every row a search found, picked at once (Enter in the search). */
    onSelectMany: (picked: Picked[]) => void;
    onHidden: (tree: EditTree, node: EditNode, hidden: boolean) => void;
    onMove: (tree: EditTree, node: EditNode, where: DropWhere, to: EditNode) => void;
}

const labelOf = (node: EditNode, key: string | undefined, owner: string) => {
    if (key === '') return 'the window';

    const name = node.name?.startsWith(`${owner}:`) ? node.name.slice(owner.length + 1) : node.name;

    return name ?? node.caption?.replace(/^\$\{(.+)\}$/, '$1') ?? key ?? node.tag;
};

/** A row's own id: its template and key (the node's handle for one no key reaches). */
const rowOf = (tree: EditTree, node: EditNode) => `${tree.template}|${keyOf(tree.roots, node) ?? node.uid}`;

/** The node and every node it is inside. */
const lineage = (node: EditNode) => {
    const nodes: EditNode[] = [];

    for (let at: EditNode | null = node; at; at = at.parent) nodes.push(at);

    return nodes;
};

/**
 * The window's elements as layers, as nitro-studio's template editor lists them: the window's tree,
 * the parts drawn inside it under it, each element by its kind's colour, its name and type, and its
 * eye (shown or hidden), found by a search (Enter picks every match). A row is picked with a click
 * (shift / ctrl adds it), and dragged onto another to go before it, after it (its top or bottom
 * edge) or inside it (its middle, a holder's). The groups around a picked one open by themselves;
 * a row pointed at is outlined on the canvas, and the element pointed at there lights its row.
 */
export const Layers = ({ trees, selected, hovered, onHover, canEdit, onSelect, onSelectMany, onHidden, onMove }: LayersProps) => {
    const [ closed, setClosed ] = useState<ReadonlySet<string>>(() => new Set());
    const [ over, setOver ] = useState<{ row: string; where: DropWhere } | null>(null);
    const [ dragging, setDragging ] = useState<string | null>(null);
    const [ search, setSearch ] = useState('');
    const query = search.trim().toLowerCase();

    // What a search finds (a name, a type, a caption), and every layer on the way to it.
    const found = useMemo(() => {
        if (!query) return null;

        const matches: { tree: EditTree; node: EditNode }[] = [];

        for (const { tree } of trees) {
            for (const node of walk(tree.roots)) {
                if ([ labelOf(node, keyOf(tree.roots, node), tree.owner), node.tag, node.caption ].some(text => text?.toLowerCase().includes(query))) matches.push({ tree, node });
            }
        }

        return { matches, shown: new Set(matches.flatMap(({ node }) => lineage(node))) };
    }, [ trees, query ]);

    // The rows a picked element is inside stay open.
    const holding = useMemo(() => {
        const rows = new Set<string>();

        for (const { tree } of trees) {
            for (const node of walk(tree.roots)) {
                const key = keyOf(tree.roots, node);

                if (key !== undefined && selected.some(each => (each.template === tree.template) && (each.key === key))) lineage(node).slice(1).forEach(parent => rows.add(rowOf(tree, parent)));
            }
        }

        return rows;
    }, [ trees, selected ]);

    const whereOf = (event: DragEvent<HTMLElement>, node: EditNode): DropWhere => {
        const box = event.currentTarget.getBoundingClientRect();
        const at = (event.clientY - box.top) / box.height;

        if (HOLDERS.test(node.tag) && (at > 0.3) && (at < 0.7)) return 'last';

        return at < 0.5 ? 'before' : 'after';
    };

    const toggle = (row: string) => setClosed((previous) => {
        const next = new Set(previous);

        if (next.has(row)) next.delete(row);
        else next.add(row);

        return next;
    });

    const rows = (tree: EditTree, nodes: readonly EditNode[], depth: number) => nodes.filter(node => !found || found.shown.has(node)).map((node) => {
        const key = keyOf(tree.roots, node);
        const row = rowOf(tree, node);
        const isSelected = key !== undefined && selected.some(each => (each.template === tree.template) && (each.key === key));
        const isHovered = key !== undefined && samePick(hovered, { template: tree.template, key });
        const open = !!found || holding.has(row) || !closed.has(row);
        const dropping = over?.row === row && dragging !== row ? over.where : null;
        const label = labelOf(node, key, tree.owner);
        const matched = !!found?.matches.some(match => match.node === node);

        return (
            <li key={node.uid} role="treeitem" aria-selected={isSelected} aria-expanded={node.children.length ? open : undefined}>
                <LayerRow
                    selected={isSelected}
                    className={cx(
                        'group relative flex h-7 cursor-default items-center gap-1 pr-1.5 text-[12px] transition-colors',
                        isSelected ? 'bg-accent-soft text-accent' : isHovered ? 'bg-subtle' : 'hover:bg-subtle',
                        node.hidden && !isSelected && 'text-muted',
                        matched && !isSelected && 'text-accent',
                        dragging === row && 'opacity-40',
                        dropping === 'last' && 'ring-2 ring-accent ring-inset',
                    )}
                    style={{ paddingLeft: 6 + (depth * 14) }}
                    data-row={key}
                    data-template={tree.template}
                    draggable={canEdit && (key !== undefined) && (key !== '')}
                    onDragStart={(event) => {
                        event.dataTransfer.setData(ROW_MIME, row);
                        event.dataTransfer.effectAllowed = 'move';
                        setDragging(row);
                    }}
                    onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                    }}
                    onDragOver={(event) => {
                        if (!event.dataTransfer.types.includes(ROW_MIME) || (key === undefined)) return;

                        event.preventDefault();
                        setOver({ row, where: (key === '') ? 'last' : whereOf(event, node) });
                    }}
                    onDragLeave={() => setOver(previous => (previous?.row === row ? null : previous))}
                    onDrop={(event) => {
                        const from = event.dataTransfer.getData(ROW_MIME);

                        setOver(null);
                        setDragging(null);

                        if (!from || (key === undefined)) return;

                        event.preventDefault();

                        const [ template, ...rest ] = from.split('|');
                        const fromKey = rest.join('|');
                        const moved = (template === tree.template) ? findKeyed(tree, fromKey) : undefined;

                        if (moved && (moved !== node)) onMove(tree, moved, (key === '') ? 'last' : whereOf(event, node), node);
                    }}
                    onClick={event => (key !== undefined) && onSelect({ template: tree.template, key }, event.shiftKey || event.ctrlKey || event.metaKey)}
                    onMouseEnter={() => (key !== undefined) && onHover({ template: tree.template, key })}
                    onMouseLeave={() => isHovered && onHover(null)}
                >
                    {dropping === 'before' && <span className="absolute inset-x-1 top-0 h-0.5 rounded bg-accent" />}
                    {dropping === 'after' && <span className="absolute inset-x-1 bottom-0 h-0.5 rounded bg-accent" />}
                    <button
                        type="button"
                        tabIndex={-1}
                        aria-label={open ? 'Fold' : 'Unfold'}
                        className={cx('grid size-4 shrink-0 place-items-center rounded text-muted hover:text-ink', !node.children.length && 'invisible')}
                        onClick={(event) => {
                            event.stopPropagation();
                            toggle(row);
                        }}
                    >
                        {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                    </button>
                    <span className="size-2 shrink-0 rounded-[3px]" style={{ background: kindColour(node.tag) }} />
                    <span className={cx('min-w-0 truncate', isSelected && 'font-medium')}>{label}</span>
                    {label !== node.tag && <span className="min-w-0 shrink truncate text-[10px] text-muted">{node.tag}</span>}
                    <span className="ml-auto flex shrink-0 items-center gap-0.5">
                        {node.insertedAt !== undefined && <span title="Added by this theme" className="rounded-full bg-good-soft px-1.5 text-[10px] font-semibold text-good">new</span>}
                        {key !== '' && (
                            <label
                                className={cx('grid size-5 place-items-center rounded text-muted hover:text-ink', !node.hidden && 'opacity-0 group-hover:opacity-100 focus-within:opacity-100')}
                                title={node.hidden ? 'Hidden: show it' : 'Shown: hide it'}
                                onClick={event => event.stopPropagation()}
                            >
                                <input type="checkbox" aria-label={`Show ${label}`} className="sr-only" checked={!node.hidden} disabled={!canEdit || (key === undefined)} onChange={event => onHidden(tree, node, !event.target.checked)} />
                                {node.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                            </label>
                        )}
                    </span>
                </LayerRow>
                {node.children.length > 0 && open && <ul role="group">{rows(tree, node.children, depth + 1)}</ul>}
            </li>
        );
    });

    return (
        <div className="flex flex-col" aria-label="Layers">
            <div className="sticky top-0 z-10 border-b border-line bg-surface p-2">
                <input
                    type="search"
                    value={search}
                    aria-label="Find a layer"
                    placeholder="Find a layer"
                    onChange={event => setSearch(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') setSearch('');

                        if (event.key === 'Enter' && found?.matches.length) {
                            onSelectMany(found.matches.flatMap(({ tree, node }) => {
                                const key = keyOf(tree.roots, node);

                                return key === undefined ? [] : [ { template: tree.template, key } ];
                            }));
                        }
                    }}
                    className="h-7 w-full rounded-md bg-subtle px-2 text-[12px] outline-none placeholder:text-muted focus:ring-2 focus:ring-accent/40 [&::-webkit-search-cancel-button]:hidden"
                />
                {found && <p className="px-0.5 pt-1 text-[10.5px] text-muted">{found.matches.length ? `${found.matches.length} found - Enter picks them all` : 'Nothing matches.'}</p>}
            </div>
            {trees.map(({ tree, label }) => (
                <section key={tree.template} aria-label={`Tree of ${label.toLowerCase()}`} className="py-1">
                    {trees.length > 1 && <h3 className="truncate px-3 pt-1 pb-0.5 text-[10.5px] font-semibold text-muted" title={tree.template}>{label}</h3>}
                    <ul role="tree" aria-label={label}>{rows(tree, tree.roots, 0)}</ul>
                </section>
            ))}
        </div>
    );
};

/** A layer's row, brought into sight when it is picked (on the canvas, or by a search). */
const LayerRow = ({ selected, ...row }: HTMLAttributes<HTMLDivElement> & { selected: boolean; draggable: boolean; 'data-row'?: string; 'data-template': string }) => {
    const element = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (selected) element.current?.scrollIntoView({ block: 'nearest' });
    }, [ selected ]);

    return <div ref={element} {...row} />;
};

const findKeyed = (tree: EditTree, key: string): EditNode | undefined => walk(tree.roots).find(node => keyOf(tree.roots, node) === key);
