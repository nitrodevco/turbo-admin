import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bundleOfPicture, bundleOfTemplate, librariesOf, WINDOW_MANAGER } from '../src/lib/bundleNames.ts';

const LIBRARIES = librariesOf(['habbo-toolbar-com/purse_xml', 'habbo-toolbar-com/toolbar_xml', 'habbo-catalog-com/layout_default_xml', 'mytheme/windows/welcome', 'wired-setup']);

test('the libraries are the game windows\' own and the window manager\'s, never a theme\'s windows or a frame', () => {
    assert.deepEqual([...LIBRARIES].sort(), ['habbo-catalog-com', 'habbo-toolbar-com', WINDOW_MANAGER].sort());
});

test('a template\'s pictures are in its library\'s bundle; a theme\'s own window and a frame draw from the window manager\'s', () => {
    assert.equal(bundleOfTemplate('habbo-toolbar-com/purse_xml'), 'habbo-toolbar-com');
    assert.equal(bundleOfTemplate('mytheme/windows/welcome'), WINDOW_MANAGER);
    assert.equal(bundleOfTemplate('wired-setup'), WINDOW_MANAGER);
});

test('a bitmap\'s name says its bundle, the longest library it starts with', () => {
    assert.equal(bundleOfPicture('habbo-toolbar-com-purse_icon', LIBRARIES), 'habbo-toolbar-com');
    assert.equal(bundleOfPicture('habbo-window-manager-com-icon_close', LIBRARIES), WINDOW_MANAGER);
    assert.equal(bundleOfPicture('habbo-toolbar-com-x', [...LIBRARIES, 'habbo-toolbar']), 'habbo-toolbar-com');
});

test('a theme\'s file, an address or a client variable is no bundle\'s bitmap: it is bound, not named', () => {
    for (const value of ['styles/icon.png', 'icon.png', 'https://example.com/habbo-toolbar-com-x.png', '${image.library.url}habbo-toolbar-com-x.png', 'habbo-toolbar-com', 'other-library-icon', ''])
        assert.equal(bundleOfPicture(value, LIBRARIES), null, value);
});
