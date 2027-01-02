import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importTo, namesFor, pathIn } from '../src/lib/importTo.ts';
import { addedTo, clothingFormOf, clothingProblem, isOutOfReach, pairUp, piecesOf, withPiece } from '../src/pages/import/clothing.ts';
import { runImport } from '../src/pages/import/install.ts';
import { recognise } from '../src/pages/import/recognise.ts';

const part = (type, number, color, isNew = false) => ({ type, number, color, isNew });
const shirt = (name, gender, over = {}) => ({
    name, kind: 'ch', gender, parts: [part('ch', 900, 1), part('ls', 900, 1), part('ch', 901, 2)], lost: [], pieces: [], picture: null, layers: [], ...over,
});

test('a zip with a pack.json at its top, or in the folder it was zipped from, is a pack', () => {
    assert.deepEqual(recognise(['pack.json', 'content/notes.json'], null), { type: 'pack' });
    assert.deepEqual(recognise(['summer/pack.json'], null), { type: 'pack' });
    assert.equal(recognise(['a/b/pack.json', 'lamp.json'], null), null);
});

test('a catalog capture and a reward track capture are told by what they hold', () => {
    const catalog = { normalIndex: {}, pages: [] };
    const tracks = [{ id: 'summer' }];

    assert.deepEqual(recognise(null, catalog), { type: 'catalog', capture: catalog });
    assert.deepEqual(recognise(null, { bcIndex: {} }), { type: 'catalog', capture: { bcIndex: {} } });
    assert.deepEqual(recognise(null, { tracks }).capture.tracks, tracks);
    assert.deepEqual(recognise(null, { rewardTracks: { tracks } }).capture.tracks, tracks);
    assert.equal(recognise(null, { palettes: [] }), null);
    assert.equal(recognise(null, null), null);
});

test('a room\'s file is told by what it says it is', () => {
    const room = { format: 'turbo-room-copy', version: 1, room: {} };

    assert.deepEqual(recognise(null, room), { type: 'room', copy: room });
    assert.equal(recognise(null, { format: 'another' }), null);
});

test('a picture is kept under the name the client asks for', () => {
    assert.equal(pathIn('c_images/album1584/', 'ABC.png'), 'c_images/album1584/ABC.gif');
    assert.equal(pathIn('c_images/catalogue/', 'my header.gif'), 'c_images/catalogue/my_header.gif');
    assert.equal(pathIn('c_images/catalogue/', 'icon_12.png'), 'c_images/catalogue/icon_12.png');
    assert.equal(pathIn('c_images/web_promo/', 'summer.png'), 'c_images/web_promo/summer.png');
});

test('what the page was opened for names the first file it can be, once', () => {
    const files = ['notes.zip', 'chair.swf', 'sofa.swf'];

    assert.deepEqual(namesFor('throne', files), { names: [null, 'throne', null], left: null });
    assert.deepEqual(namesFor('c_images/album1584/ABC.gif', files), { names: [null, null, null], left: 'c_images/album1584/ABC.gif' });
    assert.deepEqual(namesFor('sounds/hit.mp3', ['cover.png', 'new.mp3']), { names: [null, 'sounds/hit.mp3'], left: null });
    assert.deepEqual(namesFor(null, files), { names: [null, null, null], left: null });
});

test('a folder the page was opened for takes every picture', () => {
    const { names, left } = namesFor('c_images/web_promo/', ['a.png', 'chair.swf', 'b.gif']);

    assert.deepEqual(names, ['c_images/web_promo/a.png', null, 'c_images/web_promo/b.gif']);
    assert.equal(left, 'c_images/web_promo/');
    assert.equal(importTo(left), '/import?to=c_images%2Fweb_promo%2F');
    assert.equal(importTo(), '/import');
});

test('the men\'s and the women\'s file of a piece share a form, whichever came first', () => {
    assert.deepEqual(
        pairUp(['jacket_F_neon', 'hat_U_star', 'jacket_M_neon', 'jacket_M_plain'], x => x),
        [['jacket_M_neon', 'jacket_F_neon'], ['hat_U_star'], ['jacket_M_plain']],
    );
});

test('a pair makes a piece for men and one for women, filled in once', () => {
    const bundles = [shirt('shirt_M_neon', 'M'), shirt('shirt_F_neon', 'F')];
    const form = clothingFormOf(bundles);

    form.pieces[0].access = 'club';
    form.pieces[0].layers = [{ at: 1, color: 0 }, { at: 0, color: 1 }];

    const pieces = piecesOf(form, bundles);

    assert.deepEqual(pieces.map(x => [x.bundle, x.gender, x.club, x.owned]), [['shirt_M_neon', 'M', 1, false], ['shirt_F_neon', 'F', 1, false]]);
    // In the order staff put the layers in, each part of a layer in its colour.
    assert.deepEqual(pieces[0].parts, [{ type: 'ch', number: 901, color: 0 }, { type: 'ch', number: 900, color: 1 }, { type: 'ls', number: 900, color: 1 }]);
});

test('a file of two pieces gives each the layers staff leave it', () => {
    const bundles = [shirt('shirt_U_two', 'U')];
    const form = withPiece(clothingFormOf(bundles));

    form.pieces[0].layers = [{ at: 0, color: 1 }];
    form.pieces[1].layers = [{ at: 1, color: 1 }];
    assert.deepEqual(piecesOf(form, bundles).map(x => x.parts.map(y => y.number)), [[900, 900], [901]]);

    form.pieces[1].layers = [];
    assert.match(clothingProblem(form), /layer/);
});

