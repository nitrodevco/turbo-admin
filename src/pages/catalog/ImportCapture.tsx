import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, FileUp, Hammer, ImageOff, Layers, Sparkles, TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import { catalogCalls, type CatalogTree, type ImportCurrency, type ImportFeatured, type ImportPageChange, type ImportPlan, type ImportPlans, useCatalogEdit } from '#/api/catalog';
import { useFetchCatalogPictures } from '#/api/catalogImages';
import { ask } from '#/components/confirm';
import { celebrate, toast, toastError } from '#/components/toast';
import { Button, EmptyState, ErrorNotice, IconTile, Label, Stat, Switch } from '#/components/ui';
import { cx } from '#/lib/cx';
import { plural } from '#/lib/plural';
import { formatDateTime } from '#/lib/time';

const ACTIONS: Record<ImportPageChange['action'], { label: string; tone: string }> = {
    add: { label: 'add', tone: 'bg-accent-soft text-accent' },
    update: { label: 'update', tone: 'bg-warn-soft text-warn' },
    unchanged: { label: 'same', tone: 'bg-subtle text-muted' },
    out: { label: 'take out', tone: 'bg-warn-soft text-warn' },
    remove: { label: 'remove', tone: 'bg-bad-soft text-bad' },
    safe: { label: 'safe', tone: 'bg-accent-soft text-accent' },
};

const CATALOGS: Record<ImportPlan['catalog'], string> = {
    NORMAL: 'Normal catalogue',
    BUILDERS_CLUB: 'Builders Club',
};

const FILE_INPUT = 'text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-subtle file:px-3 file:py-1.5 file:text-xs';

const plansOf = (data: ImportPlans) => [ data.normal, data.buildersClub ].filter((x): x is ImportPlan => x !== null);

/** A page of the plan, indented by how deep it sits under the tree the catalogue is taken into. */
const PageRow = ({ page, top }: { page: ImportPageChange; top: number }) => {
    const action = ACTIONS[page.action];
    const depth = Math.max(0, page.path.split('/').length - top);

    return (
        <li className="flex min-h-8 items-center gap-2 rounded-lg pr-2 text-ui hover:bg-subtle" style={{ paddingLeft: `${8 + depth * 18}px` }}>
            <span className={cx('w-16 shrink-0 rounded px-1.5 py-0.5 text-center text-xs font-medium', action.tone)}>{action.label}</span>
            <span className="min-w-0 flex-1 truncate">{page.title}<span className="ml-2 font-mono text-2xs text-muted">{page.name}</span></span>
            {page.fields.length > 0 && <span className="font-mono text-2xs text-muted">{page.fields.join(', ')}</span>}
            {(page.offersAdded > 0 || page.offersChanged > 0 || page.offersMoved > 0 || page.offersRemoved > 0) && (
                <span className="flex gap-1.5 text-2xs text-muted tabular-nums">
                    {page.offersAdded > 0 && <span title="Offers added">+{page.offersAdded}</span>}
                    {page.offersChanged > 0 && <span title="Offers changed">~{page.offersChanged}</span>}
                    {page.offersMoved > 0 && <span title="Offers moved here from another page">→{page.offersMoved}</span>}
                    {page.offersRemoved > 0 && <span className="text-bad" title="Offers removed">−{page.offersRemoved}</span>}
                </span>
            )}
        </li>
    );
};

/**
 * The pictures a plan's pages show that this hotel has no file of: the client shows nothing there
 * until they are taken in from Habbo, which runs as an asset job, and the assets are published.
 */
