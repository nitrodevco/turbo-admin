import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publishingOf } from '../src/pages/client/publishing.ts';

const target = {};

test('the hotel publishes its live release itself, also where a hook has another client built', () => {
    assert.equal(publishingOf({ releases: [{ live: false }, { live: true }], targets: [target], hookConfigured: false }), 'targets');
    assert.equal(publishingOf({ releases: [{ live: true }], targets: [target], hookConfigured: true }), 'targets');
});

test('with no live release, or nowhere to put it, the hook has the client built', () => {
    assert.equal(publishingOf({ releases: [{ live: false }], targets: [target], hookConfigured: true }), 'hook');
    assert.equal(publishingOf({ releases: [{ live: true }], targets: [], hookConfigured: true }), 'hook');
});

test('with neither, somebody else publishes a client', () => {
    assert.equal(publishingOf({ releases: [], targets: [], hookConfigured: false }), 'none');
});
