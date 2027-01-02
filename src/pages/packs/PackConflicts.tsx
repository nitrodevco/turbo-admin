import type { PackChoices, PackConflict, PackItem, PackReport } from '#/api/packs';
import { Checkbox, Label, TextButton } from '#/components/ui';

import { packDiff } from './packDiff';

/** An item staff choose over, with the section it is of. */
interface Conflicted extends PackItem {
    section: string;
    sectionTitle: string;
}

/**
 * The kinds of choice, in the order they are asked: what the pack does by itself, and what its
 * ticks say. Staff's own edits come first, as they are what an install would take away.
 */
const KINDS: { conflict: PackConflict; title: string; hint: string; takes: boolean; all: string; none: string }[] = [
    {
        conflict: 'staff-changed',
        title: 'Changed by staff since the pack gave it',
        hint: 'The pack\'s values replace these. Untick one to keep it as it is.',
        takes: true,
        all: 'Take all the pack\'s',
        none: 'Keep all the hotel\'s',
    },
    {
        conflict: 'hotels-own',
        title: 'The hotel has its own',
        hint: 'These stay as they are. Tick one to replace it with the pack\'s.',
        takes: false,
        all: 'Take all the pack\'s',
        none: 'Keep all the hotel\'s',
    },
    {
        conflict: 'staff-removed',
        title: 'Deleted by staff',
        hint: 'These stay deleted. Tick one to bring it back.',
        takes: false,
        all: 'Bring all back',
        none: 'Leave all deleted',
    },
];

const conflictsOf = (report: PackReport): Conflicted[] =>
    report.sections.flatMap(section => section.items
        .filter(item => item.conflict)
        .map(item => ({ ...item, section: section.section, sectionTitle: section.title })));

const Side = ({ value, absent }: { value: string | null; absent: string }) => (
    <dd className="min-w-0 break-words whitespace-pre-wrap">
        {value === null ? <span className="text-muted">{absent}</span> : value === '' ? <span className="text-muted">empty</span> : value}
    </dd>
);

/** The hotel's value beside the pack's, field by field, only where they differ. */
const Values = ({ hotel, pack }: { hotel: string; pack: string }) => (
    <dl className="ml-7 grid max-h-60 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto text-xs sm:ml-6 sm:grid-cols-[minmax(6rem,auto)_1fr_1fr]">
        <dt className="hidden sm:block" />
        <dd className="text-muted">Hotel</dd>
        <dd className="text-muted">Pack</dd>
        {packDiff(hotel, pack).map(({ field, hotel: ours, pack: theirs }) => (
            <div key={field} className="contents">
                <dt className="col-span-2 font-mono break-all text-muted sm:col-span-1">{field}</dt>
                <Side value={ours} absent="not set" />
                <Side value={theirs} absent="not set" />
            </div>
        ))}
    </dl>
);

/**
 * What staff choose over before a pack goes in: what they changed of what it gave, rows of the
 * hotel's own it would replace, and what they deleted. Each has both values where there are two,
 * and a tick for the pack's, set as the server does it by itself until staff change it.
 */
export const PackConflicts = ({ report, choices, onChange, disabled }: {
    report: PackReport;
    choices: PackChoices;
    onChange: (choices: PackChoices) => void;
    disabled: boolean;
}) => {
    const conflicts = conflictsOf(report);

    const choose = (items: Conflicted[], take: boolean) => {
        const next = { ...choices };

        for (const item of items)
            next[item.section] = { ...next[item.section], [item.key]: take };

        onChange(next);
    };

    return KINDS.map(({ conflict, title, hint, takes, all, none }) => {
        const items = conflicts.filter(item => item.conflict === conflict);

        if (items.length === 0)
            return null;

        return (
            <section key={conflict} className="flex flex-col gap-2" data-testid={`pack-${conflict}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <Label as="h3">{title} ({items.length.toLocaleString()})</Label>
                    {items.length > 1 && (
                        <span className="flex gap-3 text-xs">
                            <TextButton type="button" disabled={disabled} onClick={() => choose(items, true)}>{all}</TextButton>
                            <TextButton type="button" disabled={disabled} onClick={() => choose(items, false)}>{none}</TextButton>
                        </span>
                    )}
                </div>
                <p className="text-xs text-muted">{hint}</p>
                <ul className="max-h-96 divide-y divide-line overflow-y-auto rounded-lg border border-line">
                    {items.map(item => (
                        <li key={`${item.section} ${item.key}`} className="flex flex-col gap-1.5 px-3 py-2">
                            <Checkbox
                                label={<span className="break-all"><span className="text-muted">{item.sectionTitle}: </span><code className="font-mono text-xs">{item.key}</code></span>}
                                checked={choices[item.section]?.[item.key] ?? takes}
                                onChange={take => choose([ item ], take)}
                                disabled={disabled}
                            />
                            {item.hotelValue !== null && item.packValue !== null && <Values hotel={item.hotelValue} pack={item.packValue} />}
                        </li>
                    ))}
                </ul>
            </section>
        );
    });
};
