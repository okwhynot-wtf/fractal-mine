import test from 'node:test';
import assert from 'node:assert/strict';
import { mine, mutateForMining, miningGeometryKey, MINING_EVALUATION, MINING_LIMITS } from '../src/mine/search.js';
import { createSearchWorkerHandler } from '../src/mine/search-worker.js';
import { makeExperiment } from '../src/discovery/experiments.js';
import { evaluateConfig } from '../src/discovery/novelty.js';
import { scaffoldSurvey, validateScaffold } from '../src/engine/scaffold.js';

const clone = value => JSON.parse(JSON.stringify(value));
const rawParent = () => ({ id: 'user-loop', name: 'Imported loop', constructionMode: 'condensation',
  components: [{ id: 'a', seed: { type: 'circle' } }],
  rules: [{ id: 'child', from: 'a', to: 'a', matrix: [.4, 0, 0, 0, .4, 0, 0, 0, .4], translation: [.3, 0, 0] }],
  initial: [{ type: 'a' }], notes: 'A user-entered note.' });
function assertFiniteNumbers(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value));
  else if (Array.isArray(value)) value.forEach(assertFiniteNumbers);
  else if (value && typeof value === 'object') Object.values(value).forEach(assertFiniteNumbers);
}

test('mining is reproducible, bounded, contractive, diverse, and keeps parent lineage', () => {
  const parent = makeExperiment('mutual-pair'), original = clone(parent), options = { parents: [parent], seed: 42, rounds: 2, population: 6 };
  const result = mine(options), again = mine(options);
  assert.deepEqual(result, again); assert.deepEqual(parent, original);
  assert.equal(result.metadata.failures.length, 0); assert.equal(result.metadata.attemptedOffspring, 12);
  assert.equal(result.metadata.counts.parentEvaluations, 1); assert.equal(result.metadata.counts.offspringEvaluations, 12);
  assert.equal(result.candidates.length, 12); assert.equal(new Set(result.candidates.map(r => miningGeometryKey(r.config))).size, 12);
  const known = new Set([parent.id, ...result.metadata.lineage.map(r => r.id)]);
  for (const record of result.candidates) {
    assert.ok(record.metrics.analysis.contractive); assert.equal(record.metrics.generation.truncated, false);
    assert.equal(record.provenance.rootParent, parent.id); assert.ok(known.has(record.provenance.parent));
    assert.equal(record.novelty.historicalNoveltyProven, false); assertFiniteNumbers(record.config);
  }
  assert.ok(result.metadata.lineage.some(r => r.parent.startsWith('MINE-')));
});

test('raw imported configurations without parameters remain finite and inherit actual maps', () => {
  const parent = rawParent(); parent.provenProperties = { pathConnected: true }; parent.source = { exactConstruction: 'stale' };
  const result = mine({ parents: [parent], seed: 7, rounds: 1, population: 8 });
  assert.equal(result.metadata.failures.length, 0); assert.ok(result.candidates.length > 0);
  for (const record of result.candidates) {
    assert.equal(record.config.grammarMutated, true); assertFiniteNumbers(record.config);
    assert.equal(record.config.provenProperties, undefined); assert.equal(record.config.source, undefined);
    assert.ok(Array.isArray(record.config.notes)); assert.equal(record.config.symmetry.status, 'not certified');
  }
});

test('roll mutation preserves port connectivity while generic mutation strips stale scaffold claims', () => {
  const config = scaffoldSurvey()[0], parent = { id: config.id, config };
  const rolled = mutateForMining(parent, () => .25, 'rolled');
  assert.equal(rolled.kind, 'port-aligned-roll'); assert.equal(validateScaffold(rolled.config).valid, true);
  assert.notDeepEqual(rolled.config.scaffold.rolls, config.scaffold.rolls);
  const generic = mutateForMining(parent, () => .99, 'generic');
  assert.equal(generic.config.scaffold, undefined); assert.equal(generic.config.exactScaffold, undefined);
  assert.equal(generic.config.grammarMutated, true); assertFiniteNumbers(generic.config);
  const mined = mine({ parents: [config], seed: 42, rounds: 1, population: 12 });
  assert.ok(mined.metadata.preservedScaffoldOffspring > 0); assert.ok(mined.candidates.some(r => validateScaffold(r.config)?.valid));
});

