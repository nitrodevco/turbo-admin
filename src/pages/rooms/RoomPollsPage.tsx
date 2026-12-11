import { ArrowDown, ArrowUp, Plus, Save, Trash2, Vote, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { type PollDetail, type PollInput, type PollQuestion, type PollQuestionResult, type PollQuestionType, usePoll, usePollChange, usePolls } from '#/api/polls';
import { ask, LEAVE_UNSAVED } from '#/components/confirm';
import { closeOrAsk } from '#/components/dialog';
import { Modal, ModalBody } from '#/components/Modal';
import { toast, toastError } from '#/components/toast';
import { Badge, Button, EmptyState, ErrorNotice, IconButton, IconTile, Input, Labeled, Loading, PageBody, PageHeader, Panel, Select, Switch, Textarea } from '#/components/ui';
import { useHubTabs } from '#/layout/nav';
import { cx, rowFill } from '#/lib/cx';
import { plural } from '#/lib/plural';

const TYPES: { value: PollQuestionType; label: string }[] = [
    { value: 'single', label: 'One choice' },
    { value: 'multiple', label: 'Several choices' },
    { value: 'line', label: 'A line of text' },
    { value: 'area', label: 'Text' },
];

const choosing = (type: PollQuestionType) => type === 'single' || type === 'multiple';

const blankQuestion = (sortOrder: number): PollQuestion => ({
    id: null,
    parent: null,
    sortOrder,
    type: 'single',
    text: '',
    category: 0,
    answerType: 0,
    choices: [ { id: null, value: '1', text: '', choiceType: 0 }, { id: null, value: '2', text: '', choiceType: 0 } ],
});

const BLANK: PollInput = { roomId: 0, type: '', headline: '', summary: '', startMessage: '', endMessage: '', npsPoll: false, enabled: true, questions: [ blankQuestion(0) ] };

/** One question's answers: a bar per choice (named as it shows), or the newest texts. */
const Result = ({ result, question }: { result: PollQuestionResult | undefined; question: PollQuestion }) => {
    if (!result)
        return <p className="text-xs text-muted">Not answered yet: save to start counting.</p>;

    const most = Math.max(1, ...result.choices.map(x => x.count));

    return (
        <div className="flex flex-col gap-1.5 text-ui">
            <span className="text-xs text-muted">{plural(result.answered, 'answer')}</span>
            {result.choices.map(choice => (
                <div key={choice.value} className="grid grid-cols-[minmax(0,6rem)_minmax(0,1fr)_3rem] items-center gap-2">
                    <span className="truncate text-xs" title={choice.value}>{question.choices.find(x => x.value === choice.value)?.text || choice.value}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-subtle"><span className="block h-full rounded-full bg-accent-solid" style={{ width: `${(choice.count / most) * 100}%` }} /></span>
                    <span className="text-right text-xs tabular-nums">{choice.count}</span>
                </div>
            ))}
            {result.texts.map((text, i) => (
                <p key={i} className="rounded-md bg-canvas px-2 py-1.5 wrap-anywhere">
                    {text.text}
                    <Link to={`/players/${text.playerId}`} className="ml-2 text-xs text-muted hover:text-accent">{text.playerName ?? `#${text.playerId}`}</Link>
                </p>
            ))}
        </div>
    );
};

const QuestionCard = ({ index, question, questions, npsPoll, result, onChange, onRemove, onMove }: {
    index: number;
    question: PollQuestion;
    questions: PollQuestion[];
    npsPoll: boolean;
    result: PollQuestionResult | undefined;
    onChange: (question: PollQuestion) => void;
    onRemove: () => void;
    onMove: (by: -1 | 1) => void;
}) => {
    const set = (change: Partial<PollQuestion>) => onChange({ ...question, ...change });

    return (
        <li className="grid gap-4 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="flex min-w-0 flex-col gap-3">
                <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted">{index + 1}</span>
                    <Input value={question.text} onChange={event => set({ text: event.target.value })} placeholder="The question" aria-label={`Question ${index + 1}`} className="min-w-0 flex-1" required />
                    <IconButton label="Up" icon={<ArrowUp />} small disabled={index === 0} onClick={() => onMove(-1)} />
                    <IconButton label="Down" icon={<ArrowDown />} small disabled={index === questions.length - 1} onClick={() => onMove(1)} />
                    <IconButton label={`Remove question ${index + 1}`} icon={<Trash2 />} tone="bad" small onClick={onRemove} />
                </div>
                <div className="flex flex-wrap gap-3">
                    <Select value={question.type} onChange={event => set({ type: event.target.value as PollQuestionType, choices: choosing(event.target.value as PollQuestionType) ? (question.choices.length > 0 ? question.choices : blankQuestion(0).choices) : [] })} aria-label="Answered with" className="w-44">
                        {TYPES.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
                    </Select>
                    {npsPoll && (
                        <>
                            <Select value={question.parent ?? ''} onChange={event => set({ parent: event.target.value === '' ? null : Number(event.target.value) })} aria-label="Follows up" className="w-48">
                                <option value="">A question of its own</option>
                                {questions.map((other, i) => (i !== index && other.parent === null ? <option key={i} value={i}>Follows up {i + 1}</option> : null))}
                            </Select>
                            <Labeled label="Category" className="w-28">
                                <Input type="number" value={question.category} onChange={event => set({ category: Number(event.target.value) })} className="w-full font-mono" />
                            </Labeled>
                        </>
                    )}
                </div>
                {choosing(question.type) && (
                    <ul className="flex flex-col gap-1.5">
                        {question.choices.map((choice, i) => (
                            <li key={i} className="flex items-center gap-2">
                                <Input value={choice.value} onChange={event => set({ choices: question.choices.map((x, j) => (j === i ? { ...x, value: event.target.value } : x)) })} aria-label="Value" placeholder="value" className="w-20 font-mono" />
                                <Input value={choice.text} onChange={event => set({ choices: question.choices.map((x, j) => (j === i ? { ...x, text: event.target.value } : x)) })} aria-label="What it shows" placeholder="What it shows" className="min-w-0 flex-1" />
                                {npsPoll && <Input type="number" value={choice.choiceType} onChange={event => set({ choices: question.choices.map((x, j) => (j === i ? { ...x, choiceType: Number(event.target.value) } : x)) })} aria-label="Follow-up category" title="The category of follow-up it leads to" className="w-16 font-mono" />}
                                <IconButton label="Remove choice" icon={<X />} small disabled={question.choices.length <= 2} onClick={() => set({ choices: question.choices.filter((_, j) => j !== i) })} />
                            </li>
                        ))}
                        <li>
                            <Button variant="ghost" icon={<Plus />} onClick={() => set({ choices: [ ...question.choices, { id: null, value: String(question.choices.length + 1), text: '', choiceType: 0 } ] })}>Add choice</Button>
                        </li>
                    </ul>
                )}
            </div>
            <div className="min-w-0 self-start rounded-lg border border-line px-3 py-2.5">
                <Result result={result} question={question} />
            </div>
        </li>
    );
};

/** One poll's fields and questions, as its dialog's form, with what players answered beside each question. */
const PollEditor = ({ start, id, canManage, onClose, onUnsaved }: { start: PollInput | PollDetail; id: number | null; canManage: boolean; onClose: () => void; onUnsaved: (unsaved: boolean) => void }) => {
    const [ draft, setDraft ] = useState<PollInput>(start);
    const { save, drop } = usePollChange();
    const detail = id !== null ? (start as PollDetail) : null;
    const set = (change: Partial<PollInput>) => setDraft({ ...draft, ...change });

    const setQuestion = (index: number, question: PollQuestion) => set({ questions: draft.questions.map((x, i) => (i === index ? question : x)) });

    // Questions name their parent by index, so a move or a removal renumbers them.
    const reorder = (order: number[]) => {
        const at = new Map(order.map((from, to) => [ from, to ]));

        set({
            questions: order.map((from, to) => {
                const question = draft.questions[from]!;
                const parent = question.parent === null ? null : at.get(question.parent) ?? null;

                return { ...question, sortOrder: to, parent };
            }),
        });
    };

    const move = (index: number, by: -1 | 1) => {
        const order = draft.questions.map((_, i) => i);

        [ order[index], order[index + by] ] = [ order[index + by]!, order[index]! ];
        reorder(order);
    };

    const removeAt = (index: number) => {
        const question = draft.questions[index]!;
        const lose = question.id !== null && (detail?.results.find(x => x.questionId === question.id)?.answered ?? 0) > 0;
        const go = () => reorder(draft.questions.map((_, i) => i).filter(i => i !== index));

        if (lose)
            ask({ title: `Remove question ${index + 1}?`, body: 'Its answers go when you save.', confirm: 'Remove' }, go);
        else
            go();
    };

    const unsaved = draft !== start;

    // The dialog asks before it closes on changes not saved; none are left once this is gone.
    useEffect(() => {
        onUnsaved(unsaved);

        return () => onUnsaved(false);
    }, [ unsaved, onUnsaved ]);

    const store = () => save.mutate({ id, input: draft }, {
        onSuccess: () => {
            toast(id === null ? 'Added the poll. Players entering the room are offered it.' : 'Saved the poll.');
            onClose();
        },
        onError: toastError,
    });

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                store();
            }}
        >
            {detail && <p className="border-b border-line px-4 py-2.5 text-xs text-muted sm:px-5">{detail.roomName ?? `Room ${detail.roomId}`} · {detail.finished.toLocaleString()} finished, {detail.started.toLocaleString()} started, {detail.rejected.toLocaleString()} said no</p>}
            <fieldset disabled={!canManage} className="flex flex-col gap-3 p-4 sm:p-5">
                <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
                    <Labeled label="Room id">
                        <Input value={draft.roomId || ''} onChange={event => set({ roomId: Number(event.target.value.replace(/\D/g, '')) })} inputMode="numeric" className="w-full font-mono" required />
                    </Labeled>
                    <Labeled label="Headline">
                        <Input value={draft.headline} onChange={event => set({ headline: event.target.value })} className="w-full" required />
                    </Labeled>
                </div>
                <Labeled label="Summary">
                    <Textarea rows={2} value={draft.summary} onChange={event => set({ summary: event.target.value })} required />
                </Labeled>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="Start message">
                        <Input value={draft.startMessage} onChange={event => set({ startMessage: event.target.value })} className="w-full" />
                    </Labeled>
                    <Labeled label="End message">
                        <Input value={draft.endMessage} onChange={event => set({ endMessage: event.target.value })} className="w-full" />
                    </Labeled>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                    <Switch label="On" checked={draft.enabled} onChange={enabled => set({ enabled })} />
                    <Switch label="Score poll" hint="A choice decides which follow-up comes next." checked={draft.npsPoll} onChange={npsPoll => set({ npsPoll, questions: npsPoll ? draft.questions : draft.questions.map(x => ({ ...x, parent: null })) })} />
                </div>
            </fieldset>
            <fieldset disabled={!canManage}>
                <ul className="divide-y divide-line border-t border-line">
                    {draft.questions.map((question, index) => (
                        <QuestionCard
                            key={question.id ?? `new-${index}`}
                            index={index}
                            question={question}
                            questions={draft.questions}
                            npsPoll={draft.npsPoll}
                            result={detail?.results.find(x => x.questionId === question.id)}
                            onChange={next => setQuestion(index, next)}
                            onRemove={() => removeAt(index)}
                            onMove={by => move(index, by)}
                        />
                    ))}
                </ul>
            </fieldset>
            <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 sm:px-5">
                {canManage && <Button variant="secondary" icon={<Plus />} onClick={() => set({ questions: [ ...draft.questions, blankQuestion(draft.questions.length) ] })}>Add question</Button>}
                {canManage && id !== null && (
                    <Button
                        variant="danger-ghost"
                        icon={<Trash2 />}
                        disabled={drop.isPending}
                        onClick={() => ask({ title: `Delete the poll ${draft.headline}?`, body: 'Its answers go with it. Turning it off keeps them.', confirm: 'Delete' }, () => drop.mutate(id, {
                            onSuccess: () => {
                                toast('Deleted the poll.');
                                onClose();
                            },
                            onError: toastError,
                        }))}
                    >
                        Delete
                    </Button>
                )}
                <span className="flex-1" />
                <Button variant="ghost" onClick={() => closeOrAsk(onClose, unsaved ? LEAVE_UNSAVED : null)}>{canManage ? 'Cancel' : 'Close'}</Button>
                {canManage && <Button type="submit" icon={<Save />} disabled={save.isPending}>{id === null ? 'Add poll' : 'Save poll'}</Button>}
            </div>
        </form>
    );
};

