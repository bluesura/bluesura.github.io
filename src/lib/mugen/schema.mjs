import { z } from 'astro/zod';
import { versionIndex } from './versions.mjs';
import { lifebarTopics } from './lifebar.mjs';
import stateDef from '../../data/statedef.json' with { type: 'json' };

const id = z.string().min(1);
const strings = z.array(z.string());
export const environmentSchema = z.object({
  engine: id,
  runtime: z.array(id).optional(),
  compatibility_profile: z.array(id).optional(),
}).strict();
export const evidenceSchema = z.object({
  status: z.enum(['confirmed', 'probable', 'unverified', 'conflicting']),
  basis: z.array(z.enum(['official_document', 'official_history', 'runtime_test', 'community_documentation', 'reverse_engineering', 'source_code', 'cross_version_test', 'maintainer_report'])),
  comment: z.string().optional(),
  tested_on: z.array(id).optional(),
  source_refs: z.array(id).optional(),
}).strict().superRefine((value, ctx) => {
  if (value.status === 'confirmed' && !value.basis.length) {
    ctx.addIssue({ code: 'custom', path: ['basis'], message: 'Confirmed evidence requires a basis.' });
  }
  if (value.status === 'confirmed' && value.basis.some(b => !['runtime_test', 'cross_version_test', 'maintainer_report'].includes(b)) && !value.source_refs?.length) {
    ctx.addIssue({ code: 'custom', path: ['source_refs'], message: 'Confirmed documentary evidence requires source references.' });
  }
  if (value.status === 'confirmed' && value.basis.some(b => ['runtime_test', 'cross_version_test'].includes(b)) && !value.tested_on?.length) {
    ctx.addIssue({ code: 'custom', path: ['tested_on'], message: 'Confirmed runtime tests require tested build IDs.' });
  }
});
const contextual = { environment: environmentSchema.optional(), evidence: evidenceSchema.optional() };
const literalSchema = z.object({ kind: z.literal('literal'), value: z.union([z.string(), z.number().finite()]), display: z.string().optional(), ...contextual }).strict();
const semanticDefault = kind => z.object({ kind: z.literal(kind), display: z.string().min(1), ...contextual }).strict();
export const defaultSchema = z.array(z.union([literalSchema, ...['inherit', 'derived', 'required', 'none', 'unknown'].map(semanticDefault)])).min(1);
export const expressionPolicySchema = z.enum(['expression', 'constant_only', 'string_literal', 'special_syntax', 'unknown']);
const constraintSchema = z.object({
  kind: z.enum(['one_of', 'mutually_exclusive', 'requires', 'effective_when', 'alias']),
  parameters: z.array(id).min(1),
  description: z.string().optional(),
  ...contextual,
}).strict();
const noteShape = {
  kind: z.enum(['behavior', 'version_change', 'bug', 'warning', 'error', 'compatibility', 'undocumented', 'research', 'deprecated', 'limitation']),
  content: z.string().min(1),
  visibility: z.enum(['public', 'internal']).optional(),
  change: z.enum(['added', 'changed', 'fixed', 'removed', 'deprecated']).optional(),
  at: id.optional(), message: z.string().optional(), condition: z.string().optional(),
  // Explicit correspondence preserves unconverted legacy entries without rendering a migrated entry twice.
  legacy_index: z.number().int().nonnegative().optional(),
  ...contextual,
};
export const noteSchema = z.object(noteShape).strict().superRefine((value, ctx) => {
  if (value.kind === 'research' && value.visibility === 'public') ctx.addIssue({ code: 'custom', path: ['visibility'], message: 'Research is internal. Publish an edited behavior/bug/etc. note after review.' });
  if (value.kind === 'version_change' && !value.change) ctx.addIssue({ code: 'custom', path: ['change'], message: 'version_change requires change.' });
  if (value.kind !== 'version_change' && (value.change || value.at)) ctx.addIssue({ code: 'custom', message: 'change / at belong to version_change.' });
});
const notes = z.array(noteSchema);
const argumentSchema = z.object({
  name: id, type: strings, description: z.string().optional(),
  visibility: z.enum(['public', 'internal']).optional(),
  expression_policy: expressionPolicySchema.optional(),
  // For an incremental migration, retain legacy argument detail in the original parameter entry.
  legacy_index: z.number().int().nonnegative().optional(),
  parameter_type: z.string().optional(), ...contextual,
}).strict();
const variantSchema = z.object({
  environment: environmentSchema,
  evidence: evidenceSchema.optional(),
  parameter_type: z.enum(['required', 'optional', 'instead']).optional(),
  type: strings.optional(), return_type: strings.optional(),
  default: defaultSchema.optional(), description: z.string().optional(),
  possible_value: z.array(z.union([z.string(), strings])).optional(),
  expression_policy: expressionPolicySchema.optional(),
  syntax: strings.optional(),
  syntax_kind: z.enum(['nullary', 'function', 'old_style', 'special_form']).optional(),
  arguments: z.array(argumentSchema).optional(),
}).strict();
const additions = {
  ...contextual, expression_policy: expressionPolicySchema.optional(),
  constraints: z.array(constraintSchema).optional(),
  variants: z.array(variantSchema).optional(),
  notes: notes.optional(),
};
const legacyParameterDisplayField = z.enum(['default_value', 'min_value', 'max_value', 'possible_value']);
// Editorial overrides change only the public view. The retained legacy fields remain untouched.
const parameterDocumentationSchema = z.object({
  value: z.array(z.string().min(1)).min(1).optional(),
  type: z.array(z.string().min(1)).min(1).optional(),
  description: z.string().min(1).optional(),
  parameter_type: z.enum(['required', 'optional', 'instead']).optional(),
  possible_value: z.union([z.array(z.string().min(1)).min(1), z.array(z.array(z.string().min(1)).min(1)).min(1)]).optional(),
  hide_legacy: z.array(legacyParameterDisplayField).min(1).optional(),
  evidence: evidenceSchema.optional(),
}).strict().refine(value => value.value !== undefined || value.type !== undefined || value.description !== undefined || value.parameter_type !== undefined || value.possible_value !== undefined || value.hide_legacy !== undefined, {
  message: 'Parameter documentation requires a public label, type, description, requirement, candidate list or legacy display field to hide.',
});
const documentDocumentationSchema = z.object({
  description: z.string().min(1),
  page_category: z.string().min(1).optional(),
  syntax: z.array(z.string().min(1)).min(1).optional(),
  associated_state: z.array(z.string().min(1)).optional(),
  associated_trigger: z.array(z.string().min(1)).optional(),
  parameter_anchor_indices: z.record(z.string().min(1), z.number().int().nonnegative()).optional(),
  evidence: evidenceSchema.optional(),
}).strict();
export const parameterSchema = z.object({
  parameter: z.string(), type: strings.optional(), value: strings.optional(),
  visibility: z.enum(['public', 'internal']).optional(),
  parameter_type: z.string().optional(), default_value: strings.optional(),
  load_priority: strings.optional(),
  default: defaultSchema.optional(), load_priority_evidence: evidenceSchema.optional(),
  documentation: parameterDocumentationSchema.optional(),
  ...additions,
}).passthrough();
const quoteSchema = z.object({
  id: id.optional(), title: z.string(), url: z.string(),
  source_type: z.enum(['official_document', 'official_history', 'community_documentation', 'forum_or_log', 'personal_research', 'source_code', 'archive', 'other']).optional(),
  visibility: z.enum(['public', 'internal']).optional(),
}).passthrough();

