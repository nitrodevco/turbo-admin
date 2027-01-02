import { useQuery } from '@tanstack/react-query';
import { ImageOff, Images, RefreshCw, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { type CatalogTree } from '#/api/catalog';
import { catalogIconPath, type CatalogImage, type CatalogImageShow, useCatalogIcons, useCatalogImages, useDeleteCatalogIcon, useDeleteCatalogImage } from '#/api/catalogImages';
import { type MediaImage } from '#/api/media';
import { ask } from '#/components/confirm';
import { Pagination } from '#/components/Pagination';
import { SearchInput } from '#/components/SearchInput';
import { toast, toastError } from '#/components/toast';
import { ButtonLink, EmptyState, ErrorNotice, IconButton, Loading, Segmented, TextButton } from '#/components/ui';
import { cx } from '#/lib/cx';
import { useDebounced } from '#/lib/debounce';
import { CATALOGUE, importTo } from '#/lib/importTo';
import { apiImageQuery } from '#/preview/images';

import { CatalogImageThumb, CHECKS } from './CatalogImageThumb';

const PAGE_SIZE = 60;

/** What the tab lists: the pictures pages show, or the icons beside their names. */
type Section = 'pictures' | 'icons';

const SECTIONS: { value: Section; label: string }[] = [
    { value: 'pictures', label: 'Pictures' },
    { value: 'icons', label: 'Icons' },
];

const SHOWS: { value: CatalogImageShow; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'unused', label: 'Not used' },
];

/** The number an icon's file is named with (`icon_12.png`), or none. */
const numberOfFile = (file: string) => /icon_(\d+)\.png$/i.exec(file)?.[1] ?? '';

