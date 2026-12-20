import { effectiveParameters, effectiveArguments } from './parameters.mjs';

// Publication is an editorial decision, independent of evidence status.
export const isPublicNote = note => note.kind !== 'research' && note.visibility !== 'internal';
export const publicNotes = content => effectiveNotes(content).filter(isPublicNote);
export const effectiveDescription = content => content.documentation?.description ?? content.description;
export const effectiveSyntax = content => content.documentation?.syntax ?? content.syntax;
export const effectiveAssociatedStates = content => content.documentation?.associated_state ?? content.associated_state;
export const effectiveAssociatedTriggers = content => content.documentation?.associated_trigger ?? content.associated_trigger;
export const effectivePageCategory = content => content.documentation?.page_category ?? content.page?.category?.[1];
export const publicImages = content => (content.images ?? []).filter(image => image.visibility !== 'internal');
export const publicCodeSamples = content => (content.code_sample ?? []).filter(sample => sample.visibility !== 'internal');
export const hasCode = sample => sample.code?.some(line => line.trim());
// Visibility and the presence of displayable content are independent.
export const displaySamples = content => publicCodeSamples(content).filter(sample =>
  hasCode(sample) || sample.description?.trim() || Object.values(sample.media ?? {}).some(items => items?.length));
export const publicQandA = content => (content.qanda ?? []).filter(item => item.visibility !== 'internal');
export const publicQuotes = content => (content.quote ?? []).filter(item => item.visibility !== 'internal');
// The legacy template was never displayed. Publish only explicitly reviewed examples.
export const publicTemplate = content => content.sample_code?.visibility === 'public' ? content.sample_code.code : [];
export function questionExtras(item) {
  const hidden = field => item.visibility === 'internal' || item.hide_legacy?.includes(field);
  return {
    comment: hidden('c') ? undefined : item.c,
    references: hidden('r') ? [] : (item.r ?? []).filter(ref => ref.visibility !== 'internal'),
  };
}

export function effectiveNotes(content) {
  const notes = content.notes ?? [];
  const mapped = new Map(notes.filter(note => note.legacy_index !== undefined).map(note => [note.legacy_index, note]));
  const legacy = (content.version ?? []).map((entry, index) => {
    const note = mapped.get(index);
    return note ? { ...note, legacy: entry } : { content: entry.content, legacy: entry };
  });
  return [...legacy, ...notes.filter(note => note.legacy_index === undefined)];
}
export function normalizeDocument(content, common = []) {
  const { documentation, ...fields } = content;
  const pageCategory = effectivePageCategory(content);
  const page = documentation?.page_category
    ? { ...fields.page, category: [...(fields.page?.category ?? []).slice(0, 1), pageCategory] }
    : fields.page;
  return {
    ...fields,
    ...(fields.page !== undefined ? { page } : {}),
    description: effectiveDescription(content),
    ...(effectiveSyntax(content) !== undefined ? { syntax: effectiveSyntax(content) } : {}),
    ...(effectiveAssociatedStates(content) !== undefined ? { associated_state: effectiveAssociatedStates(content) } : {}),
    ...(effectiveAssociatedTriggers(content) !== undefined ? { associated_trigger: effectiveAssociatedTriggers(content) } : {}),
    ...(content.images !== undefined ? { images: publicImages(content) } : {}),
    ...(content.code_sample !== undefined ? { code_sample: publicCodeSamples(content) } : {}),
    ...(content.qanda !== undefined ? { qanda: publicQandA(content) } : {}),
    ...(content.quote !== undefined ? { quote: publicQuotes(content) } : {}),
    parameter: content.category === 'trigger' ? effectiveArguments(content) : effectiveParameters(content, common),
    resolvedNotes: effectiveNotes(content),
  };
}
