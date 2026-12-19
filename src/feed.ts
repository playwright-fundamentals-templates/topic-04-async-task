// Implement the class methods. The task is in README.md.
// Do not rename the type, the interface, the class, or the methods.

import type { SectionKey } from './catalog.ts';

export interface FeedCard {
  key: SectionKey;
  title: string;
}

export type SectionLoader = (key: SectionKey, ms: number) => Promise<string>;

export class SectionFeed {
  private readonly delayMs: number;
  private readonly load: SectionLoader;

  constructor(delayMs: number, load: SectionLoader) {
    this.delayMs = delayMs;
    this.load = load;
  }

  async loadOneByOne(keys: SectionKey[]): Promise<FeedCard[]> {
    throw new Error('Not implemented');
  }

  async loadTogether(keys: SectionKey[]): Promise<FeedCard[]> {
    throw new Error('Not implemented');
  }

  async loadReport(keys: SectionKey[]): Promise<FeedCard[]> {
    throw new Error('Not implemented');
  }
}