const MissingPictures = ({ names, canManage }: { names: string[]; canManage: boolean }) => {
    const fetch = useFetchCatalogPictures();

    const doFetch = () => fetch.mutate(names, {
        onSuccess: () => toast(`Taking ${plural(names.length, 'picture')} in from Habbo: follow it on the Assets page, then publish the assets for players to see them.`),
        onError: toastError,
    });

    return (
        <details className="rounded-xl border border-warn-line bg-warn-soft/50">
            <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-3 py-2 text-xs">
                <ImageOff className="size-3.5 text-warn" />
                <span className="min-w-0 flex-1">{plural(names.length, 'header or teaser', 'headers and teasers')} this hotel has no picture of: the pages show nothing there until they are taken in.</span>
                {canManage && (
                    <Button
                        variant="secondary"
                        icon={<Download />}
                        disabled={fetch.isPending}
                        onClick={(event) => {
                            event.preventDefault();
                            doFetch();
                        }}
                    >
                        Fetch from Habbo
                    </Button>
                )}
            </summary>
            <p className="px-3 pb-2 font-mono text-2xs break-words text-muted">{names.join(' · ')}</p>
        </details>
    );
};

/** One catalogue's plan: what is added, changed and removed, the pages, and what is left out and why. */
const PlanView = ({ plan, canManage }: { plan: ImportPlan; canManage: boolean }) => {
    const builders = plan.catalog === 'BUILDERS_CLUB';
    const added = plan.pages.filter(x => x.action === 'add').length;
    const updated = plan.pages.filter(x => x.action === 'update').length;
    const removed = plan.pagesTakenOut.filter(x => x.action === 'remove').length;
    const safe = plan.pages.filter(x => x.action === 'safe').length;

    return (
        <section className="flex min-w-0 flex-col gap-3">
            <h3 className="text-sm font-semibold">{CATALOGS[plan.catalog]}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 2xl:grid-cols-8">
                {[
                    { label: 'Pages added', value: added },
                    { label: 'Pages changed', value: updated },
                    { label: 'Pages removed', value: removed },
                    { label: 'Offers added', value: plan.offersAdded },
                    { label: 'Offers changed', value: plan.offersChanged },
                    { label: 'Offers moved', value: plan.offersMoved },
                    { label: 'Offers removed', value: plan.offersRemoved },
                    { label: 'Left out', value: plan.skipped.length },
                ].map(x => <Stat key={x.label} label={x.label} value={x.value.toLocaleString()} compact />)}
            </div>
            <p className="text-xs text-muted">
                {builders ? <>Under the tab <span className="font-semibold text-ink">{plan.category}</span>. </> : 'Into the catalogue\'s own tabs. '}
                {plan.offersUnchanged.toLocaleString()} offers already in line{plan.offersKept > 0 && `, ${plan.offersKept.toLocaleString()} kept that the capture does not have (limited series, club gifts, memberships, and pages it never opened)`}.
                {safe > 0 && ` ${plural(safe, 'page')} safe from imports left as ${safe === 1 ? 'it is' : 'they are'}.`}
                {!plan.changes && ' Nothing to do: the catalogue is in line with the capture.'}
            </p>
            {plan.warnings.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                    {plan.warnings.map(x => (
                        <li key={x} className="flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-xs break-words">
                            <TriangleAlert className="mt-px size-3.5 shrink-0 text-warn" />
                            <span className="min-w-0">{x}</span>
                        </li>
                    ))}
                </ul>
            )}
            {plan.missingPictures.length > 0 && <MissingPictures names={plan.missingPictures} canManage={canManage} />}
            <div className="card">
                <div className="border-b border-line px-3 py-2 text-xs text-muted">Pages</div>
                <ul className="max-h-[32rem] overflow-y-auto p-1.5">
                    {plan.pages.map(x => <PageRow key={`${x.path}-${x.pageId}`} page={x} top={builders ? 3 : 2} />)}
                    {plan.pagesTakenOut.map(x => <PageRow key={`out-${x.pageId}`} page={x} top={2} />)}
                </ul>
            </div>
            {(plan.skipped.length > 0 || plan.missingClasses.length > 0) && (
                <details className="card">
                    <summary className="cursor-pointer px-3 py-2 text-xs text-muted">
                        Left out: {plan.skipped.length.toLocaleString()}{plan.missingClasses.length > 0 && `, ${plan.missingClasses.length.toLocaleString()} furni with no furniture here`}
                    </summary>
                    {plan.missingClasses.length > 0 && <p className="px-3 pb-2 font-mono text-2xs break-words text-muted">{plan.missingClasses.join(' · ')}</p>}
                    <ul className="max-h-80 overflow-y-auto px-3 pb-2 text-xs">
                        {plan.skipped.map(x => (
                            <li key={`${x.what}-${x.reason}`} className="flex gap-2 py-0.5">
                                <span className="min-w-0 flex-1 truncate font-mono text-2xs">{x.what}</span>
                                <span className="text-muted">{x.reason}{x.offers > 1 && ` (${x.offers} offers)`}</span>
                            </li>
                        ))}
                    </ul>
                </details>
            )}
        </section>
    );
};

