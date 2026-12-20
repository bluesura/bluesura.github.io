import { getCollection } from 'astro:content';
import { catalogEntry } from '../../../lib/mugen/catalog.mjs';
import ignoreHitPause from '../../../data/common/IgnoreHitPause.json';
import persistent from '../../../data/common/Persistent.json';

export async function GET() {
  const collections = await Promise.all([getCollection('state-controllers'), getCollection('triggers'), getCollection('lifebars')]);
  const catalog = collections.flatMap(entries => entries
    .map(entry => catalogEntry(entry, [ignoreHitPause, persistent]))
    .sort((a, b) => a.name.localeCompare(b.name, 'en')));
  return Response.json(catalog);
}