const sizeOf = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(bytes < 10_240 ? 1 : 0)} KB`);

interface PageLink {
    id: number;
    title: string;
}

/** The pages that show a picture or an icon, each a link to open it; one none shows says so. */
const ShownOn = ({ pages, elsewhere = [], onOpenPage }: { pages: PageLink[]; elsewhere?: string[]; onOpenPage: (id: number) => void }) => {
    if (pages.length === 0)
        return elsewhere.length > 0
            ? <span className="line-clamp-2" title={elsewhere.join(', ')}>{`Used for ${elsewhere.slice(0, 2).join(', ')}${elsewhere.length > 2 ? ` and ${elsewhere.length - 2} more` : ''}`}</span>
            : <span className="text-muted">On no page</span>;

    return (
        <span className="line-clamp-2">
            On
            {' '}
            {pages.slice(0, 2).map((page, i) => (
                <span key={page.id}>
                    {i > 0 && ', '}
                    <TextButton inline onClick={() => onOpenPage(page.id)}>{page.title}</TextButton>
                </span>
            ))}
            {pages.length > 2 && <span title={pages.slice(2).map(x => x.title).join(', ')}>{` and ${pages.length - 2} more`}</span>}
        </span>
    );
};

/** What a card does for staff who may: put another file in its place, on the Import page, or delete it. */
const CardActions = ({ name, file, onDelete }: { name: string; file: string; onDelete: () => void }) => (
    <div className="mt-auto flex items-center gap-1 pt-1">
        <ButtonLink to={importTo(CATALOGUE + file)} variant="ghost" icon={<RefreshCw />} small className="flex-1 justify-start">
            Replace
        </ButtonLink>
        <IconButton label={`Delete ${name}`} icon={<Trash2 />} tone="bad" small onClick={onDelete} />
    </div>
);

const ImageCard = ({ image, canManage, onOpenPage, onDelete }: { image: CatalogImage; canManage: boolean; onOpenPage: (id: number) => void; onDelete: () => void }) => (
    <li className="group/picture card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-pop">
        <CatalogImageThumb image={image} className="h-32 w-full rounded-none border-0 border-b p-2" />
        <div className="flex min-w-0 flex-1 flex-col gap-1 p-2.5 text-xs">
            <span title={image.file} className="line-clamp-2 font-mono text-ui break-all text-ink">{image.name}</span>
            <span className="text-muted">{`${image.file.endsWith('.png') ? 'PNG' : 'GIF'} · ${sizeOf(image.size)}`}</span>
            <ShownOn pages={image.pages} elsewhere={image.elsewhere} onOpenPage={onOpenPage} />
            {canManage && <CardActions name={image.name} file={image.file} onDelete={onDelete} />}
        </div>
    </li>
);

/** A page's icon as this server has it, by the number a page stores for it. */
const IconCard = ({ icon, pages, canManage, onOpenPage, onDelete }: { icon: MediaImage; pages: PageLink[]; canManage: boolean; onOpenPage: (id: number) => void; onDelete: () => void }) => {
    const picture = useQuery(apiImageQuery(icon.values.catalogIcon ? catalogIconPath(icon.values.catalogIcon, icon) : null));
    const name = `Icon ${icon.values.catalogIcon ?? icon.name}`;

    return (
        <li className="group/picture card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-pop">
            <span className={cx('grid h-16 w-full place-items-center overflow-hidden border-b border-line p-2', CHECKS)}>
                {picture.data
                    ? <img src={picture.data.src} alt="" className="picture-zoom max-h-full max-w-full object-contain [image-rendering:pixelated]" />
                    : picture.isError && <ImageOff className="size-4 text-muted" aria-label="Can't be drawn" />}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1 p-2.5 text-xs">
                <span title={icon.name} className="font-mono text-ui text-ink">{name}</span>
                <span className="text-muted">{sizeOf(icon.bytes)}</span>
                <ShownOn pages={pages} onOpenPage={onOpenPage} />
                {canManage && <CardActions name={name} file={icon.name} onDelete={onDelete} />}
            </div>
        </li>
    );
};

/** What a section's list is asked for, and what it tells the tab. */
interface ListProps {
    tree: CatalogTree;
    q: string;
    show: CatalogImageShow;
    page: number;
    onPage: (page: number) => void;
    onOpenPage: (id: number) => void;
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3';

const Pages = ({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) => (total > PAGE_SIZE
    ? <Pagination offset={page * PAGE_SIZE} limit={PAGE_SIZE} total={total} onChange={offset => onPage(Math.floor(offset / PAGE_SIZE))} />
    : null);

/** The pictures - the headers and teasers pages show - as the files in the server's catalog pictures folder. */
const PictureList = ({ tree, q, show, page, onPage, onOpenPage }: ListProps) => {
    const result = useCatalogImages({ q, show, page, size: PAGE_SIZE });
    const remove = useDeleteCatalogImage();
    const data = result.data;
    const items = data?.items ?? [];

    const doDelete = (image: CatalogImage) => {
        const shown = [ ...image.pages.map(x => x.title), ...image.elsewhere ];

        ask({
            title: `Delete ${image.name}?`,
            body: shown.length > 0
                ? `${shown.length === 1 ? `${shown[0]} shows` : `${shown.slice(0, 3).join(', ')}${shown.length > 3 ? ` and ${shown.length - 3} more` : ''} show`} it, and will show nothing there. A picture from Habbo is taken again by the next sync while something names it.`
                : 'Its file goes from this server. Published copies stay until the assets are published again.',
            confirm: 'Delete',
            danger: true,
        }, () => remove.mutate(image.name, {
            onSuccess: () => toast(`Deleted ${image.name}.`),
            onError: toastError,
        }));
    };

    return (
        <>
            {result.error && <ErrorNotice error={result.error} />}
            {result.isPending && <Loading />}
            {data && items.length === 0 && (
                <EmptyState framed icon={<Images />}>
                    {q ? `No picture's name holds “${q}”.` : show === 'unused' ? 'Every picture is used.' : 'The catalog pictures folder is empty. Import one, or a sync takes those the pages name from Habbo.'}
                </EmptyState>
            )}
            {items.length > 0 && (
                <ul className={cx(GRID, result.isPlaceholderData && 'opacity-60')}>
                    {items.map(image => (
                        <ImageCard
                            key={image.file}
                            image={image}
                            canManage={tree.canManage}
                            onOpenPage={onOpenPage}
                            onDelete={() => doDelete(image)}
                        />
                    ))}
                </ul>
            )}
            {data && <Pages page={page} total={data.total} onPage={onPage} />}
        </>
    );
};