// Each StateDef page keeps the original entries in place. Shared rows own the
// canonical defaults, ordering and editorial overrides, matched by CNS name.
const stateDefNames = z.array(parameterSchema.extend({
  parameter: id, default: defaultSchema, load_priority: z.array(id).min(1),
})).min(1).parse(stateDef).map(p => p.parameter);
if (new Set(stateDefNames).size !== stateDefNames.length) throw new Error('Duplicate shared StateDef parameter');

const lifebarExample = z.object({
  description: id, source: id, environment: environmentSchema,
  code: z.array(id.regex(/^[^\r\n<>;?]+$/)).min(2),
}).strict();
const lifebarSchema = z.object({
  title: id, group: id, description: z.string(), htm: z.string().optional(),
  page: z.object({
    title: id, subtitle: id, level: id, update: z.string(), category: strings,
    engine: z.literal('mugen').optional(), introduced_in: id.nullable().optional(),
  }).passthrough(),
  parameter: z.array(parameterSchema.extend({ value: strings, type: strings, description: z.string() })),
  sample_code: z.object({ code: strings }).passthrough().optional(),
  qanda: z.array(z.object({ q: id, a: id, visibility: z.enum(['public', 'internal']).optional() }).passthrough()).optional(),
  quote: z.array(quoteSchema), notes: notes.optional(),
  lifebar: z.object({
    kind: z.enum(['section', 'guide']), topic: z.enum(Object.keys(lifebarTopics)),
    summary: id, example: lifebarExample.optional(),
  }).strict().optional(),
}).passthrough().superRefine((doc, ctx) => {
  const issue = message => ctx.addIssue({ code: 'custom', path: ['lifebar'], message });
  if (!doc.lifebar && !doc.page.engine) return; // Original snapshots remain valid.
  if (!doc.lifebar || !doc.page.engine || doc.page.introduced_in === undefined) return issue('Incomplete Lifebar migration.');
  const { kind, topic, example } = doc.lifebar;
  const names = doc.parameter.map(p => p.parameter).filter(Boolean);
  if (new Set(names).size !== names.length) issue('Duplicate parameter anchor.');
  if (kind === 'section') {
    if (topic === 'guides' || !names.length || !example || !/^\[[a-z ]+\]$/i.test(doc.group)) issue('Missing fight.def section, parameters or example.');
    if (doc.parameter.some(p => !p.parameter.trim() || p.value.length !== p.type.length || !p.type.length)) issue('Invalid Lifebar parameter name or type list.');
  } else if (topic !== 'guides' || !doc.htm?.trim() || names.length) issue('Expected a guide body without section parameters.');
  if (!example) return;
  if (example.environment.engine !== doc.page.engine || !example.environment.runtime?.length ||
      !doc.quote.some(q => q.id === example.source && q.url && q.visibility !== 'internal')) issue('Invalid example environment or source.');
  const [header, ...lines] = example.code;
  if (kind === 'guide') {
    if (doc.title !== 'BeginAction' || !/^\[Begin Action \d+\]$/.test(header) ||
        lines.some(line => !/^\d+(?:,\s*-?\d+){4}$/.test(line))) issue('Invalid Begin Action example.');
  } else {
    if (header !== doc.group || lines.some(line => !/^[a-z]\w*(?:\.[a-z]\w*)*\s*=\s*[^,=\s]+(?:\s*,\s*[^,=\s]+)*$/i.test(line))) issue('Invalid or incomplete fight.def assignment.');
    const keys = lines.map(line => line.split('=')[0].trim().toLowerCase());
    if (new Set(keys).size !== keys.length) issue('Duplicate fight.def assignment.');
  }
});

