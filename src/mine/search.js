import { evaluateConfig, mutate, noveltyScores, seededRandom, descriptorDistance, descriptorDefinitions, minimizeTypes } from '../discovery/novelty.js';
import { compileScaffold, validateScaffold } from '../engine/scaffold.js';
import { IDENTITY,operatorNorm } from '../engine/math.js';
import {createFamily,familyOf,familyEntries,verifyFamilySymmetry} from '../families/catalogue.js';
import {invalidateSourceClaims} from './provenance.js';

export const MINING_LIMITS = Object.freeze({ rounds: 6, population: 24, parents: 24, archive: 160, archiveEvaluations: 48, archiveInputs: 2000, symmetrySegments:512, symmetryRules:160 });
export const MINING_EVALUATION = Object.freeze({ depth: 2, samples: 24, maxCurves: 2400, maxPoints: 80000 });
export const MINING_DESCRIPTOR_VERSION = descriptorDefinitions.map(d => `${d.name}:${d.weight}`).join('|');
const clone = value => JSON.parse(JSON.stringify(value));
const canonical = value => JSON.stringify(value, (_, v) => v && !Array.isArray(v) && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;
const validDescriptor = r => Array.isArray(r?.descriptor) && r.descriptor.length === descriptorDefinitions.length && r.descriptor.every(v => Number.isFinite(v) && v >= 0 && v <= 1);
const eligible = r => r.metrics?.analysis?.valid && r.metrics.analysis.contractive && !r.metrics.generation?.truncated && validDescriptor(r);
const compare = (a, b) => (b.noveltyScore ?? 0) - (a.noveltyScore ?? 0) || a.id.localeCompare(b.id);
function fingerprint(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, '0'); }

/** Sufficient definition equality after type quotient; not ambient-isotopy testing. */
export function miningGeometryKey(config) {
  const q = minimizeTypes(config).config;
  return canonical({ mode: q.constructionMode ?? q.mode ?? 'replacement',
    components: q.components.map(c => ({ id: c.id, seed: c.seed })).sort((a, b) => a.id.localeCompare(b.id)),
    rules: q.rules.map(r => ({ from: r.from, to: r.to, matrix: r.matrix, translation: r.translation })).sort((a, b) => canonical(a).localeCompare(canonical(b))),
    initial: q.initial.map(p => ({ type: p.type, matrix: p.matrix, translation: p.translation })).sort((a, b) => canonical(a).localeCompare(canonical(b))) });
}

