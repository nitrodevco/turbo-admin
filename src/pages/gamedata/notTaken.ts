import type { GamedataFileKind } from '#/api/bundles';

/** Why a gamedata file is not taken from an upload, and where its content comes from instead. */
export const NOT_TAKEN: Record<GamedataFileKind, string> = {
    furnidata: 'The hotel builds its furniture data from its definitions: Habbo\'s comes in from Sync & publish, and a definition is changed in the library.',
    productdata: 'The hotel builds its product data from the database: Habbo\'s comes in from Sync & publish, and a product is changed under Texts & variables.',
    figuredata: 'The hotel builds its figure data from the database: Habbo\'s comes in from Sync & publish, and clothing is changed in the library.',
    texts: 'The hotel builds its texts from the database: Habbo\'s come in from Sync & publish, and a text is changed under Texts & variables.',
    figuremap: 'The hotel reads Habbo\'s figure map when it syncs the clothing bundles; upload the clothing libraries themselves.',
    effectmap: 'The hotel reads Habbo\'s effect map when it syncs the effect bundles; upload the effect libraries themselves.',
    variables: 'A client config is looked at before anything changes: review it in the variables\' import.',
};
