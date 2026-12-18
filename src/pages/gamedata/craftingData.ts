type ObjectData = Record<string, unknown>;

export interface CraftingIngredient {
    furni: string;
    amount: number;
}

export interface CraftingRecipe {
    /** What the recipe held that these controls do not edit, written back as it was. */
    rest: ObjectData;
    code: string;
    product: string;
    secret: boolean;
    achievement: string;
    ingredients: CraftingIngredient[];
}

export interface CraftingData {
    root: ObjectData;
    section: ObjectData;
    recipes: CraftingRecipe[];
}

const EDITED = [ 'code', 'product', 'secret', 'achievement', 'ingredients' ];

const object = (value: unknown): value is ObjectData => value !== null && typeof value === 'object' && !Array.isArray(value);
const named = (value: ObjectData, name: string) => Object.entries(value).findLast(([ key ]) => key.toLowerCase() === name.toLowerCase())?.[1];
const without = (value: ObjectData, names: string[]) => Object.fromEntries(Object.entries(value).filter(([ key ]) => !names.includes(key.toLowerCase())));
const text = (value: unknown): string | null => value === undefined || value === null ? '' : typeof value === 'string' ? value : null;

const ingredientOf = (value: unknown): CraftingIngredient | null => {
    if (!object(value)) return null;
    const furni = text(named(value, 'furni'));
    const amount = named(value, 'amount') ?? 1;
    // An ingredient with more than its two fields is one these controls would cut down.
    if (furni === null || !Number.isInteger(amount) || (amount as number) < 1 || Object.keys(without(value, [ 'furni', 'amount' ])).length > 0)
        return null;
    return { furni, amount: amount as number };
};

const recipeOf = (value: unknown): CraftingRecipe | null => {
    if (!object(value)) return null;
    const code = text(named(value, 'code'));
    const product = text(named(value, 'product'));
    const achievement = text(named(value, 'achievement'));
    const secret = named(value, 'secret') ?? false;
    const lines = named(value, 'ingredients') ?? [];
    if (code === null || product === null || achievement === null || typeof secret !== 'boolean' || !Array.isArray(lines))
        return null;
    const ingredients = lines.map(ingredientOf);
    if (ingredients.some(line => line === null))
        return null;
    return { rest: without(value, EDITED), code, product, secret, achievement, ingredients: ingredients as CraftingIngredient[] };
};

/** Reads the crafting section as the server does (property names in any case); null for one these controls would damage. */
export const parseCraftingData = (raw: string): CraftingData | null => {
    try {
        const root: unknown = JSON.parse(raw.trim() || '{}');
        if (!object(root) || (root.crafting !== undefined && !object(root.crafting)))
            return null;
        const section = root.crafting as ObjectData | undefined ?? {};
        const list = named(section, 'recipes') ?? [];
        if (!Array.isArray(list))
            return null;
        const recipes = list.map(recipeOf);
        if (recipes.some(recipe => recipe === null))
            return null;
        return { root, section, recipes: recipes as CraftingRecipe[] };
    } catch {
        return null;
    }
};

/** Writes the recipes back beside the other sections, each as the server's own are: only what differs from a plain recipe. */
export const writeCraftingData = (data: CraftingData, recipes: CraftingRecipe[]) => JSON.stringify({
    ...data.root,
    crafting: {
        ...without(data.section, [ 'recipes' ]),
        recipes: recipes.map(recipe => ({
            ...recipe.rest,
            code: recipe.code,
            product: recipe.product,
            ...(recipe.secret ? { secret: true } : {}),
            ...(recipe.achievement.trim() ? { achievement: recipe.achievement.trim() } : {}),
            ingredients: recipe.ingredients.map(line => line.amount === 1 ? { furni: line.furni } : { furni: line.furni, amount: line.amount }),
        })),
    },
}, null, 2);

/** What stops a table from working as written: the client asks for a recipe by its code, and a craft needs something to use up. */
export const craftingProblems = (recipes: CraftingRecipe[]): string[] => {
    const problems: string[] = [];
    const codes = recipes.map(recipe => recipe.code.trim());
    if (codes.some(code => !code)) problems.push('A recipe has no code.');
    if (new Set(codes).size !== codes.length) problems.push('Two recipes share a code: the table answers with the first.');
    if (recipes.some(recipe => !recipe.product.trim())) problems.push('A recipe has no product.');
    if (recipes.some(recipe => recipe.ingredients.length === 0 || recipe.ingredients.some(line => !line.furni.trim()))) problems.push('A recipe has no ingredients, or an ingredient with no classname.');
    return problems;
};
