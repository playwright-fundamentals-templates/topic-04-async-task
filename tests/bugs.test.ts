import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { labelOf, lineCount, reportLines } from '../src/bugs.ts';

describe('missing await', { concurrency: 1 }, () => {
  it('labelOf returns the title of a public section', async () => {
    assert.equal(await labelOf('news'), 'Eco news');
    assert.equal(await labelOf('events'), 'Events');
    assert.equal(await labelOf('places'), 'Places');
    assert.equal(await labelOf('about'), 'About us');
  });

  it('labelOf returns unavailable when loading rejects', async () => {
    try {
      const title = await labelOf('profile');
      assert.equal(title, 'unavailable');
    } catch (error) {
      if (error instanceof assert.AssertionError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      assert.fail(
        `labelOf('profile') must return 'unavailable', but it rejected: ${message}`,
      );
    }
  });

  it('reportLines waits for every section and keeps the key order', async () => {
    const lines = [...(await reportLines(['events', 'news', 'about']))];
    assert.deepEqual(lines, [
      'events: Events',
      'news: Eco news',
      'about: About us',
    ]);
  });

  it('reportLines shows unavailable for a section that requires login', async () => {
    try {
      const lines = [...(await reportLines(['news', 'profile']))];
      assert.deepEqual(lines, ['news: Eco news', 'profile: unavailable']);
    } catch (error) {
      if (error instanceof assert.AssertionError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      assert.fail(
        `reportLines(['news', 'profile']) must return the title and unavailable, but it rejected: ${message}`,
      );
    }
  });

  it('reportLines returns an empty array for an empty list', async () => {
    assert.deepEqual(await reportLines([]), []);
  });

  it('lineCount waits for the report', async () => {
    assert.equal(await lineCount(['news', 'events']), 2);
    assert.equal(await lineCount(['news', 'profile', 'about']), 3);
    assert.equal(await lineCount([]), 0);
  });
});
