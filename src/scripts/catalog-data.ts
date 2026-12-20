import type { groups } from '../lib/mugen/catalog.mjs';

export type Entry = {
  kind: keyof typeof groups;
  name: string;
  url: string;
  purpose: string;
  parameter?: string;
};

// Search and the three lists share a single request for public metadata.
export const catalog: Promise<Entry[]> = fetch('/MUGEN/document/catalog.json')
  .then(response => response.json());
