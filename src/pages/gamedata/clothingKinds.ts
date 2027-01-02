/** What each of Habbo's kinds of clothing is, as the avatar editor groups them. */
export const KIND_LABELS: Record<string, string> = {
    hr: 'Hair',
    hd: 'Face & skin',
    ch: 'Shirts',
    lg: 'Trousers',
    sh: 'Shoes',
    ha: 'Hats',
    he: 'Hair accessories',
    ea: 'Glasses',
    fa: 'Face accessories',
    ca: 'Chest accessories',
    wa: 'Belts',
    cc: 'Jackets',
    cp: 'Chest prints',
};

export const labelOf = (type: string) => KIND_LABELS[type] ?? type.toUpperCase();

export const GENDERS = [ { value: 'U', label: 'Anyone' }, { value: 'M', label: 'Men' }, { value: 'F', label: 'Women' } ];