export function createDocumentSchema(collection, registry) {
  const key = collection === 'state-controllers' ? 'state' : 'trigger';
  const schema = collection === 'lifebars' ? lifebarSchema : z.object({
    [key]: z.string(),
    parameter_set: z.literal('statedef').optional(),
    page: z.object({ engine: id.optional(), introduced_in: id.nullable().optional() }).passthrough(),
    parameter: z.array(parameterSchema).optional(),
    documentation: documentDocumentationSchema.optional(),
    images: z.array(z.object({ visibility: z.enum(['public', 'internal']).optional() }).passthrough()).optional(),
    sample_code: z.object({
      code: strings, description: id.optional(), visibility: z.enum(['public', 'internal']).optional(),
    }).passthrough().optional(),
    code_sample: z.array(z.object({ visibility: z.enum(['public', 'internal']).optional() }).passthrough()).optional(),
    qanda: z.array(z.object({
      q: z.string().optional(), a: z.string().optional(),
      c: z.string().optional(),
      r: z.array(quoteSchema).optional(),
      hide_legacy: z.array(z.enum(['c', 'r'])).optional(),
      visibility: z.enum(['public', 'internal']).optional(),
    }).passthrough()).optional(),
    quote: z.array(quoteSchema).optional(),
    return_type: strings.optional(),
    syntax_kind: z.enum(['nullary', 'function', 'old_style', 'special_form']).optional(),
    arguments: z.array(argumentSchema).optional(),
    ...additions,
  }).passthrough();
  return schema.superRefine((doc, ctx) => {
    const add = (path, message) => ctx.addIssue({ code: 'custom', path, message });
    if (doc.parameter_set === 'statedef') {
      if (collection !== 'state-controllers' || doc.category !== 'statetype' || !/^[SCALU]$/.test(doc.state)) {
        add(['parameter_set'], 'StateDef requires a State type S, C, A, L or U.');
      }
      const names = (doc.parameter ?? []).map(p => p.parameter);
      if (new Set(names).size !== names.length) add(['parameter'], 'Duplicate StateDef parameter.');
      for (const name of stateDefNames) if (!names.includes(name)) add(['parameter'], 'Missing legacy StateDef parameter: ' + name);
    }
    const index = versionIndex(registry);
    const sources = new Set();
    for (const [i, quote] of (doc.quote ?? []).entries()) if (quote.id) {
      if (sources.has(quote.id)) add(['quote', i, 'id'], `Duplicate source ID: ${quote.id}`);
      sources.add(quote.id);
    }
    const checkRef = (value, path, groups, engine) => {
      const target = index.get(value);
      if (!target || !groups.includes(target.group)) add(path, `Unknown or inappropriate version ID: ${value}`);
      else if (engine && target.engine !== engine) add(path, `Engine mismatch: ${value} is not ${engine}`);
    };
    if (doc.page.engine) checkRef(doc.page.engine, ['page', 'engine'], ['engines']);
    if (doc.page.introduced_in) checkRef(doc.page.introduced_in, ['page', 'introduced_in'], ['builds'], doc.page.engine);
    const walk = (value, path = [], inheritedEngine = doc.page.engine) => {
      if (!value || typeof value !== 'object') return;
      const engine = value.environment?.engine ?? inheritedEngine;
      if (value.environment) {
        const env = value.environment;
        checkRef(env.engine, [...path, 'environment', 'engine'], ['engines']);
        for (const [i, ref] of (env.runtime ?? []).entries()) checkRef(ref, [...path, 'environment', 'runtime', i], ['families', 'builds'], env.engine);
        for (const [i, ref] of (env.compatibility_profile ?? []).entries()) checkRef(ref, [...path, 'environment', 'compatibility_profile', i], ['compatibility_profiles'], env.engine);
      }
      for (const field of ['evidence', 'load_priority_evidence']) if (value[field]) {
        for (const [i, ref] of (value[field].source_refs ?? []).entries()) if (!sources.has(ref)) add([...path, field, 'source_refs', i], `Unknown source: ${ref}`);
        for (const [i, ref] of (value[field].tested_on ?? []).entries()) checkRef(ref, [...path, field, 'tested_on', i], ['builds'], engine);
      }
      if (value.kind === 'version_change' && value.at) checkRef(value.at, [...path, 'at'], ['builds'], engine);
      if (value.notes) {
        const used = new Set();
        for (const [i, note] of value.notes.entries()) if (note.legacy_index !== undefined) {
          if (!value.version?.[note.legacy_index]) add([...path, 'notes', i, 'legacy_index'], 'No corresponding legacy version entry.');
          if (used.has(note.legacy_index)) add([...path, 'notes', i, 'legacy_index'], 'Legacy entry mapped more than once.');
          used.add(note.legacy_index);
        }
      }
      if (value.arguments) {
        const used = new Set();
        for (const [i, argument] of value.arguments.entries()) if (argument.legacy_index !== undefined) {
          if (!value.parameter?.[argument.legacy_index]) add([...path, 'arguments', i, 'legacy_index'], 'No corresponding legacy parameter.');
          if (used.has(argument.legacy_index)) add([...path, 'arguments', i, 'legacy_index'], 'Legacy argument mapped more than once.');
          used.add(argument.legacy_index);
        }
      }
      if (value.constraints) {
        const names = new Set((doc.parameter ?? []).map(p => p.parameter));
        for (const [i, c] of value.constraints.entries()) for (const [j, name] of c.parameters.entries()) if (!names.has(name)) add([...path, 'constraints', i, 'parameters', j], `Unknown parameter: ${name}`);
      }
      for (const [key, child] of Object.entries(value)) {
        if (Array.isArray(child)) child.forEach((item, i) => walk(item, [...path, key, i], engine));
        else if (child && typeof child === 'object') walk(child, [...path, key], engine);
      }
    };
    walk(doc);
  });
}