/** The currencies an import adds for its prices: each with the name it gets, the number the client knows it by and how many offers are priced in it. */
const CurrenciesView = ({ currencies }: { currencies: ImportCurrency[] }) => (
    <section className="flex min-w-0 flex-col gap-3">
        <h3 className="text-sm font-semibold">Currencies</h3>
        <p className="text-xs text-muted">{plural(currencies.length, 'currency', 'currencies')} this hotel lacks, added under the name the client shows. Rename {currencies.length === 1 ? 'it' : 'them'} on the Content page.</p>
        <ul className="card flex flex-col p-1.5">
            {currencies.map(x => (
                <li key={x.activityPointType} className="flex min-h-8 items-center gap-2 rounded-lg px-2 py-1 text-ui hover:bg-subtle">
                    <span className={cx('w-16 shrink-0 rounded px-1.5 py-0.5 text-center text-xs font-medium', ACTIONS.add.tone)}>{ACTIONS.add.label}</span>
                    <span className="min-w-0 flex-1 truncate">{x.name}<span className="ml-2 font-mono text-2xs text-muted">activity points {x.activityPointType}</span></span>
                    <span className="text-2xs text-muted">{plural(x.offers, 'offer')}</span>
                </li>
            ))}
        </ul>
    </section>
);

/** Habbo's featured items as they replace this hotel's: each with what it opens and when it ends, and what was left out and why. */
const FeaturedView = ({ featured }: { featured: ImportFeatured }) => (
    <section className="flex min-w-0 flex-col gap-3">
        <h3 className="text-sm font-semibold">Front page</h3>
        <p className="text-xs text-muted">
            {featured.items.length === 0
                ? 'None of Habbo\'s featured items can be taken in, so this hotel\'s stay as they are.'
                : featured.changes
                    ? `Habbo's ${plural(featured.items.length, 'featured item')} replace this hotel's, each ending when Habbo's does.`
                    : 'The featured items here are Habbo\'s already.'}
        </p>
        {featured.items.length > 0 && (
            <ul className="card flex flex-col p-1.5">
                {featured.items.map(x => (
                    <li key={x.position} className="flex min-h-8 flex-wrap items-center gap-x-2 rounded-lg px-2 py-1 text-ui hover:bg-subtle">
                        <span className="w-5 shrink-0 text-xs text-muted tabular-nums">{x.position}</span>
                        <span className="min-w-0 flex-1 truncate">{x.title}<span className="ml-2 font-mono text-2xs text-muted">{x.type} {x.value}</span></span>
                        <span className="text-2xs text-muted">{x.expiresAtUtc ? `until ${formatDateTime(x.expiresAtUtc)}` : 'no end'}</span>
                        {x.note && <span className="basis-full pl-7 text-2xs text-muted">{x.note}</span>}
                    </li>
                ))}
            </ul>
        )}
        {featured.skipped.length > 0 && (
            <details className="card">
                <summary className="cursor-pointer px-3 py-2 text-xs text-muted">Left out: {featured.skipped.length.toLocaleString()}</summary>
                <ul className="px-3 pb-2 text-xs">
                    {featured.skipped.map(x => (
                        <li key={`${x.what}-${x.reason}`} className="flex gap-2 py-0.5">
                            <span className="min-w-0 flex-1 truncate">{x.what}</span>
                            <span className="text-muted">{x.reason}</span>
                        </li>
                    ))}
                </ul>
            </details>
        )}
    </section>
);

