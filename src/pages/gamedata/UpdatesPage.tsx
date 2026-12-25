import { CheckCircle2, ChevronDown, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { useBrokenAssets } from '#/api/brokenAssets';
import { useAssetJob, useClientTemplatesPreview, useRelist, useSyncPreview, useUnpublishedCount } from '#/api/bundles';
import { useChatStyleImportPreview } from '#/api/content';
import { followedRelease, type GamedataStatus, useCheckHabbo, useFigureImportPreview, useHabboClient, useHabboVariableUpdate, useImportPreview, useProductImportPreview, useTextImportPreview } from '#/api/gamedata';
import { useMe } from '#/api/queries';
import { toast, toastError } from '#/components/toast';
import { Button, EmptyState, Label, Loading, PageBody, PageHeader, Panel, TextButton } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';
import { usePathTab } from '#/lib/tabs';
import { fromNow } from '#/lib/time';
import { BrokenAssets } from '#/pages/assets/BrokenAssets';
import { BundleUpdate } from '#/pages/assets/BundleUpdate';
import { useFoundChecks } from '#/pages/assets/checkLists';
import { Checks } from '#/pages/assets/Checks';
import { JobPanel } from '#/pages/assets/JobPanel';
import { PublishTab } from '#/pages/assets/PublishTab';

import { ClientFiles } from './ClientFiles';
import { HabboFigures } from './FiguresTab';
import { Loaded, RunningJob } from './frame';
import { HabboFurniture } from './FurnitureTab';
import { HabboChatStyles, NoClientRelease } from './HabboChatStyles';
import { HabboTemplates } from './HabboTemplates';
import { HabboVariables } from './HabboVariables';
import { HistoryPanel } from './HistoryPanel';
import { HabboProducts } from './ProductsTab';
import { PublishSteps } from './PublishSteps';
import { SourcesTab } from './SourcesTab';
import { useGamedataAndAssets } from './state';
import { TemplateProblems } from './TemplateProblems';
import { HabboTexts } from './TextsTab';
import { type Category, CATEGORY_GROUPS, LIBRARY_CATEGORIES } from './updates';

/** The categories, worked out from the same previews the library and texts pages show; before the gamedata is read, none. */
const useCategories = (status: GamedataStatus | undefined, canManage: boolean): Category[] => {
    const furniture = useImportPreview(status?.latestRelease?.id ?? null);
    const figures = useFigureImportPreview(status?.latestFigures?.id ?? null);
    const products = useProductImportPreview(status?.latestProducts?.id ?? null);
    const texts = useTextImportPreview(status?.latestTexts?.id ?? null);
    const variables = useHabboVariableUpdate(status?.latestVariables?.id ?? null);
    const bundles = useSyncPreview(!!status);
    // Chat styles are content, taken from the release of Habbo's HTML client followed: only for those who may see the content.
    const canViewContent = useMe().data?.canViewContent ?? false;
    const client = useHabboClient();
    const followed = followedRelease(client.data);
    const chatStyles = useChatStyleImportPreview(followed?.version ?? null, canViewContent);
    // Window templates wait here once the hotel has some: a build no longer takes a release's by itself.
    const templates = useClientTemplatesPreview(followed?.version ?? null);

    if (!status)
        return [];

    const dataNote = (version: object | null | undefined, error: unknown) =>
        !version ? 'Habbo hasn\'t been checked yet.' : error ? 'What waits couldn\'t be worked out.' : undefined;

    const dataCount = (checked: boolean, data: { added: number; updated: number; kept: number } | undefined, extra = 0) =>
        checked && data ? data.added + data.updated + data.kept + extra : null;

    const bundleCategory = ({ kind, id, label, group }: typeof LIBRARY_CATEGORIES[number]): Category => {
        const entry = bundles.data?.kinds.find(x => x.kind === kind);

        return {
            id,
            label,
            group,
            count: entry?.listed ? entry.new + entry.updated : null,
            note: bundles.error ? 'Habbo couldn\'t be read.' : entry && !entry.listed ? 'Habbo\'s list couldn\'t be read.' : undefined,
            content: <BundleUpdate kind={kind} canManage={canManage} defaultOpen />,
        };
    };

    return [
        {
            id: 'furniture',
            label: 'Furniture data',
            group: 'Gamedata',
            count: dataCount(status.latestRelease !== null, furniture.data, furniture.data && furniture.data.filesToRead > 0 && furniture.data.added + furniture.data.updated + furniture.data.kept === 0 ? 1 : 0),
            note: dataNote(status.latestRelease, furniture.error),
            content: <HabboFurniture status={status} defaultOpen />,
        },
        {
            id: 'figures',
            label: 'Figure data',
            group: 'Gamedata',
            count: dataCount(status.latestFigures !== null, figures.data),
            note: dataNote(status.latestFigures, figures.error),
            content: <HabboFigures status={status} defaultOpen />,
        },
        {
            id: 'products',
            label: 'Product data',
            group: 'Gamedata',
            count: dataCount(status.latestProducts !== null, products.data),
            note: dataNote(status.latestProducts, products.error),
            content: <HabboProducts status={status} defaultOpen />,
        },
        {
            id: 'texts',
            label: 'Texts',
            group: 'Gamedata',
            count: dataCount(status.latestTexts !== null, texts.data),
            note: dataNote(status.latestTexts, texts.error),
            content: <HabboTexts status={status} defaultOpen />,
        },
        {
            id: 'variables',
            label: 'Variables',
            group: 'Gamedata',
            count: status.latestVariables && variables.data ? variables.data.items.length : null,
            note: dataNote(status.latestVariables, variables.error),
            content: <HabboVariables status={status} defaultOpen />,
        },
        ...LIBRARY_CATEGORIES.map(bundleCategory),
        ...(followed
            ? [ {
                id: 'window-templates',
                label: 'Window templates',
                group: 'Misc',
                count: templates.data ? templates.data.items.length : null,
                note: templates.error ? 'Habbo\'s window templates couldn\'t be read.' : undefined,
                content: <HabboTemplates release={followed} preview={templates.data} error={templates.error} canManage={canManage} defaultOpen />,
            } satisfies Category ]
            : []),
        ...(canViewContent
            ? [ {
                id: 'chat-styles',
                label: 'Chat styles',
                group: 'Misc',
                count: chatStyles.data ? chatStyles.data.added + chatStyles.data.updated + chatStyles.data.kept : null,
                note: client.error
                    ? 'Habbo\'s HTML client couldn\'t be read.'
                    : client.data && !followed
                        ? 'No release of Habbo\'s HTML client is downloaded yet.'
                        : chatStyles.error ? 'Habbo\'s chat styles couldn\'t be read.' : undefined,
                content: followed
                    ? <HabboChatStyles release={followed} preview={chatStyles.data} error={chatStyles.error} defaultOpen />
                    : client.data && <NoClientRelease />,
            } satisfies Category ]
            : []),
    ];
};

const NavButton = ({ category, active, onClick }: { category: Category; active: boolean; onClick: () => void }) => (
    <button
        type="button"
        onClick={onClick}
        aria-current={active}
        title={category.note}
        className={cx(
            'flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm transition-colors sm:min-h-8',
            active ? 'bg-accent-soft font-medium text-accent' : 'hover:bg-subtle',
        )}
    >
        <span className="truncate">{category.label}</span>
        <span className={cx('shrink-0 text-xs tabular-nums', category.count ? 'rounded-full bg-warn-soft px-1.5 font-semibold text-warn' : 'text-muted')}>
            {category.count === null ? '–' : category.count === 0 ? <CheckCircle2 className="size-3.5 text-good" /> : category.count.toLocaleString()}
        </span>
    </button>
);

/**
 * What Habbo has that the hotel hasn't taken in, as nitro-studio's updater lays it out: every kind
 * of data and bundle with what waits, those up to date folded away, and the one picked (or the one a
 * library page's link asked for), to review and take in. With nothing waiting, only that is said.
 */
const WaitingTab = ({ categories }: { categories: Category[] }) => {
    const [ params ] = useSearchParams();
    const waiting = categories.filter(x => x.count);
    const total = waiting.reduce((sum, x) => sum + x.count!, 0);
    const [ picked, setPicked ] = useState<string | null>(() => params.get('pick'));
    const [ showAll, setShowAll ] = useState(false);
    const selected = categories.find(x => x.id === picked) ?? waiting[0] ?? categories[0]!;
    const listed = categories.filter(x => showAll || x.count !== 0 || x.id === selected.id);
    const folded = categories.length - listed.length;

    // Nothing waits and nothing was asked for: say so, once every count is in (a count with a note never comes).
    if (waiting.length === 0 && picked === null && categories.every(x => x.count === 0 || !x.note)) {
        return categories.every(x => x.count === 0)
            ? (
                    <div className="flex flex-col items-center gap-2">
                        <div className="w-full"><EmptyState framed icon={<CheckCircle2 className="text-good" />}>No updates. The hotel has everything Habbo serves.</EmptyState></div>
                        {/* Each category has more than its updates (resetting the chat styles, taking in a bundle file): a way in with nothing waiting. */}
                        <TextButton
                            onClick={() => {
                                setShowAll(true);
                                setPicked(categories[0]!.id);
                            }}
                        >
                            Show every category
                        </TextButton>
                    </div>
                )
            : <Loading />;
    }

    return (
        <>
            <Panel
                title="Pending updates"
                description={total > 0 ? `${plural(total, 'update')} to take in. Each is taken in on its own, and can be rolled back from the history.` : 'Nothing waits to be taken in.'}
            >
                <div className="grid items-start lg:grid-cols-[14rem_minmax(0,1fr)]">
                    <nav aria-label="What to update" className="flex flex-col gap-3 border-b border-line p-2 lg:border-r lg:border-b-0">
                        {CATEGORY_GROUPS.map(group => listed.some(x => x.group === group) && (
                            <div key={group} className="flex flex-col gap-0.5">
                                <Label className="px-3 pt-1 pb-1">{group}</Label>
                                {listed.filter(x => x.group === group).map(category => (
                                    <NavButton key={category.id} category={category} active={category.id === selected.id} onClick={() => setPicked(category.id)} />
                                ))}
                            </div>
                        ))}
                        {(folded > 0 || showAll) && (
                            <button type="button" onClick={() => setShowAll(!showAll)} className="flex min-h-9 items-center gap-1.5 border-t border-line px-3 pt-2 text-xs text-muted hover:text-ink">
                                <ChevronDown className={cx('size-3.5 transition-transform', showAll && 'rotate-180')} />
                                {showAll ? 'Hide the ones up to date' : `${folded} up to date`}
                            </button>
                        )}
                    </nav>
                    {/* The picked one's own card, flush in the pane rather than a box in a box. */}
                    <div key={selected.id} className="min-w-0 [&>section]:rounded-none [&>section]:border-0">
                        {selected.note && selected.count === null && <p className="px-4 pt-3 text-sm text-muted">{selected.note}</p>}
                        {selected.content}
                    </div>
                </div>
            </Panel>
        </>
    );
};

/**
 * Asks Habbo now, saying what it found: its gamedata, its HTML client (a new release downloads in
 * the background) and, read again past the kept copy, the lists of its libraries.
 */
const CheckButton = () => {
    const check = useCheckHabbo();
    const relist = useRelist();

    return (
        <Button
            variant="secondary"
            icon={<RefreshCw className={cx(check.isPending && 'animate-spin')} />}
            disabled={check.isPending}
            onClick={() => check.mutate(undefined, {
                onError: toastError,
                onSettled: () => relist.mutate(undefined, { onError: toastError }),
                onSuccess: data => toast([
                    data.isNew ? `New release: ${data.release.revision}.` : null,
                    data.productsAreNew ? 'New product data.' : null,
                    data.textsAreNew ? 'New texts.' : null,
                    data.figuresAreNew ? 'New figure data.' : null,
                    data.variablesAreNew ? 'New variables.' : null,
                ].filter(Boolean).join(' ') || 'Nothing new: Habbo serves what was already found.'),
            })}
        >
            {check.isPending ? 'Checking' : 'Check Habbo'}
        </Button>
    );
};

/** The tabs in the order the work goes: what Habbo has, publishing it (with where Habbo's comes from), the gamedata files, the checks of what is published with what players can't load, and the history. */
const TABS = [ 'waiting', 'publish', 'gamedata', 'checks', 'history' ] as const;

/**
 * Sync & publish: everything between Habbo and players, in its two steps (`PublishSteps`, over
 * every tab). What Habbo has that the hotel hasn't taken in, each to review and take in (the data
 * rolled back from the history if need be); the targets the bundles and pictures are published to,
 * which players' clients load them from; the gamedata files the client loads (built from the
 * database); the checks of the bundles against what the hotel has; everything players can't load;
 * where Habbo's comes from; and the history of the gamedata Habbo serves (the variables' own edits
 * are kept on their own tab).
 */
export const UpdatesPage = () => {
    const state = useGamedataAndAssets();
    const [ tab, toTab ] = usePathTab(TABS);
    const categories = useCategories(state.status, state.canManage);
    const { data: job } = useAssetJob();
    const { data: unpublished = 0 } = useUnpublishedCount();
    const { items: found } = useFoundChecks();
    const { data: broken } = useBrokenAssets();

    if (toTab)
        return toTab;

    const total = categories.reduce((sum, x) => sum + (x.count ?? 0), 0);
    // Nothing waits once every count is in; until then, or with one that couldn't be read, not known.
    const waiting = total > 0 ? total : categories.length > 0 && categories.every(x => x.count !== null) ? 0 : null;
    const brokenCount = broken?.sources.reduce((sum, source) => sum + source.count, 0) ?? 0;
    const running = job?.status === 'running';
    const release = state.status?.latestRelease;

    return (
        <>
            <PageHeader
                title="Sync & publish"
                description={release && `Habbo ${release.revision.replace(/^PRODUCTION-/, '')}, checked ${fromNow(release.checkedAt)}`}
                tabs={{
                    items: [
                        { value: 'waiting', label: 'From Habbo', to: '/gamedata/updates/waiting', ...(total > 0 ? { count: total } : {}) },
                        { value: 'publish', label: 'Publish', to: '/gamedata/updates/publish', ...(unpublished > 0 ? { count: unpublished } : {}) },
                        { value: 'gamedata', label: 'Gamedata', to: '/gamedata/updates/gamedata' },
                        { value: 'checks', label: 'Checks', to: '/gamedata/updates/checks', ...(found.length + brokenCount > 0 ? { count: found.length + brokenCount } : {}) },
                        { value: 'history', label: 'History', to: '/gamedata/updates/history' },
                    ],
                    value: tab,
                }}
            >
                {state.canManage && <CheckButton />}
            </PageHeader>
            <PageBody>
                <Loaded state={state}>
                    {(status, assets) => (
                        <>
                            <PublishSteps waiting={waiting} tab={tab} canManage={assets.canManage} />
                            {/* On Publish, the last publish however it ended, so one that failed says why; elsewhere only one running. */}
                            {tab === 'publish' && job && (running || job.kind === 'publish') ? <JobPanel job={job} canManage={assets.canManage} compact={running} /> : <RunningJob canManage={assets.canManage} />}
                            {tab === 'waiting' && <WaitingTab categories={categories} />}
                            {tab === 'publish' && (
                                <>
                                    <PublishTab canManage={assets.canManage} busy={running} />
                                    <SourcesTab status={status} assets={assets} canManage={state.canManage} categories={categories} />
                                </>
                            )}
                            {tab === 'gamedata' && <ClientFiles status={status} />}
                            {tab === 'checks' && (
                                <>
                                    <Checks />
                                    <TemplateProblems />
                                    <BrokenAssets canManage={assets.canManage} busy={running} />
                                </>
                            )}
                            {tab === 'history' && <HistoryPanel scope="habbo" canManage={status.canManage} />}
                        </>
                    )}
                </Loaded>
            </PageBody>
        </>
    );
};
