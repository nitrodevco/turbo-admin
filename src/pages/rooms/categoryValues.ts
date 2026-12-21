/** A category as a dropdown's value: a room category is `room:<id>`, a Public tab category `public:<id>`. */
export const categoryValue = (isPublic: boolean, id: number) => `${isPublic ? 'public' : 'room'}:${id}`;

/** What a dropdown's value puts the room in: a room category or a Public tab category (0 for none), never both. */
export const placementOf = (value: string) => {
    const [ kind, id ] = value.split(':');

    return {
        categoryId: kind === 'room' ? Number(id) : null,
        publicCategoryId: kind === 'public' ? Number(id) : 0,
    };
};