/** A poll opened, read in full first. */
const OpenPoll = ({ id, canManage, onClose, onUnsaved }: { id: number; canManage: boolean; onClose: () => void; onUnsaved: (unsaved: boolean) => void }) => {
    const { data, error } = usePoll(id);

    if (error) return <ModalBody><ErrorNotice error={error} /></ModalBody>;
    if (!data) return <Loading />;

    return <PollEditor key={id} start={data} id={id} canManage={canManage} onClose={onClose} onUnsaved={onUnsaved} />;
};

/**
 * The room polls, beside the rooms they are offered in: each offered to everyone entering its room
 * until they finish it or say no, with what players answered beside each question. Picking a poll
 * opens it in a dialog over the list. A poll's questions are kept by their id when it is saved
 * again, so their answers stay; one taken out loses its answers.
 */
export const RoomPollsPage = () => {
    const tabs = useHubTabs('rooms');
    const { data, error, isPending } = usePolls();
    const [ open, setOpen ] = useState<number | 'new' | null>(null);
    const [ unsaved, setUnsaved ] = useState(false);
    const canManage = data?.canManage ?? false;
    const opened = typeof open === 'number' ? data?.polls.find(x => x.id === open) : undefined;

    return (
        <>
            <PageHeader title="Room polls" tabs={tabs} description={data && plural(data.polls.length, 'poll')}>
                {canManage && <Button icon={<Plus />} onClick={() => setOpen('new')}>New poll</Button>}
            </PageHeader>
            <PageBody>
                <Panel className="overflow-clip">
                    {error && <div className="p-4"><ErrorNotice error={error} /></div>}
                    {isPending && <Loading />}
                    {data && (data.polls.length === 0
                        ? <EmptyState>No polls yet.</EmptyState>
                        : (
                                <ul className="divide-y divide-line">
                                    {data.polls.map(poll => (
                                        <li key={poll.id}>
                                            <button type="button" onClick={() => setOpen(poll.id)} className={cx('flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 text-left', rowFill(open === poll.id))}>
                                                <IconTile tone={poll.enabled ? 'accent' : 'muted'}><Vote /></IconTile>
                                                <span className="min-w-0 flex-1">
                                                    <span className="flex flex-wrap items-center gap-2">
                                                        <span className="text-sm font-medium">{poll.headline}</span>
                                                        {poll.npsPoll && <Badge>score</Badge>}
                                                        {!poll.enabled && <Badge tone="amber">off</Badge>}
                                                    </span>
                                                    <span className="block truncate text-xs text-muted">
                                                        {poll.roomName ?? `Room ${poll.roomId}`} · {plural(poll.questions, 'question')} · {poll.finished.toLocaleString()} finished, {poll.started.toLocaleString()} started, {poll.rejected.toLocaleString()} said no
                                                    </span>
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ))}
                </Panel>
                <Modal
                    open={open !== null}
                    onClose={() => setOpen(null)}
                    leave={unsaved ? LEAVE_UNSAVED : null}
                    className="sm:max-w-5xl"
                    title={open === 'new' ? 'New poll' : opened?.headline || 'Poll'}
                >
                    {open === 'new' && <PollEditor start={BLANK} id={null} canManage={canManage} onClose={() => setOpen(null)} onUnsaved={setUnsaved} />}
                    {typeof open === 'number' && <OpenPoll id={open} canManage={canManage} onClose={() => setOpen(null)} onUnsaved={setUnsaved} />}
                </Modal>
            </PageBody>
        </>
    );
};