function boundedInteger(value, name, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) throw new RangeError(`${name} must be an integer from ${min} to ${max}.`);
  return value;
}
function evaluationOptions(options = {}) {
  const e = { ...MINING_EVALUATION, ...options };
  boundedInteger(e.depth, 'Mining depth', 0, 3); boundedInteger(e.samples, 'Mining samples', 8, 64);
  boundedInteger(e.maxCurves, 'Mining curve budget', 1, 2400); boundedInteger(e.maxPoints, 'Mining point budget', 2, 80000);
  return { depth: e.depth, samples: e.samples, maxCurves: e.maxCurves, maxPoints: e.maxPoints };
}
function prepareConfig(input, fallbackId) {
  const raw = input?.config ?? input;
  if (!raw || !Array.isArray(raw.components) || !Array.isArray(raw.rules)) throw new Error('Mining parents need components and rules.');
  if (!raw.components.length || raw.components.length > 16 || !raw.rules.length || raw.rules.length > 160) throw new Error('Mining supports 1–16 types and 1–160 rules per parent.');
  if ((raw.initial?.length ?? 0) > 24) throw new Error('Mining supports at most 24 initial placements.');
  let seedNodes = 0;
  const checkSeed = (seed, depth = 0) => {
    if (++seedNodes > 256 || depth > 8) throw new Error('Seed groups exceed the mining input budget.');
    if (!seed || typeof seed !== 'object' || typeof seed.curve === 'function') throw new Error('Mining requires serializable seed geometry.');
    if ((seed.vertices?.length ?? 0) > 4096 || (seed.points?.length ?? 0) > 4096 || (seed.edges?.flat().length ?? 0) > 16384) throw new Error('Seed geometry exceeds the mining input budget.');
    if (seed.type === 'group') { if (seed.seeds.length > 16) throw new Error('Too many seed groups.'); seed.seeds.forEach(child => checkSeed(child, depth + 1)); }
  };
  raw.components.forEach(c => checkSeed(c.seed));
  const config = clone(raw);
  config.id = String(config.id ?? fallbackId); config.name = String(config.name ?? config.id); config.family ??= 'custom';
  config.notes = Array.isArray(config.notes) ? config.notes.filter(n => typeof n === 'string') : config.notes ? [String(config.notes)] : [];
  for (const rule of config.rules) { rule.matrix ??= [...IDENTITY]; rule.translation ??= [0, 0, 0]; }
  const p = config.parameters ?? {};
  config.parameters = { ...p, scale: finite(p.scale, .4), twist: finite(p.twist, 0), offset: finite(p.offset, .6),
    count: finite(p.count, config.components.length), anisotropy: finite(p.anisotropy, 0), seedType: p.seedType ?? config.components[0].seed.type ?? 'circle', arrangement: p.arrangement ?? 'cyclic' };
  return config;
}
function stripClaims(config) {
  invalidateSourceClaims(config);
  if(config.design)config.designInvalidated={schema:config.design.schema,familyId:config.design.familyId,reason:'Generic mutation changed the explicit rules; ancestral family parameters must not rebuild this configuration.'};
  for (const key of ['design','scaffold', 'exactScaffold', 'scaffoldConstraintsBroken', 'provenProperties', 'properties', 'evidence', 'source']) delete config[key];
  for (const rule of config.rules) { delete rule.scaffoldEdge; delete rule.roll; }
  config.grammarMutated = true;
  config.symmetry = { label: 'Unresolved after mining mutation', status: 'not certified', order: 1 };
  config.notes = ['A mined variation: explicit seeds and affine maps define this configuration.', 'Connectivity, linking and symmetry must be checked for the new rules; no historical novelty is claimed.'];
  config.parameterNotes = ['Scalar parameters describe ancestry; the explicit rules are authoritative.'];
  config.mutationHistory = (config.mutationHistory ?? []).slice(-24);
  return config;
}

function modeOption(value='preserve'){
  if(!['preserve','explore'].includes(value))throw new RangeError('familyMode must be preserve or explore.');
  return value;
}
function symmetryModeOption(value='prefer'){
  if(!['prefer','strict','unrestricted'].includes(value))throw new RangeError('symmetryMode must be prefer, strict, or unrestricted.');
  return value;
}
function checkedSymmetry(config){
  const result=verifyFamilySymmetry(config,{maxSegments:MINING_LIMITS.symmetrySegments,maxRules:MINING_LIMITS.symmetryRules}),verified=result.valid===true&&result.verified===true;
  return {verified,order:verified?result.order:null,status:result.status??'No independently verified symmetry action',arithmetic:result.arithmetic??'Floating-point check, not an exact or interval certificate',maxResidual:Number.isFinite(result.maxResidual)?result.maxResidual:null};
}
function finishMutation(result,symmetryMode,branch){
  result.symmetry=checkedSymmetry(result.config);result.symmetryBranch=branch;
  if((symmetryMode==='strict'||branch==='symmetry-preserving')&&!result.symmetry.verified){
    const error=new Error('A symmetry-preserving mutation requires verified seed, typed-map and root compatibility. This offspring does not pass that check; no family conversion was performed.');
    error.code='symmetry-required';error.symmetryBranch=branch;throw error;
  }
  return result;
}
function mutateParameter(control,current,rng){
  if(Array.isArray(control.options)){
    const choices=control.options.map(option=>option&&typeof option==='object'?option.value:option).filter(value=>value!==current);
    return choices.length?clone(choices[Math.floor(rng()*choices.length)]):current;
  }
  if(control.type==='boolean')return !current;
  const min=Number(control.min),max=Number(control.max);
  if(!Number.isFinite(min)||!Number.isFinite(max)||!(max>min))return current;
  const integer=control.integer===true||control.type==='integer',step=Number(control.step??(integer?1:(max-min)/100));
  if(!Number.isFinite(step)||!(step>0))return current;
  const value=Number.isFinite(current)?current:finite(control.default,min),snap=v=>Number((Math.max(min,Math.min(max,min+Math.round((v-min)/step)*step))).toPrecision(14));
  const delta=(rng()*2-1)*(max-min)*.22;
  let next=snap(value+delta);
  if(next===value){const direction=rng()<.5?-1:1;next=snap(value+direction*step);if(next===value)next=snap(value-direction*step);}
  return integer?Math.round(next):next;
}
function mutateFamily(original,family,rng,id,parentId,requestedSymmetry){
  const parameters=clone(original.design.parameters),controls=(family.controls??[]).filter(control=>typeof(control.key??control.id)==='string'&&(control.key??control.id)!=='symmetryMode');
  const order=controls.map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  const changes=[],targetCount=rng()<.25?2:1;
  for(const index of order){const control=controls[index],key=control.key??control.id,before=parameters[key],after=mutateParameter(control,before,rng);
    if(canonical(before)!==canonical(after)){parameters[key]=after;changes.push({key,before,after});if(changes.length>=targetCount)break;}
  }
  if(family.version==='v2'&&requestedSymmetry&&parameters.symmetryMode!==requestedSymmetry){changes.push({key:'symmetryMode',before:parameters.symmetryMode,after:requestedSymmetry});parameters.symmetryMode=requestedSymmetry;}
  if(!changes.length)throw new Error(`Family ${family.id} has no mutable parameter in its declared control bounds.`);
  const config=createFamily(family.id,parameters,{version:family.version??'v1'});
  if(familyOf(config)?.id!==family.id)throw new Error(`Compiled family ${family.id} did not pass its definition validator.`);
  config.id=id;config.name=`${family.name??original.name} · mined variation`;
  config.notes=Array.isArray(config.notes)?config.notes:config.notes?[String(config.notes)]:[];
  config.lastMutation={parent:parentId,operations:['family-parameter-recompile'],familyId:family.id,familyVersion:family.version??'v1',changes};
  config.reference=false;config.verifiedReference=false;
  return {config,kind:'family-parameter-recompile',familyId:family.id,changes};
}

