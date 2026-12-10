import type { ReactNode } from 'react';

import { cx } from '#/lib/cx';

export interface NavSection {
    id: string;
    title: string;
    icon: ReactNode;
    /** What is to be said of it at its end: how many changes wait in it, a dot. */
    mark?: ReactNode;
}

/**
 * The sections of an editor that opens over the page (a furniture, a pet type): a column of them
 * beside the section shown, from a tablet up; on a phone a bar along its top that scrolls sideways.
 * The editor lays the two out in a grid, this first.
 */
export const SectionNav = ({ sections, value, onChange }: { sections: NavSection[]; value: string; onChange: (id: string) => void }) => (
    <nav aria-label="Sections" className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-line bg-surface p-2 sm:static md:flex-col md:overflow-visible md:border-r md:border-b-0 md:bg-canvas/50 md:p-3">
        {sections.map(section => (
            <button
                key={section.id}
                type="button"
                onClick={(event) => {
                    onChange(section.id);
                    // On a phone the bar scrolls sideways: the tab picked stays in sight.
                    event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                }}
                aria-current={section.id === value}
                className={cx(
                    'flex min-h-9 shrink-0 items-center gap-2.5 rounded-lg px-3 text-left text-sm whitespace-nowrap transition-colors [&>svg]:size-4 [&>svg]:shrink-0',
                    section.id === value ? 'bg-accent-soft font-medium text-accent' : 'text-muted hover:bg-subtle hover:text-ink',
                )}
            >
                {section.icon}
                <span className="flex-1">{section.title}</span>
                {section.mark}
            </button>
        ))}
    </nav>
);

/** The grid an editor lays its `SectionNav` and the section shown out in: two rows on a phone, two columns from a tablet up. */
export const SECTION_GRID = 'grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[12.5rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]';
