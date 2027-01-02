import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileUp, Hammer, Layers, Sparkles } from 'lucide-react';
import { useState } from 'react';

import { catalogCalls, type CatalogTree, useCatalogEdit } from '#/api/catalog';
import { ask } from '#/components/confirm';
import { celebrate, toast, toastError } from '#/components/toast';
import { Button, EmptyState, ErrorNotice, IconTile, Label } from '#/components/ui';
import { plural } from '#/lib/plural';

import { type CaptureOptions, NEW_CAPTURE, plansOf, removedBy } from './capture';
import { CapturePlan, CaptureSwitches } from './CapturePlan';

const FILE_INPUT = 'text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-subtle file:px-3 file:py-1.5 file:text-xs';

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
    const [ options, setOptions ] = useState(NEW_CAPTURE);
    const queryClient = useQueryClient();

    const request = () => ({ capture: capture?.json ?? null, ...options });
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

    const change = (next: CaptureOptions) => {
        // Whether it goes live changes nothing in the plan.
        if (next.publish === options.publish)
            plan.reset();

        setOptions(next);
    };

    const apply = (button: HTMLElement) => {
        const plans = data ? plansOf(data) : [];
        const offersAdded = plans.reduce((sum, x) => sum + x.offersAdded, 0);
        const offersChanged = plans.reduce((sum, x) => sum + x.offersChanged, 0);
        const offersMoved = plans.reduce((sum, x) => sum + x.offersMoved, 0);
        const { offers: offersRemoved, pages: pagesRemoved } = data ? removedBy(data) : { offers: 0, pages: 0 };
        const removes = offersRemoved > 0 || pagesRemoved > 0;
        const removed = removes ? ` ${plural(offersRemoved, 'offer')} and ${plural(pagesRemoved, 'page')} the capture does not have are deleted; the catalog is backed up first.` : '';
        const currencies = data?.currencies.length ? ` ${plural(data.currencies.length, 'currency', 'currencies')} (${data.currencies.map(x => x.name).join(', ')}) added, in use at once and kept if the import is undone.` : '';
        const featured = data?.featured?.changes ? ` The front page's featured items become Habbo's ${data.featured.items.length}.` : '';

        ask({
            title: plans.length > 1 ? 'Import both catalogues?' : `Import the ${plans[0]?.catalog === 'NORMAL' ? 'normal' : 'Builders Club'} catalogue?`,
            body: `${offersAdded.toLocaleString()} offers added, ${offersChanged.toLocaleString()} changed and ${offersMoved.toLocaleString()} moved.${removed}${currencies}${featured}${options.publish ? ' It goes live as soon as it is saved, and can\'t be undone after that.' : ' It is one step to undo, and nothing goes live until you publish.'}`,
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

                <CaptureSwitches options={options} onChange={change} canAddCurrencies={tree.canAddCurrencies} />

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
                {data && <CapturePlan data={data} canManage={tree.canManage} />}
                {data && tree.canManage && data.changes && (
                    <div className="save-bar flex flex-wrap items-center gap-3 p-3">
                        <span className="mr-auto text-xs text-muted">{options.publish ? 'Live as soon as it is saved.' : 'Nothing goes live until you publish.'}</span>
                        <Button icon={<Hammer />} disabled={run.isPending} onClick={event => apply(event.currentTarget)}>
                            {run.isPending ? 'Importing…' : 'Import'}
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
};