/** Common scalar changes commute with the verified, origin-centered group action. */
function mutateSymmetricRules(original,rng,id,parentId){
  const config=stripClaims(clone(original));
  const draw=()=>{const delta=(rng()*2-1)*.12;return Math.abs(delta)<1e-8?.04:delta;};
  const maximum=Math.max(...config.rules.map(rule=>operatorNorm(rule.matrix)));
  const scaleFactor=Math.min(1+draw(),.94/maximum),translationFactor=1+draw();
  for(const rule of config.rules){rule.matrix=rule.matrix.map(value=>value*scaleFactor);rule.translation=rule.translation.map(value=>value*translationFactor);}
  config.id=id;config.parameters.id=id;config.name=`${original.name} · symmetric variation`;
  config.lastMutation={parent:parentId,operations:['group-compatible-scalar-perturbation'],scaleFactor,translationFactor};
  return {config,kind:'group-compatible-scalar-perturbation'};
}

/** Half of eligible scaffold mutations keep endpoint alignment by changing rolls. */
export function mutateForMining(parent, rng, id, {familyMode='preserve',symmetryMode='prefer'}={}) {
  modeOption(familyMode);symmetryModeOption(symmetryMode);
  const original = prepareConfig(parent, parent.id ?? 'parent');
  const family=familyOf(original),sourceSymmetry=checkedSymmetry(original),canGuide=family?.version==='v2'||sourceSymmetry.verified;
  const preserveSymmetry=symmetryMode==='strict'||symmetryMode==='prefer'&&canGuide&&rng()<.9;
  const branch=symmetryMode==='unrestricted'?'unrestricted':preserveSymmetry?'symmetry-preserving':canGuide?'deliberate-unrestricted':family?.version==='v1'?'legacy-version-preserved':'custom-unrestricted';
  if(family?.version==='v2'&&(familyMode==='preserve'||preserveSymmetry)){
    const mode=preserveSymmetry?(symmetryMode==='strict'?'strict':'prefer'):'unrestricted';
    return finishMutation(mutateFamily(original,family,rng,id,parent.id??original.id,mode),symmetryMode,branch);
  }
  // Version-one recipes never acquire v2 semantics implicitly, even in strict mode.
  if(family&&familyMode==='preserve')return finishMutation(mutateFamily(original,family,rng,id,parent.id??original.id),symmetryMode,branch);
  if(preserveSymmetry&&sourceSymmetry.verified)return finishMutation(mutateSymmetricRules(original,rng,id,parent.id??original.id),symmetryMode,branch);
  const scaffold = validateScaffold(original);
  if (scaffold?.valid && !original.components[0].seed.matrix && !original.components[0].seed.translation && rng() < .5) {
    const seed = original.components[0].seed, rolls = [...original.scaffold.rolls], target = Math.floor(rng() * rolls.length);
    const delta = (rng() * 2 - 1) * .65;
    rolls[target] += Math.abs(delta) < 1e-8 ? .05 : delta;
    const config = compileScaffold({ vertices: seed.vertices, edges: seed.edges, ports: original.scaffold.ports, rolls,
      id, name: `${original.name.split(' · ')[0]} · mined roll`, family: original.family, depth: original.depth,
      loopCount: original.scaffold.seedCombinatorialBetti1, parameters: { ...original.parameters, id },
      symmetry: { label: 'Map symmetry not certified after roll change', status: 'not certified', order: 1 },
      notes: ['Port-aligned roll variation: ideal endpoint formulas preserve the connected-scaffold theorem.', 'Embedded loops, linking and exact dimension remain separate questions.'] });
    config.initial = (original.initial ?? [{ type: original.components[0].id }]).map(p => ({ ...p, type: config.components[0].id }));
    if(original.design)config.designInvalidated={schema:original.design.schema,familyId:original.design.familyId,reason:'An individual port roll differs from the registered family parameterization.'};
    config.lastMutation = { parent: parent.id, operations: ['port-aligned-roll'], edge: target, delta };
    return finishMutation({ config, kind: 'port-aligned-roll' },symmetryMode,branch);
  }
  // Even a named family may have been edited in the viewer. Force the inherited
  // rule path rather than rebuilding it from stale ancestral scalar parameters.
  const safe = stripClaims(original);
  const config = mutate({ ...parent, id: parent.id ?? safe.id, family: safe.family, parameters: safe.parameters, config: safe }, rng, id);
  config.name = config.name.replace(/^(?:Hybrid\s+)+/, 'Hybrid ');
  stripClaims(config); config.id = id; config.parameters.id = id;
  return finishMutation({ config, kind: config.lastMutation?.operations?.length ? 'affine-and-grammar' : 'affine-perturbation' },symmetryMode,branch);
}