/**
 * Taking Habbo's catalogues in from what its client was sent: a JSON capture of the normal
 * catalogue, the Builders Club, or both. A page the capture has becomes what the capture has, its
 * offers included, unless it is set safe from imports; the pages it lacks stay unless they are
 * asked to go. Planned first - the pages and offers to add, bring in line, move and remove, the
 * currencies to add, the featured items, and what is left out and why - and nothing changes until
 * it is imported, as one step to undo (but for the currencies, which stay), with a backup kept when
 * it removes anything.
 */
export const ImportCapture = ({ tree }: { tree: CatalogTree }) => {
    const [ capture, setCapture ] = useState<{ name: string; json: unknown } | null>(null);
    const [ readError, setReadError ] = useState<string | null>(null);
    const [ removeUnknownPages, setRemoveUnknownPages ] = useState(false);
    const [ addMissingCurrencies, setAddMissingCurrencies ] = useState(false);
    const [ publish, setPublish ] = useState(true);
    const queryClient = useQueryClient();

    const request = () => ({ capture: capture?.json ?? null, removeUnknownPages, addMissingCurrencies, publish });
    const plan = useMutation({ mutationFn: () => catalogCalls.previewImport(request()) });
    const run = useCatalogEdit(() => catalogCalls.importCapture(request()));
    const data = plan.data;

    const pickCapture = async (file: File | undefined) => {
        plan.reset();
        setReadError(null);
        setCapture(null);

        if (!file)
            return;

        try {
            setCapture({ name: file.name, json: JSON.parse(await file.text()) as unknown });
        } catch {
            setReadError(`${file.name} is not JSON.`);
        }
    };

    const changeRemoveUnknownPages = (value: boolean) => {
        setRemoveUnknownPages(value);
        plan.reset();
    };

    const changeAddMissingCurrencies = (value: boolean) => {
        setAddMissingCurrencies(value);
        plan.reset();
    };

    const apply = (button: HTMLElement) => {
        const plans = data ? plansOf(data) : [];
        const offersAdded = plans.reduce((sum, x) => sum + x.offersAdded, 0);
        const offersChanged = plans.reduce((sum, x) => sum + x.offersChanged, 0);
        const offersMoved = plans.reduce((sum, x) => sum + x.offersMoved, 0);
        const offersRemoved = plans.reduce((sum, x) => sum + x.offersRemoved, 0);
        const pagesRemoved = plans.reduce((sum, x) => sum + x.pagesTakenOut.filter(p => p.action === 'remove').length, 0);
        const removes = offersRemoved > 0 || pagesRemoved > 0;
        const removed = removes ? ` ${plural(offersRemoved, 'offer')} and ${plural(pagesRemoved, 'page')} the capture does not have are deleted; the catalog is backed up first.` : '';
        const currencies = data?.currencies.length ? ` ${plural(data.currencies.length, 'currency', 'currencies')} (${data.currencies.map(x => x.name).join(', ')}) added, in use at once and kept if the import is undone.` : '';
        const featured = data?.featured?.changes ? ` The front page's featured items become Habbo's ${data.featured.items.length}.` : '';

        ask({
            title: plans.length > 1 ? 'Import both catalogues?' : `Import the ${plans[0]?.catalog === 'NORMAL' ? 'normal' : 'Builders Club'} catalogue?`,
            body: `${offersAdded.toLocaleString()} offers added, ${offersChanged.toLocaleString()} changed and ${offersMoved.toLocaleString()} moved.${removed}${currencies}${featured}${publish ? ' It goes live as soon as it is saved, and can\'t be undone after that.' : ' It is one step to undo, and nothing goes live until you publish.'}`,
            confirm: 'Import',
            danger: removes,
        }, () => {
            run.mutate([], {
                onSuccess: (result) => {
                    if (result.currencies.length > 0)
                        void queryClient.invalidateQueries({ queryKey: [ 'content', 'currencies' ] });

                    const done = plansOf(result);
                    const saved = done.some(x => x.saved) || !!result.featured?.changes;
                    const pages = done.reduce((sum, x) => sum + x.pages.filter(p => p.action === 'add').length, 0);
                    const offers = done.reduce((sum, x) => sum + x.offersAdded, 0);

                    celebrate(button);
                    toast(saved
                        ? `Imported: ${pages.toLocaleString()} pages and ${offers.toLocaleString()} offers added.${done.some(x => x.published) ? ' It is live.' : ' Look it over, then publish.'}`
                        : 'Nothing to import: the catalogue is in line with the capture.');
                    plan.mutate();
                },
                onError: toastError,
            });
        });
    };

    return (
        <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[24rem_minmax(0,1fr)]">
            <div className="card flex flex-col gap-4 p-4 xl:sticky xl:top-4">
                <div className="flex items-start gap-3">
                    <IconTile><FileUp /></IconTile>
                    <div>
                        <h2 className="text-sm font-semibold">Import from Habbo</h2>
                        <p className="text-xs leading-relaxed text-muted">What Habbo's client was sent - a catalogue's index and its pages - becomes the pages here. A page you have already is replaced: its title, icon, layout, images, texts and offers, unless its settings make it safe from imports. You see what changes before anything is made.</p>
                    </div>
                </div>

                <section className="flex flex-col gap-1.5">
                    <Label as="h3">Capture</Label>
                    <p className="text-xs leading-relaxed text-muted">A JSON capture of Habbo's normal catalogue, its Builders Club, or both, as QX's Catalog Capture script writes it.</p>
                    <input type="file" accept=".json,application/json" aria-label="Capture file" onChange={event => void pickCapture(event.target.files?.[0])} className={FILE_INPUT} />
                    {capture && <span className="font-mono text-2xs text-muted">{capture.name}</span>}
                    {readError && <span className="text-xs text-warn">{readError}</span>}
                </section>

                <Switch label="Remove unknown pages" hint="Deletes the pages here that the capture doesn't have, hidden ones too, with their offers. A page the other catalogue shows as well only leaves this one, and a page that is safe from imports, or sells limited series, club gifts or memberships, stays. Off, they all stay." checked={removeUnknownPages} onChange={changeRemoveUnknownPages} />
                <Switch label="Add missing currencies" hint={tree.canAddCurrencies ? 'Adds the activity points the capture\'s offers are priced in that this hotel has no currency for, under the name the client shows. Off, those offers cost only their credits.' : 'Needs permission to change the game\'s content. Without it, offers priced in a currency this hotel lacks cost only their credits.'} checked={addMissingCurrencies} disabled={!tree.canAddCurrencies} onChange={changeAddMissingCurrencies} />
                <Switch label="Publish when imported" hint="Reloads the catalogue and tells every client online." checked={publish} onChange={setPublish} />

                {plan.error && <ErrorNotice error={plan.error} />}
                <Button icon={<Sparkles />} disabled={!capture || plan.isPending} onClick={() => plan.mutate()}>
                    {plan.isPending ? 'Planning…' : data ? 'Plan again' : 'Plan it'}
                </Button>
            </div>

            <div className="flex min-w-0 flex-col gap-6">
                {!data && (
                    <EmptyState framed icon={<Layers className="text-accent" />}>
                        Pick a capture and plan it. Every page shows here with what happens to it, and what is left out and why, before anything is made.
                    </EmptyState>
                )}
                {data && data.currencies.length > 0 && <CurrenciesView currencies={data.currencies} />}
                {data && plansOf(data).map(x => <PlanView key={x.catalog} plan={x} canManage={tree.canManage} />)}
                {data?.featured && <FeaturedView featured={data.featured} />}
                {data && tree.canManage && data.changes && (
                    <div className="save-bar flex flex-wrap items-center gap-3 p-3">
                        <span className="mr-auto text-xs text-muted">{publish ? 'Live as soon as it is saved.' : 'Nothing goes live until you publish.'}</span>
                        <Button icon={<Hammer />} disabled={run.isPending} onClick={event => apply(event.currentTarget)}>
                            {run.isPending ? 'Importing…' : 'Import'}
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
};
