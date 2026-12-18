import { Plus, Trash2, X } from 'lucide-react';

import { Button, FieldLabel, Input, Switch, TextButton } from '#/components/ui';
import { plural } from '#/lib/plural';

import { craftingProblems, type CraftingRecipe, parseCraftingData, writeCraftingData } from './craftingData';

const BLANK: CraftingRecipe = { rest: {}, code: '', product: '', secret: false, achievement: '', ingredients: [ { furni: '', amount: 1 } ] };

/** A crafting table's recipes, edited in its definition's extra data beside whatever else that holds. */
export const CraftingEditor = ({ raw, onChange, disabled }: { raw: string; onChange: (value: string) => void; disabled: boolean }) => {
    const parsed = parseCraftingData(raw);
    const recipes = parsed?.recipes ?? [];
    const problems = craftingProblems(recipes);

    const write = (next: CraftingRecipe[]) => {
        if (parsed)
            onChange(writeCraftingData(parsed, next));
    };
    const change = (index: number, patch: Partial<CraftingRecipe>) => write(recipes.map((recipe, at) => at === index ? { ...recipe, ...patch } : recipe));

    return (
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-canvas/50 p-4">
            <div>
                <h4 className="text-sm font-semibold">What this crafting table makes</h4>
                <p className="mt-1 text-xs text-muted">A listed recipe shows in the table's recipe list. A secret one is only found by putting its exact ingredients in the mixer. Products and ingredients are furni classnames; only the table's owner crafts, from furni in their inventory.</p>
            </div>
            {!parsed && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-xs text-bad">Extra data or its crafting section is invalid. Correct it in the raw JSON field below to use these controls; it will not be replaced automatically.</p>}
            {parsed && (
                <>
                    {problems.length > 0 && (
                        <ul role="alert" className="rounded-lg bg-warn-soft px-3 py-2 text-xs text-warn">
                            {problems.map(problem => <li key={problem}>{problem}</li>)}
                        </ul>
                    )}
                    <p className="text-xs text-muted">{plural(recipes.length, 'recipe')}, {recipes.filter(recipe => recipe.secret).length} secret.</p>
                    <ul className="flex max-h-[32rem] flex-col gap-3 overflow-y-auto">
                        {recipes.map((recipe, index) => (
                            <li key={index} className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-3">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <label className="flex flex-col gap-1">
                                        <FieldLabel>Product (classname)</FieldLabel>
                                        <Input small value={recipe.product} disabled={disabled} onChange={event => change(index, { product: event.target.value, code: recipe.code === recipe.product ? event.target.value : recipe.code })} />
                                    </label>
                                    <label className="flex flex-col gap-1">
                                        <FieldLabel>Recipe code</FieldLabel>
                                        <Input small value={recipe.code} disabled={disabled} onChange={event => change(index, { code: event.target.value })} />
                                    </label>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <FieldLabel>Ingredients</FieldLabel>
                                    {recipe.ingredients.map((line, at) => (
                                        <div key={at} className="flex items-center gap-2">
                                            <Input small type="number" min={1} aria-label="Amount" className="w-20" value={line.amount} disabled={disabled} onChange={event => change(index, { ingredients: recipe.ingredients.map((other, i) => i === at ? { ...other, amount: Math.max(1, Math.trunc(Number(event.target.value)) || 1) } : other) })} />
                                            <Input small aria-label="Ingredient classname" placeholder="Furni classname" className="min-w-0 flex-1" value={line.furni} disabled={disabled} onChange={event => change(index, { ingredients: recipe.ingredients.map((other, i) => i === at ? { ...other, furni: event.target.value } : other) })} />
                                            <Button small variant="ghost" icon={<X />} aria-label="Remove ingredient" disabled={disabled} onClick={() => change(index, { ingredients: recipe.ingredients.filter((_, i) => i !== at) })} />
                                        </div>
                                    ))}
                                    <TextButton disabled={disabled} className="self-start" onClick={() => change(index, { ingredients: [ ...recipe.ingredients, { furni: '', amount: 1 } ] })}>Add an ingredient</TextButton>
                                </div>
                                <div className="grid items-end gap-3 sm:grid-cols-2">
                                    <label className="flex flex-col gap-1">
                                        <FieldLabel>Achievement it also counts towards</FieldLabel>
                                        <Input small placeholder="None" value={recipe.achievement} disabled={disabled} onChange={event => change(index, { achievement: event.target.value })} />
                                    </label>
                                    <Switch label="Secret" hint="Found in the mixer, not listed" checked={recipe.secret} onChange={secret => change(index, { secret })} disabled={disabled} />
                                </div>
                                <Button small variant="ghost" icon={<Trash2 />} className="self-start" disabled={disabled} onClick={() => write(recipes.filter((_, at) => at !== index))}>Remove recipe</Button>
                            </li>
                        ))}
                    </ul>
                    <Button small variant="secondary" icon={<Plus />} className="self-start" disabled={disabled} onClick={() => write([ ...recipes, BLANK ])}>Add a recipe</Button>
                </>
            )}
        </section>
    );
};