function familyBalancedSelection(records,count,groups){
  const picked=[],used=new Set();
  for(const group of groups){const best=records.filter(r=>r.provenance?.familyGroup===group).sort(compare)[0];if(best&&picked.length<count){picked.push(best);used.add(best.id);}}
  while(picked.length<Math.min(count,records.length)){
    let best=null,distance=-Infinity;
    for(const record of records){if(used.has(record.id))continue;const d=picked.length?Math.min(...picked.map(other=>descriptorDistance(record,other))):Infinity;
      if(best===null||d>distance+1e-12||Math.abs(d-distance)<1e-12&&compare(record,best)<0){best=record;distance=d;}
    }
    if(!best)break;picked.push(best);used.add(best.id);
  }
  return picked;
}

/** Shortlist coverage constraints; descriptor scores are never changed. */
function preferSymmetryCoverage(candidates,ordered){
  if(candidates.length<5)return;
  const group=record=>record.provenance.familyGroup,verified=record=>record.miningSymmetry?.verified;
  const exploratory=ordered.find(record=>record.provenance.symmetryBranch==='deliberate-unrestricted'&&!verified(record));
  let reserved=candidates.find(record=>record.provenance.symmetryBranch==='deliberate-unrestricted'&&!verified(record));
  if(exploratory&&!reserved){
    const slot=candidates.findIndex(record=>group(record)===group(exploratory)&&!verified(record));
    const index=slot>=0?slot:candidates.findIndex(record=>group(record)===group(exploratory));
    if(index>=0){candidates[index]=exploratory;reserved=exploratory;}
  }
  const maximumUnrestricted=Math.floor(candidates.length*.2);
  while(candidates.filter(record=>!verified(record)).length>maximumUnrestricted){
    const used=new Set(candidates.map(record=>record.id));let replacement=null;
    // Keep each source family represented; protect the one deliberate excursion.
    for(let index=candidates.length-1;index>=0;index--){const current=candidates[index];if(verified(current)||current===reserved)continue;
      const sameFamily=ordered.find(record=>verified(record)&&!used.has(record.id)&&group(record)===group(current));
      const fallback=candidates.filter(record=>group(record)===group(current)).length>1?ordered.find(record=>verified(record)&&!used.has(record.id)):null;
      if(sameFamily||fallback){replacement={index,record:sameFamily??fallback};break;}
    }
    if(!replacement)break;
    candidates[replacement.index]=replacement.record;
  }
}

