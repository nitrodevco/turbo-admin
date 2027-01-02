import { X } from 'lucide-react';

import type { PackDraftResponse, PackDraftSection } from '#/api/packs';
import { GroupHeading, IconButton } from '#/components/ui';

/** The most rows of a section drawn: a pack of every text has thousands. */
const SHOWN = 50;

const Section = ({ section, whole, onRemove }: { section: PackDraftSection; whole: boolean; onRemove: (key: string) => void }) => (
    <li>
        <GroupHeading count={section.rows.length}>{section.title}</GroupHeading>
        <ul className="divide-y divide-line">
            {section.rows.slice(0, SHOWN).map(row => (
                <li key={row.key} className="flex min-h-9 items-center gap-2 px-4 py-1.5">
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm" title={row.key}>{row.name ?? row.key}</span>
                        {row.for !== null && <span className="block truncate text-xs text-muted">comes with {row.for}</span>}
                    </span>
                    {row.for === null && !whole && <IconButton small label={`Take ${row.name ?? row.key} out`} icon={<X />} onClick={() => onRemove(row.key)} />}
                </li>
            ))}
            {section.rows.length > SHOWN && <li className="px-4 py-1.5 text-xs text-muted">and {(section.rows.length - SHOWN).toLocaleString()} more</li>}
        </ul>
    </li>
);

/** Whether staff chose any row of it. */
const isChosen = (section: PackDraftSection) => section.rows.some(row => row.for === null);

/**
 * What a new pack would hold, section by section, the ones chosen from first: the rows chosen,
 * each with a button that takes it out, and those that come with them, each with what for. Under
 * them, what the rows use that the pack only names.
 */
export const PackContents = ({ contents, whole, onRemove }: { contents: PackDraftResponse; whole: (section: string) => boolean; onRemove: (section: string, key: string) => void }) => (
    <>
        <ul data-testid="pack-contents">
            {[ ...contents.sections.filter(isChosen), ...contents.sections.filter(x => !isChosen(x)) ].map(section => <Section key={section.name} section={section} whole={whole(section.name)} onRemove={key => onRemove(section.name, key)} />)}
        </ul>
        {contents.named.length > 0 && (
            <details className="border-t border-line px-4 py-3 text-xs" data-testid="pack-named">
                <summary className="cursor-pointer text-muted select-none">Uses {contents.named.length.toLocaleString()} it doesn&apos;t bring</summary>
                <p className="mt-1.5 text-muted">These aren&apos;t the hotel&apos;s own, so the pack only names them. On a hotel that lacks one, what uses it waits for it.</p>
                <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {contents.named.slice(0, SHOWN * 4).map(name => <code key={name} className="rounded bg-subtle px-1.5 py-0.5 break-all">{name}</code>)}
                </span>
            </details>
        )}
    </>
);