test('a piece waits for its kind, and one only its owner may wear says when nothing gives it', () => {
    const form = clothingFormOf([shirt('thing', 'U', { kind: null })]);

    assert.match(clothingProblem(form), /kind/);
    form.pieces[0].kind = 'ch';
    assert.equal(clothingProblem(form), null);
    assert.equal(isOutOfReach(form), false);
    form.pieces[0].access = 'owned';
    assert.equal(isOutOfReach(form), true);
    form.giver = { from: 'hotel', id: 5, name: 'hanger' };
    assert.equal(isOutOfReach(form), false);
});

test('only what a newer file adds goes to the piece staff pick', () => {
    const added = addedTo(20000, shirt('shirt_U_neon', 'U', { parts: [part('ch', 900, 1), part('ch', 902, 2, true)] }));

    assert.equal(added.pieceId, 20000);
    assert.deepEqual(added.parts, [{ type: 'ch', number: 902, color: 2 }]);
});

/** The server as an import calls it: what was called, in order; `fails` are the calls that are refused. */
const server = (fails = {}) => {
    const log = [];
    const call = (name, answer) => async (...args) => {
        log.push([name, ...args.filter(x => typeof x !== 'object' || x === null)]);

        if (fails[name]?.(...args))
            throw new Error(`${name} failed`);

        return answer;
    };

    return {
        log,
        calls: {
            keepBundle: call('keepBundle'),
            keepFile: call('keepFile'),
            makeFurniture: call('makeFurniture', { ids: [50001], definition: { className: 'hanger' } }),
            makeClothing: call('makeClothing', [20000]),
            importBubbles: call('importBubbles', 'Took in 2 chat bubbles.'),
            buildRoom: call('buildRoom', { roomId: 12, name: 'Cafe', plan: { missing: [{ name: 'lamp', count: 2 }] } }),
            installPack: call('installPack', { ok: true, message: 'Installed Summer 1.0.0.', report: { sections: fails.section ? [{ title: 'Notes', error: 'gone' }] : [] } }),
            importTracks: call('importTracks', 'Imported summer.'),
            importCatalog: call('importCatalog', 'Imported.'),
        },
    };
};

const outcomes = () => {
    const of = {};

    return { of, tell: (item, outcome) => (of[item] = { ...of[item], ...outcome }) };
};

const file = {};
const bundle = (item, over = {}) => ({ type: 'bundle', item, file, name: `bundle${item}`, replaceHabbo: false, kept: false, furniture: null, ...over });
const clothing = (items, giver = null) => ({ type: 'clothing', items, pieces: [], giver });

test('everything is installed after what it depends on, whatever order it was dropped in', async () => {
    const { log, calls } = server();
    const { of, tell } = outcomes();

    await runImport([
        { type: 'catalog', item: 1, capture: {}, options: {} },
        { type: 'room', item: 7, request: {} },
        { type: 'bubbles', item: 8, file },
        { type: 'tracks', item: 2, capture: {}, only: null },
        { type: 'pack', item: 3, file, options: {} },
        clothing([5], { from: 'import', item: 6 }),
        { type: 'file', item: 4, file, path: 'c_images/album1584/ABC.gif', replaceHabbo: false },
        bundle(5),
        bundle(6, { furniture: {} }),
    ], calls, tell);

    assert.deepEqual(log.map(x => x[0]), ['keepBundle', 'keepBundle', 'makeFurniture', 'keepFile', 'importBubbles', 'makeClothing', 'installPack', 'buildRoom', 'importTracks', 'importCatalog']);
    // The furni made in the same go gives the piece.
    assert.deepEqual(log.find(x => x[0] === 'makeClothing'), ['makeClothing', 50001]);
    assert.deepEqual(Object.values(of).map(x => [!!x.done, x.error]), Array.from({ length: 8 }, () => [true, undefined]));
    assert.equal(of[7].done, 'Built Cafe, room 12. 2 furni this hotel doesn\'t have were left out.');
    assert.equal(of[7].built.roomId, 12);
});

test('a file that fails keeps back only what depends on it', async () => {
    const { log, calls } = server({ keepBundle: (_, name) => name === 'bundle1' });
    const { of, tell } = outcomes();

    await runImport([bundle(1), clothing([1]), bundle(2), clothing([2]), { type: 'pack', item: 3, file, options: {} }], calls, tell);

    assert.equal(of[1].error.message, 'keepBundle failed');
    assert.equal(of[1].done, undefined);
    assert.match(of[2].done, /20000/);
    assert.equal(of[3].done, 'Installed Summer 1.0.0.');
    assert.equal(log.filter(x => x[0] === 'makeClothing').length, 1);
});

test('another try makes nothing twice', async () => {
    const { log, calls } = server();
    const { of, tell } = outcomes();
    const made = new Map([[1, { ids: [50009], definition: { className: 'hanger' } }]]);

    await runImport([bundle(1, { kept: true, furniture: {} }), bundle(2, { kept: true }), clothing([2], { from: 'import', item: 1 })], calls, tell, made);

    assert.deepEqual(log, [['makeClothing', 50009]]);
    assert.ok(of[1].done && of[2].done);
});

test('a pack with a section that failed is not done', async () => {
    const { calls } = server({ section: true });
    const { of, tell } = outcomes();

    await runImport([{ type: 'pack', item: 1, file, options: {} }], calls, tell);

    assert.match(of[1].error.message, /Notes: gone/);
    assert.equal(of[1].done, undefined);
});