function diverse(records, count, first = 0) {
  if (records.length <= count) return [...records];
  const picked = [], selected = new Set(), distances = records.map(() => Infinity);
  let next = first;
  while (picked.length < count) {
    const chosen = records[next]; selected.add(next); picked.push(chosen);
    for (let i = 0; i < records.length; i++) if (!selected.has(i)) distances[i] = Math.min(distances[i], descriptorDistance(records[i], chosen));
    next = -1;
    for (let i = 0; i < records.length; i++) if (!selected.has(i) && (next < 0 || distances[i] > distances[next] + 1e-12 || Math.abs(distances[i] - distances[next]) < 1e-12 && compare(records[i], records[next]) < 0)) next = i;
  }
  return picked;
}
function spreadInputs(records, count) { return records.length <= count ? records : Array.from({ length: count }, (_, i) => records[Math.floor(i * records.length / count)]); }
function stamp(record, evaluation) {
  record.miningEvaluation = { ...evaluation }; record.miningDescriptorVersion = MINING_DESCRIPTOR_VERSION;
  record.miningSymmetry=checkedSymmetry(record.config);
  delete record.preview; delete record.configuration; delete record.finiteValidation;
  record.novelty = { ...record.novelty, historicalNoveltyProven: false, confidence: 'low', description: 'Archive-relative descriptor novelty only; mathematical and historical novelty are unverified.' };
  return record;
}

