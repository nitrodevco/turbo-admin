import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deployedOf, publishingOf } from '../src/pages/client/publishing.ts';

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

test('the newest commit is live once the build made of it is', () => {
    const repository = { headCommit: '9b51c387d15a5b2a62e85da6e60fcb6b29754c11' };
    const built = { live: true, source: 'repository', build: '9b51c387d15a' };

    assert.equal(deployedOf({ repository, releases: [built] }), true);
    assert.equal(deployedOf({ repository, releases: [{ ...built, live: false }] }), false);
    assert.equal(deployedOf({ repository, releases: [{ ...built, build: '0123456789ab' }] }), false);
    assert.equal(deployedOf({ repository: { headCommit: null }, releases: [built] }), false);
    assert.equal(deployedOf({ repository: null, releases: [built] }), false);
});