test('matching archive descriptors are reused but parents and mismatched archives are reevaluated', () => {
  const cached = evaluateConfig(makeExperiment('alternating'), MINING_EVALUATION), parent = rawParent();
  const result = mine({ parents: [parent], archive: { records: [cached], evaluation: MINING_EVALUATION }, seed: 2, rounds: 1, population: 2 });
  assert.equal(result.metadata.counts.archiveReused, 1); assert.equal(result.metadata.counts.archiveEvaluations, 0);
  assert.equal(result.metadata.counts.parentEvaluations, 1);
  const changed = mine({ parents: [parent], archive: { records: [cached], evaluation: { ...MINING_EVALUATION, samples: 16 } }, seed: 2, rounds: 1, population: 2 });
  assert.equal(changed.metadata.counts.archiveReused, 0); assert.equal(changed.metadata.counts.archiveEvaluations, 1);
  const continued = mine({ parents: [result.candidates[0]], archive: result.archiveRecords, seed: 3, rounds: 1, population: 2 });
  assert.ok(continued.metadata.counts.archiveReused > 0); assert.equal(continued.metadata.failures.length, 0);
});

test('duplicate definitions, noncontractive parents, and capped geometry are excluded', () => {
  const parent = rawParent(), duplicate = clone(parent); duplicate.id = 'same-geometry'; duplicate.name = 'Different display name';
  duplicate.components[0].color = '#ff0000'; assert.equal(miningGeometryKey(parent), miningGeometryKey(duplicate));
  const result = mine({ parents: [parent, duplicate], seed: 4, rounds: 1, population: 2 });
  assert.equal(result.metadata.counts.parentEvaluations, 1); assert.ok(result.metadata.rejected.duplicateDefinition > 0);
  const divergent = rawParent(); divergent.rules[0].matrix = [1.1, 0, 0, 0, 1.1, 0, 0, 0, 1.1];
  const rejected = mine({ parents: [divergent], rounds: 1, population: 2 });
  assert.equal(rejected.candidates.length, 0); assert.equal(rejected.metadata.rejected.noncontractive, 1);
  const capped = mine({ parents: [parent], rounds: 1, population: 2, evaluation: { ...MINING_EVALUATION, maxCurves: 1 } });
  assert.equal(capped.candidates.length, 0); assert.ok(capped.metadata.rejected.truncated > 0); assert.equal(capped.metadata.attemptedOffspring, 0);
});

test('broad mining uses provided catalogue roots, and browser work caps are enforced', () => {
  const records = ['mutual-pair', 'alternating', 'screw'].map(f => evaluateConfig(makeExperiment(f), MINING_EVALUATION));
  const result = mine({ archive: { records, evaluation: MINING_EVALUATION }, rounds: 1, population: 3, seed: 9 });
  assert.deepEqual(new Set(result.metadata.parentIds), new Set(records.map(r => r.id)));
  assert.ok(result.archiveRecords.length <= MINING_LIMITS.archive); assert.equal(result.metadata.failures.length, 0);
  for (const options of [{ rounds: 7 }, { population: 25 }, { seed: -1 }, { evaluation: { depth: 4 } }, { evaluation: { maxPoints: 80001 } }]) {
    assert.throws(() => mine(options), RangeError);
  }
});

test('search worker echoes request IDs for progress, result and errors', () => {
  const messages = [], handle = createSearchWorkerHandler(message => messages.push(message));
  handle({ data: { id: 'request-1', options: { parents: [rawParent()], seed: 1, rounds: 1, population: 2 } } });
  assert.ok(messages.some(m => m.progress?.phase === 'search')); assert.ok(messages.at(-1).result);
  assert.ok(messages.every(m => m.id === 'request-1'));
  handle({ data: { id: 'bad-request', options: { population: 1000 } } });
  assert.equal(messages.at(-1).id, 'bad-request'); assert.match(messages.at(-1).error, /population/);
});