/** The icons beside the pages' names, as the files in the server's catalog icons folder, each by its number. */
const IconList = ({ tree, q, show, page, onPage, onOpenPage }: ListProps) => {
    // A number alone is looked for as an icon's own.
    const result = useCatalogIcons({ q: /^\d+$/.test(q) ? `icon_${q}` : q, show, page, size: PAGE_SIZE });
    const remove = useDeleteCatalogIcon();
    const data = result.data;
    const items = data?.items ?? [];

    const pagesOf = useMemo(() => {
        const byIcon = new Map<number, PageLink[]>();

        for (const node of tree.pages) {
            if (node.icon <= 0)
                continue;

            byIcon.set(node.icon, [ ...byIcon.get(node.icon) ?? [], { id: node.id, title: node.localization } ]);
        }

        return (icon: MediaImage) => byIcon.get(icon.values.catalogIcon ?? 0) ?? [];
    }, [ tree.pages ]);

    const numberOf = (icon: MediaImage) => String(icon.values.catalogIcon ?? numberOfFile(icon.name));

    const doDelete = (icon: MediaImage) => {
        ask({
            title: `Delete icon ${numberOf(icon)}?`,
            body: 'Its file goes from this server. Published copies stay until the assets are published again. An icon a page shows is kept: change the page first.',
            confirm: 'Delete',
            danger: true,
        }, () => remove.mutate(numberOf(icon), {
            onSuccess: () => toast(`Deleted icon ${numberOf(icon)}.`),
            onError: toastError,
        }));
    };

    return (
        <>
            {result.error && <ErrorNotice error={result.error} />}
            {result.isPending && <Loading />}
            {data && items.length === 0 && (
                <EmptyState framed icon={<Images />}>
                    {q ? `No icon's name holds “${q}”.` : show === 'unused' ? 'Every icon is on a page.' : 'The catalog icons folder is empty. Import one, or a sync takes Habbo\'s.'}
                </EmptyState>
            )}
            {items.length > 0 && (
                <ul className={cx('grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3', result.isPlaceholderData && 'opacity-60')}>
                    {items.map(icon => (
                        <IconCard
                            key={icon.id}
                            icon={icon}
                            pages={pagesOf(icon)}
                            canManage={tree.canManage}
                            onOpenPage={onOpenPage}
                            onDelete={() => doDelete(icon)}
                        />
                    ))}
                </ul>
            )}
            {data && <Pages page={page} total={data.total} onPage={onPage} />}
        </>
    );
};

/**
 * The catalog's images as the files this server keeps: the pictures its pages show (headers and
 * teasers) and the icons beside their names, each with the pages that show it. A new one, and one
 * to replace another, is brought in on the Import page and reaches players once the assets are
 * published.
 */
export const CatalogImages = ({ tree, onOpenPage }: { tree: CatalogTree; onOpenPage: (id: number) => void }) => {
    const [ section, setSection ] = useState<Section>('pictures');
    const [ text, setText ] = useState('');
    const [ show, setShow ] = useState<CatalogImageShow>('all');
    const [ page, setPage ] = useState(0);
    const q = useDebounced(text.trim());
    const List = section === 'icons' ? IconList : PictureList;
    const what = section === 'icons' ? 'an icon' : 'a picture';

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <div className="w-full sm:w-auto sm:min-w-56">
                    <Segmented
                        label="Which images"
                        value={section}
                        onChange={(value) => {
                            setSection(value as Section);
                            setPage(0);
                        }}
                        options={SECTIONS}
                    />
                </div>
                <SearchInput
                    value={text}
                    onValueChange={(value) => {
                        // A new search starts from its first page.
                        setText(value);
                        setPage(0);
                    }}
                    placeholder={`Find ${what}`}
                    aria-label={`Find ${what}`}
                    className="w-full sm:w-64"
                />
                <div className="w-full sm:w-auto sm:min-w-56">
                    <Segmented
                        label={section === 'icons' ? 'Which icons' : 'Which pictures'}
                        value={show}
                        onChange={(value) => {
                            setShow(value as CatalogImageShow);
                            setPage(0);
                        }}
                        options={SHOWS}
                    />
                </div>
            </div>

            <List key={section} tree={tree} q={q} show={show} page={page} onPage={setPage} onOpenPage={onOpenPage} />
        </div>
    );
};
