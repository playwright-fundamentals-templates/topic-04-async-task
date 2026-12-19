import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { waitFor, withTimeout } from '../src/wait.ts';

function laterValue<T>(value: T, ms: number): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), ms);
  });
}

describe('withTimeout', { concurrency: 1 }, () => {
  it('returns the value of an operation that finishes in time', async () => {
    assert.equal(await withTimeout(laterValue('Eco news', 20), 200), 'Eco news');
    assert.equal(await withTimeout(Promise.resolve(7), 50), 7);
  });

  it('an already settled operation wins even against a 0 ms timer', async () => {
    assert.equal(await withTimeout(Promise.resolve('Eco news'), 0), 'Eco news');
  });

  it('rejects with a timeout message when the operation never settles', async () => {
    const pending = new Promise<string>(() => {});
    await assert.rejects(withTimeout(pending, 30), {
      message: 'Timed out after 30 ms',
    });
  });

  it("passes through the operation's own error", async () => {
    const operation = Promise.reject(new Error('Login required: profile'));
    operation.catch(() => {});
    await assert.rejects(withTimeout(operation, 40), {
      message: 'Login required: profile',
    });
  });

  it('does not leave a timer rejection after the operation has finished', async () => {
    const reasons: unknown[] = [];
    const onRejection = (reason: unknown) => {
      reasons.push(reason);
    };
    process.on('unhandledRejection', onRejection);
    try {
      assert.equal(await withTimeout(laterValue('Events', 20), 50), 'Events');
      await delay(80);
      assert.deepEqual(reasons, []);
    } finally {
      process.off('unhandledRejection', onRejection);
    }
  });
});

describe('waitFor', { concurrency: 1 }, () => {
  it('finishes at once when the check is already true', async () => {
    let calls = 0;
    await waitFor(async () => {
      calls += 1;
      return true;
    }, 200, 50);
    assert.equal(calls, 1);
  });

  it('waits until the check becomes true and pauses between attempts', async () => {
    let calls = 0;
    let ready = false;
    setTimeout(() => {
      ready = true;
    }, 70);

    await waitFor(
      async () => {
        calls += 1;
        return ready;
      },
      400,
      25,
    );

    assert.ok(calls >= 2, `expected several attempts, got ${calls}`);
    assert.ok(calls < 30, `the pause between attempts is too short, attempts: ${calls}`);
  });

  it('rejects when the time runs out', async () => {
    await assert.rejects(waitFor(async () => false, 40, 10), {
      message: 'Condition not met within 40 ms',
    });
  });

  it('rejects at once when no time is left', async () => {
    let calls = 0;
    await assert.rejects(
      waitFor(
        async () => {
          calls += 1;
          return false;
        },
        0,
        1000,
      ),
      { message: 'Condition not met within 0 ms' },
    );
    assert.equal(calls, 1);
  });
});
