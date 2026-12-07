import test from 'node:test';
import assert from 'node:assert/strict';
import { mine, mutateForMining, miningGeometryKey, prepareBootstrapArchive, MINING_EVALUATION, MINING_LIMITS, MINING_DESCRIPTOR_VERSION } from '../src/mine/search.js';
import { createSearchWorkerHandler } from '../src/mine/search-worker.js';
import { makeExperiment } from '../src/discovery/experiments.js';
import { evaluateMiningConfig as evaluateConfig, descriptorDistance } from '../src/mine/descriptor.js';
import { scaffoldSurvey, validateScaffold } from '../src/engine/scaffold.js';
import {families,createFamily,familyOf,familyEntries,verifyFamilySymmetry} from '../src/families/catalogue.js';
import {compareMining} from '../scripts/benchmark-mining.mjs';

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

test('a 72-attempt run exposes every accepted find beyond its twelve recommendations',()=>{
  const result=mine({parents:[makeExperiment('mutual-pair')],seed:42,rounds:6,population:12});
  assert.equal(result.metadata.attemptedOffspring,72);
  assert.equal(result.candidates.length,12);
  assert.ok(result.discoveries.length>24,'the full run must extend beyond the first gallery page');
  assert.equal(result.discoveries.length,result.metadata.acceptedOffspring);
  assert.equal(result.metadata.returnedDiscoveries,result.discoveries.length);
  assert.deepEqual(result.discoveries.slice(0,12),result.candidates,'recommendations stay first');
  const acceptedIds=result.metadata.lineage.filter(row=>!row.rejected).map(row=>row.id);
  assert.deepEqual(new Set(result.discoveries.map(record=>record.id)),new Set(acceptedIds));
  assert.equal(new Set(result.discoveries.map(record=>miningGeometryKey(record.config))).size,result.discoveries.length);
  for(const record of result.discoveries){assert.equal(record.metrics.analysis.contractive,true);assert.equal(record.metrics.generation.truncated,false);}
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

test('only explicit trusted, current-version archives can reuse descriptors; untrusted checkpoints are reevaluated', () => {
  const initial=mine({parents:[makeExperiment('alternating')],seed:1,rounds:1,population:1});
  const cached = initial.archiveRecords[0], parent = rawParent();
  const result = mine({ parents: [parent], archive: { records: [cached], evaluation: MINING_EVALUATION,cacheTrusted:true }, seed: 2, rounds: 1, population: 2 });
  assert.equal(result.metadata.counts.archiveReused, 1); assert.equal(result.metadata.counts.archiveEvaluations, 0);
  assert.equal(result.metadata.counts.parentEvaluations, 1);
  const stale=clone(cached);stale.miningDescriptorVersion='old-evaluator';
  const changed = mine({ parents: [parent], archive: { records: [stale], evaluation: MINING_EVALUATION,cacheTrusted:true }, seed: 2, rounds: 1, population: 2 });
  assert.equal(changed.metadata.counts.archiveReused, 0); assert.equal(changed.metadata.counts.archiveEvaluations, 1);
  const continued = mine({ parents: [result.candidates[0]], archive: result.archiveRecords, seed: 3, rounds: 1, population: 2 });
  assert.equal(continued.metadata.counts.archiveReused,0);assert.ok(continued.metadata.counts.archiveCurrentReevaluations>0); assert.equal(continued.metadata.failures.length, 0);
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

test('registered alternating descendants preserve distinct A to B to A stages and period two',()=>{
  const parent=createFamily('alternating'),before=structuredClone(parent);
  const options={parents:[parent],familyMode:'preserve',seed:104729,rounds:2,population:8};
  const result=mine(options);assert.deepEqual(result,mine(options));assert.deepEqual(parent,before);
  assert.ok(result.candidates.length>0);assert.equal(result.metadata.failures.length,0);
  for(const record of result.candidates){
    assert.equal(familyOf(record.config)?.id,'alternating');
    assert.ok(record.config.rules.every(rule=>rule.from!==rule.to),'No same-stage shortcut may be introduced');
    assert.equal(record.metrics.grammar.types,2,'The two stages must not collapse into one geometric type');
    assert.equal(record.metrics.grammar.period,2,'The semantic quotient must still alternate');
    assert.equal(record.provenance.mutation,'family-parameter-recompile');
  }
});

test('matching motif choices still produce two genuinely different alternating stages',()=>{
  const registry=families.find(f=>f.id==='alternating'),choices=registry.controls.find(c=>c.key==='motifA').options;
  for(const option of choices){const motif=typeof option==='object'?option.value:option,cfg=createFamily('alternating',{motifA:motif,motifB:motif}),record=evaluateConfig(cfg,MINING_EVALUATION);
    assert.equal(record.metrics.grammar.types,2,motif);assert.equal(record.metrics.grammar.period,2,motif);assert.ok(cfg.rules.every(r=>r.from!==r.to));
  }
});

test('broad family mining reserves coverage instead of allowing one family to crowd out others',()=>{
  const parents=familyEntries(),options={parents,seed:42,rounds:3,population:12};
  const result=mine(options),again=mine(options);assert.deepEqual(result,again);
  assert.equal(result.metadata.familyMode,'preserve');assert.equal(result.metadata.familyCoverage.length,families.length);
  assert.ok(result.candidates.length<=12);assert.equal(new Set(result.candidates.map(r=>familyOf(r.config)?.id)).size,families.length);
  for(const coverage of result.metadata.familyCoverage){assert.ok(coverage.attempted>0);assert.ok(coverage.accepted>0,coverage.group);assert.ok(coverage.returned>0,coverage.group);}
  const attempts=result.metadata.familyCoverage.map(c=>c.attempted);assert.ok(Math.max(...attempts)-Math.min(...attempts)<=1);
  assert.match(result.metadata.selection,/No complexity objective/);
});

test('family mutations respect integer ranges and select choices',()=>{
  const result=mine({parents:families.map(f=>createFamily(f.id)),seed:701,rounds:2,population:16});
  for(const record of result.candidates){const family=familyOf(record.config);assert.ok(family);
    for(const control of family.controls){const value=record.config.design.parameters[control.key];
      if(control.options)assert.ok(control.options.some(option=>(typeof option==='object'?option.value:option)===value),`${family.id}.${control.key}`);
      else{assert.ok(value>=control.min&&value<=control.max,`${family.id}.${control.key}`);if(control.step===1&&Number.isInteger(control.min))assert.ok(Number.isInteger(value));}
    }
  }
});

test('edited family metadata never causes custom affine rules to be rebuilt from stale parameters',()=>{
  const edited=createFamily('alternating');edited.rules[0].translation[0]+=.123456789;
  assert.equal(familyOf(edited),null);const before=structuredClone(edited);
  const result=mutateForMining({id:'edited-parent',config:edited},()=>.99,'edited-child',{familyMode:'preserve'});
  assert.deepEqual(edited,before);assert.equal(result.config.design,undefined);assert.equal(result.config.designInvalidated.familyId,'alternating');
  assert.deepEqual(clone(result.config.rules[0].matrix),clone(before.rules[0].matrix));assert.deepEqual(clone(result.config.rules[0].translation),clone(before.rules[0].translation));
  assert.equal(familyOf(result.config),null);
});

test('explore mode invalidates registered design metadata and uses a different run context',()=>{
  const parent=createFamily('alternating'),generic=mutateForMining({id:parent.id,config:parent},()=>.99,'explored',{familyMode:'explore'});
  assert.equal(generic.config.design,undefined);assert.equal(generic.config.designInvalidated.familyId,'alternating');
  const options={parents:[parent],seed:14,rounds:1,population:2};
  const preserved=mine({...options,familyMode:'preserve'}),explored=mine({...options,familyMode:'explore'});
  assert.notEqual(preserved.metadata.contextFingerprint,explored.metadata.contextFingerprint);
  assert.throws(()=>mine({...options,familyMode:'unknown'}),RangeError);
});

test('generic mining invalidates source formula and novelty claims while retaining source ancestry',()=>{
  for(const id of ['necklaces','sculptures']){
    const parent=createFamily(id,{},{version:'v1'}),before=structuredClone(parent);
    assert.equal(parent.provenance.formulaMatched,true);
    const result=mutateForMining({id:parent.id,config:parent},()=>.99,`generic-${id}`,{familyMode:'explore'});
    const child=result.config;
    assert.equal(child.provenance.formulaMatched,false);
    assert.equal(child.provenance.idealFormulaProperties,undefined);
    assert.equal(child.provenance.sourcePath,parent.provenance.sourcePath);
    assert.equal(child.provenance.sourceHash,parent.provenance.sourceHash);
    assert.equal(child.provenance.caveats.filter(value=>value.includes('ancestry only')).length,1);
    assert.equal(child.novelty.classification,'Unassessed variation');
    assert.equal(child.novelty.historicalNovelty,false);
    assert.equal(child.reference,false);assert.equal(child.verifiedReference,false);
    assert.equal(familyOf(child),null);
    assert.deepEqual(parent,before);
  }
});

test('legacy families keep v1 semantics during default mining without implicit symmetry conversion',()=>{
  const parent=createFamily('necklaces',{openness:.65},{version:'v1'}),before=structuredClone(parent);
  assert.equal(familyOf(parent).version,'v1');
  const child=mutateForMining({id:parent.id,config:parent},()=>.3,'legacy-descendant').config;
  const family=familyOf(child);assert.equal(family.version,'v1');
  assert.equal(child.design.parameters.symmetryMode,undefined);
  assert.equal(miningGeometryKey(child),miningGeometryKey(createFamily(family.id,family.parameters,{version:'v1'})));
  assert.deepEqual(parent,before);
});

test('strict mining accepts only actual independently verified symmetry and ignores labels',()=>{
  const result=mine({parents:familyEntries(),symmetryMode:'strict',seed:1229,rounds:2,population:16});
  assert.ok(result.candidates.length>0);
  for(const candidate of result.candidates){assert.equal(verifyFamilySymmetry(candidate.config).verified,true);assert.equal(candidate.miningSymmetry.verified,true);}
  assert.equal(result.metadata.symmetryCoverage.verified,result.candidates.length);
  assert.equal(result.metadata.symmetryCoverage.unrestricted,0);
  const forged=rawParent();forged.symmetry={verified:true,order:12,status:'certified'};
  const rejected=mine({parents:[forged],symmetryMode:'strict',seed:9,rounds:1,population:4});
  assert.equal(rejected.candidates.length,0);assert.equal(rejected.metadata.rejected.symmetry,4);
  assert.equal(rejected.metadata.failures.length,0);
  assert.ok(rejected.metadata.warnings.some(w=>/no verified, distinct, uncapped result/.test(w)));
  assert.throws(()=>mutateForMining({id:forged.id,config:forged},()=>.4,'nope',{symmetryMode:'strict'}),error=>error.code==='symmetry-required');
});

test('verified custom configurations receive whole-group perturbations without a family rebuild',()=>{
  const custom=createFamily('crowns',{symmetryMode:'prefer',symmetryOrder:'4'});delete custom.design;
  custom.id='custom-crown';custom.rules[0].customNote='Keep this explicit equation';
  assert.equal(familyOf(custom),null);assert.equal(verifyFamilySymmetry(custom).verified,true);
  const before=structuredClone(custom),child=mutateForMining({id:custom.id,config:custom},()=>.3,'custom-child',{symmetryMode:'strict'});
  assert.equal(child.kind,'group-compatible-scalar-perturbation');assert.equal(child.symmetry.verified,true);
  assert.equal(child.config.design,undefined);assert.deepEqual(child.config.components,clone(custom.components));
  assert.deepEqual(child.config.rules.map(rule=>[rule.from,rule.to]),custom.rules.map(rule=>[rule.from,rule.to]));
  assert.equal(child.config.rules[0].customNote,'Keep this explicit equation');
  assert.notDeepEqual(child.config.rules[0].matrix,custom.rules[0].matrix);
  assert.deepEqual(custom,before);
});

test('prefer mode is reproducible and reports both guided and deliberate unrestricted exploration',()=>{
  const options={parents:familyEntries(),symmetryMode:'prefer',seed:65537,rounds:4,population:24};
  const result=mine(options);assert.deepEqual(result,mine(options));
  assert.ok(result.metadata.symmetryAttempts.preserving>=.75*result.metadata.attemptedOffspring);
  assert.ok(result.metadata.symmetryAttempts.deliberateUnrestricted>0);
  assert.ok(result.metadata.symmetryOffspring.verified>result.metadata.symmetryOffspring.unrestricted);
  assert.ok(result.metadata.lineage.some(row=>row.symmetryBranch==='deliberate-unrestricted'&&!row.rejected));
  assert.ok(result.candidates.some(record=>record.provenance.symmetryBranch==='deliberate-unrestricted'&&!record.miningSymmetry.verified));
  assert.ok(result.metadata.symmetryCoverage.verified>=Math.ceil(result.candidates.length*.8));
  assert.deepEqual(result.metadata.symmetryCoverage,{verified:result.candidates.filter(r=>verifyFamilySymmetry(r.config).verified).length,unrestricted:result.candidates.filter(r=>!verifyFamilySymmetry(r.config).verified).length,total:result.candidates.length});
  assert.match(result.metadata.symmetryPolicy,/no symmetry or complexity bonus/);
});

test('symmetry mode changes the deterministic run context and invalid modes fail clearly',()=>{
  const parent=createFamily('alternating'),base={parents:[parent],seed:5,rounds:1,population:2};
  const preferred=mine({...base,symmetryMode:'prefer'}),free=mine({...base,symmetryMode:'unrestricted'});
  assert.notEqual(preferred.metadata.contextFingerprint,free.metadata.contextFingerprint);
  for(const row of free.metadata.lineage)assert.equal(row.symmetryBranch,'unrestricted');
  assert.throws(()=>mine({...base,symmetryMode:'decorative'}),/symmetryMode/);
  assert.throws(()=>mutateForMining({id:parent.id,config:parent},()=>.4,'bad',{symmetryMode:'decorative'}),/symmetryMode/);
});

test('JSON-roundtripped input receipts replay the exact run, including migration audit and explanations',()=>{
  const stale=evaluateConfig(makeExperiment('mutual-pair'),MINING_EVALUATION);delete stale.miningDescriptorVersion;
  const first=mine({parents:[rawParent()],archive:{records:[stale],evaluation:MINING_EVALUATION},seed:701,rounds:2,population:3});
  const serialized=JSON.parse(JSON.stringify(first));
  assert.deepEqual(first,serialized,'The complete result must be JSON-safe');
  assert.deepEqual(mine(serialized.replayOptions),serialized);
  assert.equal(first.receipt.evaluatorVersion,MINING_DESCRIPTOR_VERSION);
  assert.equal(first.receipt.inputAudit.counts.archiveStaleEvaluations,1);
  assert.ok(first.receipt.reference.length<=MINING_LIMITS.archive);
  assert.ok(first.receipt.parents.length<=MINING_LIMITS.parents);
  const broken=clone(first.replayOptions);broken.replayInput.evaluatorVersion='old';assert.throws(()=>mine(broken),/different search or evaluator version/);
  const edited=clone(first.replayOptions);edited.replayInput.parents[0].rules[0].translation[0]+=.1;assert.throws(()=>mine(edited),/damaged or has been changed/);
  for(const record of first.discoveries){const explanation=record.noveltyExplanation;assert.equal(explanation.historicalNovelty,false);assert.ok(explanation.nearest);assert.ok(explanation.nearest.distance>=0);assert.match(explanation.scope,/before this run/);assert.ok(explanation.differences.every(d=>Number.isFinite(d.weightedContribution)&&d.weightedContribution>0));}
});

test('exported/imported current checkpoints reevaluate every record beyond the stale 48-record migration cap',()=>{
  const records=Array.from({length:52},(_,i)=>{const c=rawParent();c.id=`checkpoint-${i}`;c.rules[0].matrix=c.rules[0].matrix.map(x=>x*(.7+i/200));return evaluateConfig(c,MINING_EVALUATION);});
  const archive={records,evaluation:MINING_EVALUATION,descriptorVersion:MINING_DESCRIPTOR_VERSION,cacheTrusted:false};
  const options={parents:[rawParent()],archive,seed:81,rounds:1,population:2};
  const direct=mine(options),imported=mine(clone(options));assert.deepEqual(imported,direct);
  assert.equal(direct.metadata.counts.archiveReused,0);assert.equal(direct.metadata.counts.archiveCurrentReevaluations,52);
  assert.equal(direct.metadata.archiveCoverage.omittedCurrentLimit,0);assert.equal(direct.metadata.archiveCoverage.omittedStaleLimit,0);
});

test('stale descriptor stamps are never reused and bounded migration omissions are explicit',()=>{
  const records=Array.from({length:60},(_,i)=>{const c=rawParent();c.id=`legacy-${i}`;c.rules[0].translation[0]+=.002*i;const r=evaluateConfig(c,MINING_EVALUATION);r.miningDescriptorVersion='historic';return r;});
  const result=mine({parents:[rawParent()],archive:{records,evaluation:MINING_EVALUATION,cacheTrusted:true},seed:8,rounds:1,population:1});
  assert.equal(result.metadata.counts.archiveReused,0);assert.equal(result.metadata.counts.archiveStaleEvaluations,48);
  assert.equal(result.metadata.archiveCoverage.omittedStaleLimit,12);assert.ok(result.metadata.warnings.some(w=>/outside the bounded effective context/.test(w)));
  const compact=prepareBootstrapArchive(records);assert.equal(compact.records.length,48);assert.equal(compact.bootstrap.omittedCount,12);assert.equal(compact.cacheTrusted,false);assert.ok(compact.records.every(r=>r.config&&!r.descriptor&&!r.metrics));
});

test('novelty and uniform-parent baselines share their per-slot mutation and symmetry draw schedule',()=>{
  const base={parents:[createFamily('crowns')],seed:331,rounds:2,population:6};
  const novelty=mine({...base,selection:'novelty'}),random=mine({...base,selection:'random'});
  const schedule=r=>r.metadata.lineage.map(row=>({round:row.round,index:row.index,parentDrawSeed:row.parentDrawSeed,mutationSeed:row.mutationSeed,symmetryBranch:row.symmetryBranch}));
  assert.deepEqual(schedule(novelty),schedule(random));assert.notEqual(novelty.metadata.contextFingerprint,random.metadata.contextFingerprint);
  assert.equal(novelty.metadata.counts.offspringEvaluations,random.metadata.counts.offspringEvaluations);
  assert.equal(random.metadata.selectionMode,'random');assert.throws(()=>mine({...base,selection:'complexity'}),/selection/);
});

test('the current-system benchmark is reproducible and records masks, rejected probes and matched budgets',()=>{
  const options={seeds:[19],rounds:1,population:2,probeCount:8,parents:[createFamily('crowns')],archive:{records:[],evaluation:MINING_EVALUATION,cacheTrusted:false}};
  const a=compareMining(options),b=compareMining(options);assert.deepEqual(a,b);
  assert.equal(a.metadata.evaluatorVersion,MINING_DESCRIPTOR_VERSION);assert.equal(a.runs[0].scheduleMatched,true);assert.equal(a.runs[0].evaluationCountsMatched,true);
  assert.equal(a.metadata.probeCountAccepted+a.probeRejections.length,8);
  assert.ok(a.probes.every(probe=>Array.isArray(probe.descriptorValidity)));
  assert.match(a.summary.outcome,/descriptive smoke test only/);
  assert.ok(Object.keys(a.metadata.sourceHashes).includes('src/mine/descriptor.js'));
});

test('small measured distance does not erase a distinct recipe or claim feature completeness',()=>{
  const parent=rawParent();parent.id='small-retained-loops';parent.rules[0].matrix=parent.rules[0].matrix.map(value=>value/.4*1e-7);parent.rules[0].translation=[0,0,0];
  const baseline=evaluateConfig(parent,MINING_EVALUATION),result=mine({parents:[parent],seed:42,rounds:1,population:12});
  const close=result.discoveries.filter(record=>descriptorDistance(record,baseline)<1e-7);
  assert.ok(close.length>0,'distinct very small loops remain inspectable despite a near-zero descriptor distance');
  assert.ok(close.every(record=>miningGeometryKey(record.config)!==miningGeometryKey(parent)));
  assert.equal(result.metadata.rejected.redundantDescriptor,0);
  assert.ok(result.metadata.lineage.every(row=>row.rejected!=='redundant descriptor'));
  assert.match(result.metadata.deduplication,/Zero or small descriptor distance never rejects/);
  const unknown=clone(baseline);unknown.descriptorValidity=unknown.descriptorValidity.map(()=>false);
  assert.equal(descriptorDistance(unknown,baseline),0,'zero distance with no jointly measured features is not evidence of equivalence');
});

test('reused imported labels cannot suppress distinct archived neighbours from scoring',()=>{
  const configs=[.23,.57].map(scale=>{const config=rawParent();config.id='same-user-label';config.rules[0].matrix=config.rules[0].matrix.map(value=>value/.4*scale);return config;});
  const options={parents:[rawParent()],seed:17,rounds:1,population:3};
  const repeated=mine({...options,archive:configs}),unique=mine({...options,archive:configs.map((config,i)=>({...config,id:`unique-${i}`}))});
  const summary=result=>result.archiveRecords.map(record=>({key:miningGeometryKey(record.config),score:record.noveltyScore})).sort((a,b)=>a.key.localeCompare(b.key));
  assert.deepEqual(summary(repeated),summary(unique),'labels are not measurements or proof of identity');
});
