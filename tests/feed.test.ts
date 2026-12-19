import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sectionCatalog } from '../src/catalog.ts';
import { SectionFeed, type SectionLoader } from '../src/feed.ts';
import type { SectionKey } from '../src/catalog.ts';

interface ControlledLoads {
  load: SectionLoader;
  started: () => SectionKey[];
  succeed: (index: number) => void;
}

function createControlled(): ControlledLoads {
  const boxes: Array<{
    key: SectionKey;
    resolve: (title: string) => void;
    reject: (error: Error) => void;
  }> = [];

  const load: SectionLoader = (key) => {
    return new Promise((resolve, reject) => {
      boxes.push({ key, resolve, reject });
    });
  };

  return {
    load,
    started: () => boxes.map((box) => box.key),
    succeed(index: number) {
      const box = boxes[index];
      if (box === undefined) {
        throw new Error(`No load at index ${index}`);
      }
      const section = sectionCatalog.get(box.key);
      if (section.requiresLogin) {
        box.reject(new Error(`Login required: ${box.key}`));
      } else {
        box.resolve(section.title);
      }
    },
  };
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

async function settleOrThrow(pending: Promise<unknown>): Promise<void> {
  let rejected = false;
  let reason: unknown;
  pending.catch((error: unknown) => {
    rejected = true;
    reason = error;
  });
  await Promise.resolve();
  await Promise.resolve();
  if (rejected) {
    throw reason;
  }
}

describe('SectionFeed', { concurrency: 1 }, () => {
  it('loads nothing for an empty list', async () => {
    let calls = 0;
    const load: SectionLoader = () => {
      calls += 1;
      return Promise.resolve('unused');
    };
    const feed = new SectionFeed(15, load);

    assert.deepEqual(await feed.loadOneByOne([]), []);
    assert.deepEqual(await feed.loadTogether([]), []);
    assert.deepEqual(await feed.loadReport([]), []);
    assert.equal(calls, 0);
  });

  it('loadOneByOne returns cards in key order', async () => {
    const loads = createControlled();
    const feed = new SectionFeed(25, loads.load);
    const pending = feed.loadOneByOne(['events', 'news']);
    await settleOrThrow(pending);

    assert.deepEqual(loads.started(), ['events']);
    loads.succeed(0);
    await flush();
    assert.deepEqual(loads.started(), ['events', 'news']);
    loads.succeed(1);

    assert.deepEqual(await pending, [
      { key: 'events', title: 'Events' },
      { key: 'news', title: 'Eco news' },
    ]);
  });

  it('loadOneByOne starts the next section only after the previous one finishes', async () => {
    const loads = createControlled();
    const feed = new SectionFeed(25, loads.load);
    const pending = feed.loadOneByOne(['news', 'events', 'places']);
    await settleOrThrow(pending);

    assert.deepEqual(loads.started(), ['news']);
    loads.succeed(0);
    await flush();
    assert.deepEqual(loads.started(), ['news', 'events']);
    loads.succeed(1);
    await flush();
    assert.deepEqual(loads.started(), ['news', 'events', 'places']);
    loads.succeed(2);

    assert.deepEqual(await pending, [
      { key: 'news', title: 'Eco news' },
      { key: 'events', title: 'Events' },
      { key: 'places', title: 'Places' },
    ]);
  });

  it('loadOneByOne stops on rejection and does not start the next section', async () => {
    const loads = createControlled();
    const feed = new SectionFeed(25, loads.load);
    const pending = feed.loadOneByOne(['news', 'profile', 'events']);
    await settleOrThrow(pending);

    assert.deepEqual(loads.started(), ['news']);
    loads.succeed(0);
    await flush();
    assert.deepEqual(loads.started(), ['news', 'profile']);
    loads.succeed(1);

    await assert.rejects(pending, { message: 'Login required: profile' });
    assert.deepEqual(loads.started(), ['news', 'profile']);
  });

  it('loadOneByOne repeats a section once for each time it appears', async () => {
    const loads = createControlled();
    const feed = new SectionFeed(25, loads.load);
    const pending = feed.loadOneByOne(['news', 'news']);
    await settleOrThrow(pending);

    assert.deepEqual(loads.started(), ['news']);
    loads.succeed(0);
    await flush();
    assert.deepEqual(loads.started(), ['news', 'news']);
    loads.succeed(1);

    assert.deepEqual(await pending, [
      { key: 'news', title: 'Eco news' },
      { key: 'news', title: 'Eco news' },
    ]);
  });

  it('loadTogether starts every section at once and keeps key order', async () => {
    const loads = createControlled();
    const feed = new SectionFeed(25, loads.load);
    const pending = feed.loadTogether(['news', 'events', 'places']);
    await settleOrThrow(pending);

    assert.deepEqual(loads.started(), ['news', 'events', 'places']);
    loads.succeed(2);
    loads.succeed(0);
    loads.succeed(1);

    assert.deepEqual(await pending, [
      { key: 'news', title: 'Eco news' },
      { key: 'events', title: 'Events' },
      { key: 'places', title: 'Places' },
    ]);
  });

  it('loadTogether rejects with the same error as the load', async () => {
    const loads = createControlled();
    const feed = new SectionFeed(25, loads.load);
    const pending = feed.loadTogether(['news', 'profile', 'events']);
    await settleOrThrow(pending);

    assert.deepEqual(loads.started(), ['news', 'profile', 'events']);
    loads.succeed(0);
    loads.succeed(1);
    loads.succeed(2);

    await assert.rejects(pending, { message: 'Login required: profile' });
  });

  it('loadReport keeps every section and turns a rejection into unavailable', async () => {
    const loads = createControlled();
    const feed = new SectionFeed(25, loads.load);
    const pending = feed.loadReport(['news', 'profile', 'events']);
    await settleOrThrow(pending);

    assert.deepEqual(loads.started(), ['news', 'profile', 'events']);
    loads.succeed(1);
    loads.succeed(2);
    loads.succeed(0);

    assert.deepEqual(await pending, [
      { key: 'news', title: 'Eco news' },
      { key: 'profile', title: 'unavailable' },
      { key: 'events', title: 'Events' },
    ]);
  });

  it('passes delayMs to the load function', async () => {
    const seen: number[] = [];
    const load: SectionLoader = (key, ms) => {
      seen.push(ms);
      return Promise.resolve(sectionCatalog.get(key).title);
    };
    const feed = new SectionFeed(40, load);

    assert.deepEqual(await feed.loadTogether(['about', 'places']), [
      { key: 'about', title: 'About us' },
      { key: 'places', title: 'Places' },
    ]);
    assert.deepEqual(seen, [40, 40]);
  });

  it('two objects keep their own delay', async () => {
    const slowSeen: number[] = [];
    const fastSeen: number[] = [];
    const slowLoad: SectionLoader = (_key, ms) => {
      slowSeen.push(ms);
      return Promise.resolve('Eco news');
    };
    const fastLoad: SectionLoader = (_key, ms) => {
      fastSeen.push(ms);
      return Promise.resolve('Events');
    };
    const slow = new SectionFeed(80, slowLoad);
    const fast = new SectionFeed(5, fastLoad);

    assert.deepEqual(await slow.loadOneByOne(['news']), [{ key: 'news', title: 'Eco news' }]);
    assert.deepEqual(await fast.loadOneByOne(['events']), [{ key: 'events', title: 'Events' }]);
    assert.deepEqual(slowSeen, [80]);
    assert.deepEqual(fastSeen, [5]);
  });
});
