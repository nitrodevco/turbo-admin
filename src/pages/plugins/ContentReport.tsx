import type { PluginContentItem, PluginContentOutcome, PluginContentReport, PluginContentSection } from '#/api/plugins';
import { Badge, type BadgeTone } from '#/components/ui';
import { plural } from '#/lib/plural';

/** An outcome in the words the server's own summary uses, and its tone, in the order they are counted. */
const OUTCOMES: [ PluginContentOutcome, string, BadgeTone ][] = [
    [ 'given', 'added', 'green' ],
    [ 'updated', 'updated', 'green' ],
    [ 'adopted', 'adopted', 'neutral' ],
    [ 'unchanged', 'unchanged', 'neutral' ],
    [ 'kept', 'kept as the hotel\'s', 'amber' ],
    [ 'waiting', 'waiting', 'amber' ],
    [ 'refused', 'refused', 'red' ],
    [ 'removed', 'left removed', 'neutral' ],
    [ 'dropped', 'no longer in the pack', 'amber' ],
    [ 'pruned', 'deleted', 'red' ],
];

/** The outcomes whose items are each named, with why: the rest are only counted. */
const NAMED: PluginContentOutcome[] = [ 'kept', 'waiting', 'refused', 'removed', 'dropped', 'pruned' ];

const labelOf = (outcome: PluginContentOutcome) => OUTCOMES.find(x => x[0] === outcome)?.[1] ?? outcome;

/** Why an item is as it is: the server's reason, or what a waiting one names that the hotel lacks. */
const whyOf = (item: PluginContentItem) =>
    item.reason ?? (item.missing.length > 0 ? `The hotel lacks ${item.missing.join(', ')}.` : null);

const Section = ({ section }: { section: PluginContentSection }) => {
    const named = section.items.filter(item => NAMED.includes(item.outcome));

    return (
        <li className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-medium">{section.title}</span>
                {OUTCOMES.map(([ outcome, label, tone ]) => {
                    const count = section.items.filter(item => item.outcome === outcome).length;

                    return count > 0 && <Badge key={outcome} tone={tone}>{count.toLocaleString()} {label}</Badge>;
                })}
                {section.faults.length > 0 && <Badge tone="red">{section.faults.length.toLocaleString()} unreadable</Badge>}
            </div>
            {section.error && <p className="text-xs break-words text-bad">{section.error}</p>}
            {(named.length > 0 || section.faults.length > 0) && (
                <ul className="flex flex-col gap-1 text-xs">
                    {named.map(item => (
                        <li key={item.key} className="flex flex-wrap items-baseline gap-x-2">
                            <code className="font-mono break-all">{item.key}</code>
                            <span className="break-words text-muted">{labelOf(item.outcome)}{whyOf(item) && `: ${whyOf(item)}`}</span>
                        </li>
                    ))}
                    {section.faults.map((fault, index) => (
                        <li key={`${fault.item} ${index}`} className="flex flex-wrap items-baseline gap-x-2">
                            <code className="font-mono break-all">{fault.item}</code>
                            <span className="break-words text-muted">unreadable: {fault.why}</span>
                        </li>
                    ))}
                </ul>
            )}
            {section.items.length > named.length && (
                <details className="text-xs">
                    <summary className="cursor-pointer text-muted select-none">{named.length > 0 ? 'The rest' : section.items.length === 1 ? 'The item' : `All ${plural(section.items.length, 'item')}`}</summary>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                        {section.items.filter(item => !NAMED.includes(item.outcome)).map(item => (
                            <code key={item.key} title={labelOf(item.outcome)} className="rounded bg-subtle px-1.5 py-0.5 break-all">{item.key}</code>
                        ))}
                    </span>
                </details>
            )}
        </li>
    );
};

/**
 * A plugin's content, section by section: a plan, what an install did, or what the hotel holds of
 * it. Each section counts its items by what became of them; the ones kept as the hotel's own,
 * waiting, refused or left removed are named with why, and the rest are a list to open.
 */
export const ContentReport = ({ report, empty }: { report: PluginContentReport; empty: string }) => (report.sections.length === 0
    ? <p className="text-xs text-muted">{empty}</p>
    : <ul className="divide-y divide-line" data-testid="plugin-content-report">{report.sections.map(section => <Section key={section.section} section={section} />)}</ul>);
