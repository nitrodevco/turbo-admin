import type { RoomCategoryGroup } from '#/api/types';

import { categoryValue } from './categoryValues';

/**
 * Every category a room may be put in, grouped under the navigator tab it is on as the hotel
 * names it (All Rooms, Public); the Public tab's come only to staff who may change that tab.
 */
export const CategoryOptions = ({ groups }: { groups: RoomCategoryGroup[] | undefined }) => (
    <>
        {groups?.filter(group => group.categories.length > 0).map(group => (
            <optgroup key={group.tab} label={group.tab}>
                {group.categories.map(category => (
                    <option key={category.id} value={categoryValue(group.public, category.id)}>
                        {category.name}
                        {category.staffOnly ? ' (staff)' : ''}
                        {category.visible ? '' : ' (hidden)'}
                    </option>
                ))}
            </optgroup>
        ))}
    </>
);
