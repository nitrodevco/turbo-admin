import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entryOf } from '../src/lib/panelVersion.ts';

test('a built page is known by the script it starts with', () => {
    assert.equal(entryOf('<head><script type="module" crossorigin src="/assets/index-BQ2f9aXx.js"></script></head>'), '/assets/index-BQ2f9aXx.js');
});

test('a web server\'s own page is no version of the panel', () => {
    assert.equal(entryOf('<html><body><h1>502 Bad Gateway</h1></body></html>'), null);
    assert.equal(entryOf('<script src="/other.js"></script>'), null);
});