/** Pure, bounded CPU search. Run in search-worker.js to keep the UI responsive. */
export function mine({ parents = [], archive = [], seed = 20261207, rounds = 3, population = 12, familyMode='preserve', symmetryMode='prefer', evaluation: requestedEvaluation = MINING_EVALUATION } = {}, onProgress = () => {}) {
  modeOption(familyMode);symmetryModeOption(symmetryMode);
  boundedInteger(rounds, 'Mining rounds', 1, MINING_LIMITS.rounds); boundedInteger(population, 'Mining population', 1, MINING_LIMITS.population);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Mining seed must be an unsigned 32-bit integer.');
  if (!Array.isArray(parents)) throw new TypeError('Mining parents must be an array of configurations or records.');
  const evaluation = evaluationOptions(requestedEvaluation), rng = seededRandom(seed), counts = { parentEvaluations: 0, archiveEvaluations: 0, archiveReused: 0, offspringEvaluations: 0 };
  const rejected = { invalid: 0, noncontractive: 0, truncated: 0, duplicateDefinition: 0, redundantDescriptor: 0, symmetry:0 }, failures = [], lineage = [], history = [];
  const accept = (record, stage) => {
    if (!record.metrics.analysis.valid || !validDescriptor(record)) { rejected.invalid++; return false; }
    if (!record.metrics.analysis.contractive) { rejected.noncontractive++; return false; }
    if (record.metrics.generation.truncated) { rejected.truncated++; return false; }
    stamp(record, evaluation); return true;
  };
  const evaluate = (config, stage) => {
    counts[`${stage}Evaluations`]++;
    try { const record = evaluateConfig(config, evaluation); return accept(record, stage) ? record : null; }
    catch (error) { rejected.invalid++; failures.push({ stage, id: config.id, message: error.message }); return null; }
  };
  const archiveInput = Array.isArray(archive) ? archive : archive?.records;
  if (!Array.isArray(archiveInput)) throw new TypeError('Archive must be records or {records,evaluation}.');
  const inheritedEvaluation = !Array.isArray(archive) ? archive.evaluation : null;
  const reference = [], keys = new Set();
  let unstamped = 0;
  for (const input of spreadInputs(archiveInput, MINING_LIMITS.archiveInputs)) {
    const settings = input.miningEvaluation ?? input.evaluation ?? inheritedEvaluation;
    const matching = settings && Object.keys(evaluation).every(k => settings[k] === evaluation[k]) && (!input.miningDescriptorVersion || input.miningDescriptorVersion === MINING_DESCRIPTOR_VERSION);
    let record;
    if (matching && eligible(input) && input.config) { record = stamp(clone(input), evaluation); counts.archiveReused++; }
    else if (matching && input.metrics?.analysis) {
      if (!input.metrics.analysis.valid || !validDescriptor(input)) rejected.invalid++;
      else if (!input.metrics.analysis.contractive) rejected.noncontractive++;
      else rejected.truncated++;
      continue;
    }
    else {
      if (unstamped++ >= MINING_LIMITS.archiveEvaluations) continue;
      try { record = evaluate(prepareConfig(input, `archive-${unstamped}`), 'archive'); }
      catch (error) { rejected.invalid++; failures.push({ stage: 'archive', id: input?.id, message: error.message }); }
    }
    if (record) {
      const key = miningGeometryKey(record.config);
      if (keys.has(key)) { rejected.duplicateDefinition++; continue; }
      keys.add(key); reference.push(record);
    }
  }
  const selectedInputs = spreadInputs(parents, MINING_LIMITS.parents);
  const context = fingerprint(canonical({ seed, familyMode, symmetryMode, mutationVersion:'symmetry-families-v2', evaluation, archive: reference.map(r => [r.id, r.descriptor]), parents: selectedInputs.map(p => p.config ?? p) }));
  let memory = diverse(reference, MINING_LIMITS.archive, Math.floor(rng() * Math.max(1, reference.length)));
  onProgress({ phase: 'archive', completed: reference.length, total: archiveInput.length, reused: counts.archiveReused });
  let inputs = selectedInputs;
  if (!inputs.length && memory.length) inputs = diverse(memory.filter(r => r.config), MINING_LIMITS.parents, Math.floor(rng() * memory.length));
  if (!inputs.length) inputs = familyEntries();
  inputs = spreadInputs(inputs, MINING_LIMITS.parents);
  const starters = [], sourceParents = [], parentKeys = new Set();
  for (const [index, input] of inputs.entries()) {
    try {
      const config = prepareConfig(input, `parent-${index + 1}`), sourceId = config.id;
      const key = miningGeometryKey(config);
      if (parentKeys.has(key)) { rejected.duplicateDefinition++; continue; }
      parentKeys.add(key); config.id = `MINE-PARENT-${context}-${index + 1}`;
      const record = evaluate(config, 'parent');
      if (record) { const registered=familyOf(config),familyGroup=registered?`family:${registered.id}`:`ancestry:${config.family}`;
        record.provenance = { stage: 'mine-parent', sourceId, rootParent: sourceId, familyGroup, sourceFamilyId:registered?.id??null };
        starters.push(record); sourceParents.push(sourceId); }
    } catch (error) { rejected.invalid++; failures.push({ stage: 'parent', id: input?.id, message: error.message }); }
    onProgress({ phase: 'parents', completed: index + 1, total: inputs.length, accepted: starters.length });
  }
  // Remove geometrically duplicate context records, including edited parents
  // whose source IDs happen to coincide with an older catalogue record.
  memory = memory.filter(r => !parentKeys.has(miningGeometryKey(r.config)));
  const seen = new Set([...keys, ...parentKeys]), offspring = [];
  const groups=[...new Set(starters.map(r=>r.provenance.familyGroup))];
  const scorePool = pool => {
    const ids = new Set(pool.map(r => r.id)), scores = noveltyScores(pool, memory.filter(r => !ids.has(r.id)), { k: 8 });
    pool.forEach((record, i) => { record.noveltyScore = scores[i]; record.rankings.structuralNovelty = scores[i]; });
  };
  for (let round = 1; round <= rounds && starters.length; round++) {
    const pool = [...starters, ...offspring]; scorePool(pool);
    let accepted = 0;
    for (let index = 0; index < population; index++) {
      // Allocate attempts across families, then compare novelty within that family.
      // A distinctive family cannot consume every tournament in a broad search.
      const familyGroup=groups[((round-1)*population+index)%groups.length],familyPool=pool.filter(r=>r.provenance.familyGroup===familyGroup);
      const tournament = Array.from({ length: 3 }, () => familyPool[Math.floor(rng() * familyPool.length)]).sort(compare), parent = tournament[0];
      const id = `MINE-${seed}-${context}-${String(round).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`;
      const parentId = parent.provenance.stage === 'mine-parent' ? parent.provenance.sourceId : parent.id;
      const ancestry = { id, parent: parentId, rootParent: parent.provenance.rootParent, familyGroup, sourceFamilyId:parent.provenance.sourceFamilyId, round, index: index + 1 };
      try {
        const { config, kind, symmetry, symmetryBranch } = mutateForMining(parent, rng, id,{familyMode,symmetryMode}), key = miningGeometryKey(config); ancestry.mutation = kind;
        ancestry.symmetryBranch=symmetryBranch;ancestry.symmetryVerified=symmetry.verified;
        if (seen.has(key)) { rejected.duplicateDefinition++; ancestry.rejected = 'duplicate definition'; }
        else {
          const record = evaluate(config, 'offspring');
          if (record && [...memory, ...starters, ...offspring].some(other => descriptorDistance(record, other) < 1e-7)) { rejected.redundantDescriptor++; ancestry.rejected = 'redundant descriptor'; }
          else if (record) {
            seen.add(key); record.provenance = { stage: 'mining', seed, ...ancestry }; offspring.push(record); accepted++;
          } else ancestry.rejected = 'failed validation or geometry cap';
        }
      } catch (error) {
        if(error.code==='symmetry-required'){rejected.symmetry++;ancestry.rejected='unverified symmetry';ancestry.symmetryBranch=error.symmetryBranch;ancestry.symmetryVerified=false;}
        else{rejected.invalid++;failures.push({ stage: 'mutation', id, message: error.message });ancestry.rejected = 'mutation error';}
      }
      lineage.push(ancestry);
      onProgress({ phase: 'search', round, rounds, completed: (round - 1) * population + index + 1, total: rounds * population, accepted: offspring.length });
    }
    history.push({ round, attempted: population, accepted });
  }
  const all = [...memory, ...starters, ...offspring];
  const finalScores = noveltyScores(all, [], { k: 8 }); all.forEach((r, i) => { r.noveltyScore = finalScores[i]; r.rankings.structuralNovelty = finalScores[i]; });
  const ordered = [...offspring].sort(compare), candidates = familyBalancedSelection(ordered,12,groups);
  // Preserve one newly generated theorem-backed option when the novelty archive
  // is already crowded with its family. This is a structural preservation
  // constraint, never a reward for adding curves or increasing complexity.
  const preserved = ordered.find(r => r.config.exactScaffold && r.metrics.analysis.connectivity?.pathConnected);
  if (preserved && !candidates.some(r => r.config.exactScaffold)) {
    const sameFamily=candidates.findIndex(r=>r.provenance.familyGroup===preserved.provenance.familyGroup);
    if(sameFamily>=0)candidates[sameFamily]=preserved;
    else if(candidates.length<12)candidates.push(preserved);
  }
  if(symmetryMode==='prefer')preferSymmetryCoverage(candidates,ordered);
  // Keep the curated shortlist, but do not discard the other accepted discoveries.
  // Browsers can present recommendations first and let people inspect the full run.
  const recommendedIds=new Set(candidates.map(record=>record.id));
  const discoveries=[...candidates,...ordered.filter(record=>!recommendedIds.has(record.id))];
  const archiveRecords = diverse([...all].sort(compare), MINING_LIMITS.archive).map(r => stamp(r, evaluation));
  const symmetryCounts=records=>({verified:records.filter(record=>record.miningSymmetry?.verified).length,unrestricted:records.filter(record=>!record.miningSymmetry?.verified).length,total:records.length});
  const symmetryCoverage=symmetryCounts(candidates),symmetryOffspring=symmetryCounts(offspring);
  const familyCoverage=groups.map(group=>({group,sourceFamilyId:starters.find(r=>r.provenance.familyGroup===group).provenance.sourceFamilyId,parents:starters.filter(r=>r.provenance.familyGroup===group).length,attempted:lineage.filter(r=>r.familyGroup===group).length,accepted:offspring.filter(r=>r.provenance.familyGroup===group).length,returned:candidates.filter(r=>r.provenance.familyGroup===group).length}));
  const metadata = { seed, familyMode, symmetryMode, symmetryCoverage,symmetryOffspring,symmetryParents:symmetryCounts(starters),symmetryAttempts:{preserving:lineage.filter(row=>row.symmetryBranch==='symmetry-preserving').length,deliberateUnrestricted:lineage.filter(row=>row.symmetryBranch==='deliberate-unrestricted').length,other:lineage.filter(row=>!['symmetry-preserving','deliberate-unrestricted'].includes(row.symmetryBranch)).length},familyCoverage, contextFingerprint: context, rounds, population, requestedOffspring: rounds * population, attemptedOffspring: lineage.length,
    acceptedOffspring: offspring.length, returnedCandidates: candidates.length, returnedDiscoveries: discoveries.length, preservedScaffoldOffspring: offspring.filter(r => r.config.exactScaffold).length,
    returnedScaffoldCount: candidates.filter(r => r.config.exactScaffold).length, parentIds: sourceParents, evaluation, descriptorVersion: MINING_DESCRIPTOR_VERSION,
    counts, rejected, failures, history, lineage, archiveSize: archiveRecords.length, limits: MINING_LIMITS,
    selection: 'Attempts are allocated across source families. Three-way novelty tournaments run within each family against k=8 archive-relative descriptor neighbours. Returned candidates reserve one accepted representative per available family, then fill twelve places by farthest-first descriptor diversity. No complexity objective.',
    deduplication: 'Exact seed/map type quotient and duplicate union definitions; descriptor distances below 1e-7 are excluded as redundant. This is not a complete geometric-equivalence test.',
    familyMutation:'Semantic parameters are recompiled only when actual geometry matches the registered recipe, using its original compiler version. Symmetry guidance takes precedence over family explore mode for the guided branch; unrestricted branches may mutate inherited maps and invalidate design metadata. Legacy recipes are never implicitly converted to v2.',
    symmetryPolicy:'Prefer makes a seeded 90% symmetry-preserving choice for verified custom definitions and v2 families, with 10% deliberate unrestricted exploration. Shortlists of at least five reserve one accepted deliberate unrestricted result when available and aim for at least 80% verified symmetry, using existing accepted candidates and preserving family coverage. Strict accepts only independently verified offspring. Unrestricted adds no symmetry constraint. Verification checks actual group, seed, typed maps and root placements; unsupported does not mean proven asymmetric. Novelty distances and scores have no symmetry or complexity bonus.',
    scaffoldMutation: 'Outside a preserved registered family, 50% of mutations of valid port-scaffolds change an endpoint-preserving roll; generic mutations remove old scaffold claims.',
    historicalNoveltyProven: false, warnings: [...(!starters.length ? ['No contractive, uncapped parent survived. Try a smaller evaluation depth or a simpler seed.'] : []),
      ...(symmetryMode==='strict'&&rejected.symmetry?[`${rejected.symmetry} offspring failed the independent symmetry check. Custom and legacy recipes were not converted into another family.`]:[]),
      ...(symmetryMode==='strict'&&!candidates.length?['Strict symmetry produced no verified, distinct, uncapped result within this budget. Choose a verified symmetric family or relax the symmetry mode.']:[]),
      ...(symmetryMode==='prefer'&&starters.some(record=>!record.miningSymmetry.verified&&familyOf(record.config)?.version!=='v2')?['Some custom or legacy parents have no verified group action. Their original equations/version are preserved, so the 90% symmetry-guidance policy cannot apply to those parents.']:[]),
      ...(symmetryMode==='prefer'&&candidates.length>=5&&symmetryCoverage.verified<Math.ceil(candidates.length*.8)?['There were not enough accepted verified alternatives to reach 80% verified symmetry while retaining source-family and exploratory coverage.']:[]),
      ...familyCoverage.filter(f=>!f.accepted).map(f=>`No distinct, uncapped offspring was accepted from ${f.sourceFamilyId??f.group} within this search budget.`),
      ...(groups.length>12?['The twelve-result limit cannot represent more than twelve source-family groups in one shortlist.']:[]),
      'Descriptor novelty is relative to this archive, not mathematical or historical novelty.', 'Finite geometry and numerical contraction checks do not certify all-scale topology.'] };
  onProgress({ phase: 'complete', completed: lineage.length, total: rounds * population, accepted: offspring.length, returned: candidates.length });
  return { candidates, discoveries, archiveRecords, metadata };
}
