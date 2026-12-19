// Find and fix the missing awaits. The task is in README.md.
// Do not rename the functions.
// Run: npm run bugs

import { pathToFileURL } from 'node:url';
import { sectionCatalog } from './catalog.ts';
import type { SectionKey } from './catalog.ts';

export async function labelOf(key: SectionKey): Promise<string> {
  try {
    return sectionCatalog.load(key, 20);
  } catch {
    return 'unavailable';
  }
}

export async function reportLines(keys: SectionKey[]): Promise<string[]> {
  const lines: string[] = [];
  keys.forEach(async (key) => {
    lines.push(`${key}: ${await labelOf(key)}`);
  });
  return lines;
}

export async function lineCount(keys: SectionKey[]): Promise<number> {
  const lines: string[] | Promise<string[]> = reportLines(keys);
  return Array.isArray(lines) ? lines.length : 0;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function showBugs(): Promise<void> {
  console.log('news:', await labelOf('news'));

  let profile = '';
  try {
    profile = await labelOf('profile');
    console.log('profile:', profile);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log('profile failed:', message);
  }

  const lines = await reportLines(['news', 'events']);
  const snapshot = [...lines];
  const count = await lineCount(['news', 'events']);
  console.log('lines now:', snapshot);
  console.log('count:', count);
  await wait(80);
  console.log('lines later:', lines);

  const ready =
    profile === 'unavailable' &&
    snapshot.join(' | ') === 'news: Eco news | events: Events' &&
    count === 2;
  if (!ready) {
    console.log('expected profile: unavailable');
    console.log('expected lines now: news: Eco news | events: Events');
    console.log('expected count: 2');
    process.exitCode = 1;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  await showBugs();
}
