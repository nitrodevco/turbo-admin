import { type TextEntry, useTextSearch } from '#/api/gamedata';
import { useThemeTexts } from '#/api/noCode';
import { FieldLabel, Input } from '#/components/ui';
import { CaptionInput, TextKeyChip } from '#/preview/CaptionInput';

import { useStudio } from '../studio';
import { textKeysOf } from './model';

/**
 * A text's words as the studio has them: the draft's, else the theme's own (working on one), else
 * the hotel's, else what the client shows; `change` sets the draft's (its saved words take it back).
 */
const useWords = (shown: Record<string, string>) => {
    const studio = useStudio();
    const theme = useThemeTexts(studio.theme, studio.intoTheme).data?.texts;
    const savedOf = (key: string, entry: TextEntry | undefined) => (studio.intoTheme ? theme?.[key] : undefined) ?? entry?.value ?? shown[key];

    return {
        of: (key: string, entry: TextEntry | undefined) => studio.text(key) ?? savedOf(key, entry),
        change: (key: string, words: string, entry: TextEntry | undefined) => studio.setText(key, words === savedOf(key, entry) ? undefined : words, `text:${key}`),
        // Staff changed the hotel's text (it isn't Habbo's): the hotel's wins over any theme's, so a theme's words don't show.
        note: (key: string, entry: TextEntry | undefined) => (studio.intoTheme && !!entry && (entry.value !== entry.habbo) && ((studio.text(key) !== undefined) || (theme?.[key] !== undefined))
            ? <span className="text-xs text-warn">Staff changed this text under Gamedata &gt; Texts: players read theirs, not the theme's.</span>
            : null),
    };
};

/** A text a variable of the element shows, by its key: only its words change here (the key is the variable's). */
const KeyWords = ({ textKey, words }: { textKey: string; words: ReturnType<typeof useWords> }) => {
    const studio = useStudio();
    const { data } = useTextSearch(textKey, 0);
    const entry = data?.items.find(item => item.key === textKey);

    return (
        <label className="flex flex-col gap-1.5">
            <span className="flex min-w-0 items-center gap-2"><FieldLabel>Text</FieldLabel><TextKeyChip textKey={textKey} /></span>
            <Input aria-label={`Text ${textKey}`} value={words.of(textKey, entry) ?? ''} placeholder={textKey} disabled={!studio.canManage} onChange={event => words.change(textKey, event.target.value, entry)} />
            {words.note(textKey, entry)}
        </label>
    );
};

interface TextFieldsProps {
    /** Whether the element draws a caption: its text is offered even while it has none. */
    draws: boolean;
    /** What the client shows now for each text key. */
    shown: Record<string, string>;
    /** The caption the draft sets on the element; its own when none. */
    caption: string | undefined;
    ownCaption: string | null | undefined;
    onCaption: (value: string | undefined) => void;
    /** The text keys the index has it show: its own caption's, and its variables'. */
    variableKeys: readonly string[];
}

/**
 * What the element says, edited where it is: its caption, typed or linked to an external text from
 * the drop-down, and the words of each text its variables show by key.
 */
export const TextFields = ({ draws, shown, caption, ownCaption, onCaption, variableKeys }: TextFieldsProps) => {
    const studio = useStudio();
    const words = useWords(shown);
    // The index lists the keys its own caption shows with its variables': those are the caption's, linked or not.
    const captionsKeys = [ ...textKeysOf(caption ?? '', undefined), ...textKeysOf(ownCaption ?? '', undefined) ];
    const others = variableKeys.filter(key => !captionsKeys.includes(key));

    return (
        <>
            {(draws || !!ownCaption || caption !== undefined) && (
                <CaptionInput value={caption} own={ownCaption} onChange={onCaption} wordsOf={words.of} onWords={words.change} note={words.note} disabled={!studio.canManage} />
            )}
            {others.map(key => <KeyWords key={key} textKey={key} words={words} />)}
        </>
    );
};
