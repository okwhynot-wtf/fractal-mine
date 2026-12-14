import { mutate, seededRandom } from '../discovery/novelty.js';
import {MINING_DESCRIPTOR_VERSION,descriptorDefinitions,evaluateMiningConfig,descriptorDistance,noveltyScores,miningGeometryKey,comparablePeers} from './descriptor.js';
import {analyzeConfig} from '../engine/index.js';
import { compileScaffold, validateScaffold } from '../engine/scaffold.js';
import { IDENTITY,operatorNorm } from '../engine/math.js';
import {createFamily,familyOf,familyEntries,verifyFamilySymmetry} from '../families/catalogue.js';
import {invalidateSourceClaims} from './provenance.js';
import {mine as mineV2} from './search-v2.js';
import {createGraphSearch} from './graph-discovery.js';
import {mutateLoom,loomDistance,LOOM_EVALUATOR} from './hopf-search.js';
import {LOOM_ID,LOOM_VERSION} from '../families/hopf-loom.js';
import {constructionFamilies,constructionEntries} from '../families/experimental-catalogue.js';

export const GRAPH_SEARCH_VERSION='persistent-mining-v5-graphs';
export const LOOM_SEARCH_VERSION='persistent-mining-v4-loom';
export const MINING_LIMITS = Object.freeze({ rounds: 6, population: 24, parents: 24, archive: 160, archiveEvaluations: 48, archiveInputs: 2000, symmetrySegments:512, symmetryRules:160 });
export const MINING_EVALUATION = Object.freeze({ depth: 2, samples: 24, maxCurves: 2400, maxPoints: 80000 });
export {MINING_DESCRIPTOR_VERSION,miningGeometryKey} from './descriptor.js';
export const MINING_SEARCH_VERSION='persistent-mining-v3';
export const MINING_RECEIPT_SCHEMA='loop-lab-mining-input-v3';
const clone = value => JSON.parse(JSON.stringify(value));
const canonical = value => JSON.stringify(value, (_, v) => v && !Array.isArray(v) && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;
const validDescriptor = r => Array.isArray(r?.descriptor) && r.descriptor.length === descriptorDefinitions.length && r.descriptor.every(v => Number.isFinite(v) && v >= 0 && v <= 1)&&Array.isArray(r.descriptorValidity)&&r.descriptorValidity.length===descriptorDefinitions.length&&r.descriptorValidity.every(v=>typeof v==='boolean');
const eligible = r => r.metrics?.analysis?.valid && r.metrics.analysis.contractive && !r.metrics.generation?.truncated && validDescriptor(r);
const compare = (a, b) => (b.noveltyScore ?? 0) - (a.noveltyScore ?? 0) || a.id.localeCompare(b.id);
function fingerprint(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, '0'); }

function boundedInteger(value, name, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) throw new RangeError(`${name} must be an integer from ${min} to ${max}.`);
  return value;
}
function evaluationOptions(options = {}) {
  const e = { ...MINING_EVALUATION, ...options };
  boundedInteger(e.depth, 'Mining depth', 0, 3); boundedInteger(e.samples, 'Mining samples', 8, 64);
  boundedInteger(e.maxCurves, 'Mining curve budget', 1, 10000); boundedInteger(e.maxPoints, 'Mining point budget', 2, 80000);
  return { depth: e.depth, samples: e.samples, maxCurves: e.maxCurves, maxPoints: e.maxPoints };
}
function prepareConfig(input, fallbackId) {
  const raw = input?.config ?? input;
  if (!raw || !Array.isArray(raw.components) || !Array.isArray(raw.rules)) throw new Error('Mining parents need components and rules.');
  if (!raw.components.length || raw.components.length > 16 || !raw.rules.length || raw.rules.length > 192 || (raw.rules.length>160&&familyOf(raw)?.id!==LOOM_ID)) throw new Error('Mining supports 1–16 types and 1–160 rules per parent, or up to 192 for paired Loom layouts.');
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
function ruleModeOption(value='family'){
  if(!['family','explore','graphs'].includes(value))throw new RangeError('ruleMode must be family, explore or graphs.');
  return value;
}
function symmetryModeOption(value='prefer'){
  if(!['prefer','strict','unrestricted'].includes(value))throw new RangeError('symmetryMode must be prefer, strict, or unrestricted.');
  return value;
}
function checkedSymmetry(config){
  const result=verifyFamilySymmetry(config,{maxSegments:MINING_LIMITS.symmetrySegments,maxRules:config.design?.schema===LOOM_VERSION?192:MINING_LIMITS.symmetryRules}),verified=result.valid===true&&result.verified===true;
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
  // Discrete grammar choices deserve their own exploration budget. This changes
  // neither the novelty objective nor the frozen v1/v2 parameter draw schedule.
  if(family.version==='v3'&&rng()<.6){
    const structural=order.filter(i=>controls[i].structural===true);
    if(structural.length){const first=structural[Math.floor(rng()*structural.length)];order.splice(order.indexOf(first),1);order.unshift(first);}
  }
  const changes=[],targetCount=rng()<.25?2:1;
  for(const index of order){const control=controls[index],key=control.key??control.id,before=parameters[key],after=mutateParameter(control,before,rng);
    if(canonical(before)!==canonical(after)){parameters[key]=after;changes.push({key,before,after,...(family.version==='v3'?{structural:control.structural===true}:{})});if(changes.length>=targetCount)break;}
  }
  if(['v2','v3'].includes(family.version)&&requestedSymmetry&&parameters.symmetryMode!==requestedSymmetry){changes.push({key:'symmetryMode',before:parameters.symmetryMode,after:requestedSymmetry});parameters.symmetryMode=requestedSymmetry;}
  if(!changes.length)throw new Error(`Family ${family.id} has no mutable parameter in its declared control bounds.`);
  const config=createFamily(family.id,parameters,{version:family.version??'v1'});
  if(familyOf(config)?.id!==family.id)throw new Error(`Compiled family ${family.id} did not pass its definition validator.`);
  config.id=id;config.name=`${family.name??original.name} · mined variation`;
  config.notes=Array.isArray(config.notes)?config.notes:config.notes?[String(config.notes)]:[];
  const kind=family.version==='v3'&&changes.some(change=>change.structural)?'construction-rule-recompile':'family-parameter-recompile';
  config.lastMutation={parent:parentId,operations:[kind],familyId:family.id,familyVersion:family.version??'v1',changes};
  config.reference=false;config.verifiedReference=false;
  return {config,kind,familyId:family.id,changes};
}

/** An explicit registry transition, never inferred from an edited/custom label. */
function switchConstruction(original,family,rng,id,parentId,requestedSymmetry){
  const choices=constructionFamilies.filter(candidate=>candidate.id!==family.id);
  if(!choices.length)throw new Error('No alternate registered construction mechanism is available.');
  const target=choices[Math.floor(rng()*choices.length)],parameters={...clone(target.defaults??{}),symmetryMode:requestedSymmetry};
  const sourceParameters=original.design.parameters,inherited=[];
  // Preserve an order only when the destination explicitly declares that order.
  // A polyhedral action is not silently reinterpreted as a cyclic action.
  const order=(target.controls??[]).find(control=>control.key==='symmetryOrder');
  if(order?.options?.some(option=>(typeof option==='object'?option.value:option)===sourceParameters.symmetryOrder)){
    parameters.symmetryOrder=sourceParameters.symmetryOrder;inherited.push('symmetryOrder');
  }
  // A bare switch to a destination default is commonly already in the starting
  // catalogue. Change a declared destination control within this same attempt.
  const destination=createFamily(target.id,parameters,{version:'v3'});
  const variation=mutateFamily(destination,target,rng,id,parentId,requestedSymmetry),config=variation.config;
  if(familyOf(config)?.id!==target.id)throw new Error('The destination construction failed its definition validator.');
  config.id=id;config.name=`${target.name} · mechanism variation`;config.reference=false;config.verifiedReference=false;
  const changes=[{key:'mechanism',before:family.id,after:target.id,structural:true},...variation.changes];
  config.lastMutation={parent:parentId,operations:['registered-mechanism-switch'],sourceFamilyId:family.id,familyId:target.id,familyVersion:'v3',changes,inheritedParameters:inherited};
  return {config,kind:'registered-mechanism-switch',familyId:target.id,changes};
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
export function mutateForMining(parent, rng, id, {familyMode='preserve',ruleMode='family',symmetryMode='prefer',graphSearch,selection}={}) {
  modeOption(familyMode);ruleModeOption(ruleMode);symmetryModeOption(symmetryMode);
  const original = prepareConfig(parent, parent.id ?? 'parent');
  const family=familyOf(original),sourceSymmetry=checkedSymmetry(original),canGuide=['v2','v3'].includes(family?.version)||sourceSymmetry.verified;
  if(ruleMode==='graphs'){
    if(family?.id!==LOOM_ID)throw Error('Graph search needs a Hopf Loom parent');
    const proposal=(graphSearch??createGraphSearch([parent])).propose({...parent,config:original},rng,id,symmetryMode,selection);
    return finishMutation(proposal,symmetryMode,proposal.branch);
  }
  if(family?.id===LOOM_ID){
    const child=mutateLoom(original,rng,id,parent.id??original.id,ruleMode,symmetryMode);
    return finishMutation(child,symmetryMode,child.branch);
  }
  const preserveSymmetry=symmetryMode==='strict'||symmetryMode==='prefer'&&canGuide&&rng()<.9;
  const branch=symmetryMode==='unrestricted'?'unrestricted':preserveSymmetry?'symmetry-preserving':canGuide?'deliberate-unrestricted':family?.version==='v1'?'legacy-version-preserved':'custom-unrestricted';
  if(family?.version==='v3'){
    const mode=preserveSymmetry?(symmetryMode==='strict'?'strict':'prefer'):'unrestricted';
    const switched=ruleMode==='explore'&&rng()<.25;
    const result=switched?switchConstruction(original,family,rng,id,parent.id??original.id,mode):mutateFamily(original,family,rng,id,parent.id??original.id,mode);
    return finishMutation(result,symmetryMode,branch);
  }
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

/** Keep successful new mechanisms visible as well as their source lineages. */
function constructionCoverage(candidates,ordered,symmetryMode){
  const mechanism=record=>record.provenance?.mechanism??null;
  const mechanisms=[...new Set(ordered.map(mechanism).filter(id=>constructionFamilies.some(f=>f.id===id)))];
  for(const target of mechanisms){
    if(candidates.some(record=>mechanism(record)===target))continue;
    const options=ordered.filter(record=>mechanism(record)===target).sort((a,b)=>(symmetryMode==='unrestricted'?0:Number(b.miningSymmetry?.verified)-Number(a.miningSymmetry?.verified))||compare(a,b));
    for(const option of options){
      if(candidates.length<12){candidates.push(option);break;}
      const index=candidates.findIndex(current=>{
        if(symmetryMode==='prefer'&&current.provenance.symmetryBranch==='deliberate-unrestricted'&&!current.miningSymmetry?.verified)return false;
        const sourceSafe=current.provenance.familyGroup===option.provenance.familyGroup||candidates.filter(r=>r.provenance.familyGroup===current.provenance.familyGroup).length>1;
        return sourceSafe&&candidates.filter(r=>mechanism(r)===mechanism(current)).length>1;
      });
      if(index>=0){candidates[index]=option;break;}
    }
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
/** Compact first-campaign request; current templates belong in parents, not this legacy archive. */
export function prepareBootstrapArchive(records,{evaluation=MINING_EVALUATION,count=MINING_LIMITS.archiveEvaluations}={}){
  if(!Array.isArray(records))throw new TypeError('Bootstrap records must be an array.');
  boundedInteger(count,'Bootstrap size',1,MINING_LIMITS.archiveEvaluations);
  const selected=spreadInputs(records,count);
  return {records:selected.map((record,i)=>({id:record.id??record.config?.id??`bootstrap-${i+1}`,config:prepareConfig(record,`bootstrap-${i+1}`)})),evaluation:evaluationOptions(evaluation),cacheTrusted:false,bootstrap:{inputCount:records.length,selectedCount:selected.length,omittedCount:records.length-selected.length,method:'Deterministic evenly spaced legacy configurations; current templates are separate starting parents.'}};
}
function stamp(record, evaluation) {
  record.miningEvaluation = { ...evaluation }; record.miningDescriptorVersion = MINING_DESCRIPTOR_VERSION;
  record.miningDefinitionFingerprint=fingerprint(miningGeometryKey(record.config));
  record.miningSymmetry=checkedSymmetry(record.config);
  delete record.preview; delete record.configuration; delete record.finiteValidation;
  record.novelty = { ...record.novelty, historicalNoveltyProven: false, confidence: 'low', description: 'Archive-relative descriptor novelty only; mathematical and historical novelty are unverified.' };
  return record;
}

function explainNovelty(record,known){
  let nearest=null,distance=Infinity;
  for(const other of comparablePeers(record,known)){const d=descriptorDistance(record,other);if(d<distance-1e-14||Math.abs(d-distance)<=1e-14&&other.id.localeCompare(nearest?.id??'')<0){nearest=other;distance=d;}}
  const scope=nearest&&loomDistance(record,nearest)!==null?
    'Closest comparable Hopf Loom in the working archive and starting parents before this run.':
    'Nearest evaluated definition in the working archive and starting parents before this run. Finite descriptor comparison only.';
  if(!nearest)return {scope,nearest:null,differences:[],historicalNovelty:false};
  const loomDifferences=[];
  if(loomDistance(record,nearest,loomDifferences)!==null){
    const ranked=loomDifferences.sort((a,b)=>b.weightedContribution-a.weightedContribution);
    const differences=ranked.filter((d,i)=>ranked.findIndex(item=>item.name===d.name)===i).slice(0,4);
    return {scope,nearest:{id:nearest.provenance?.sourceId??nearest.id,recordId:nearest.id,name:nearest.name,distance},differences,evaluator:LOOM_EVALUATOR,historicalNovelty:false};
  }
  const joint=descriptorDefinitions.map((d,i)=>({d,i})).filter(({i})=>record.descriptorValidity?.[i]!==false&&nearest.descriptorValidity?.[i]!==false),weight=joint.reduce((sum,{d})=>sum+d.weight,0);
  const differences=joint.map(({d,i})=>({name:d.name,label:d.label??d.name.replaceAll('-',' '),value:record.descriptor[i],neighbourValue:nearest.descriptor[i],difference:record.descriptor[i]-nearest.descriptor[i],weightedContribution:weight?d.weight*(record.descriptor[i]-nearest.descriptor[i])**2/weight:0})).filter(d=>d.weightedContribution>1e-16).sort((a,b)=>b.weightedContribution-a.weightedContribution||a.name.localeCompare(b.name)).slice(0,4);
  return {scope,nearest:{id:nearest.provenance?.sourceId??nearest.id,recordId:nearest.id,name:nearest.name??nearest.id,family:nearest.family??'custom',distance:Number.isFinite(distance)?distance:null},differences,unassessedFeatures:descriptorDefinitions.filter((_,i)=>record.descriptorValidity?.[i]===false||nearest.descriptorValidity?.[i]===false).map(d=>d.name),historicalNovelty:false};
}
function receiptCore(receipt){const {inputFingerprint,...core}=receipt;return core;}
function sealReceipt(core){return {...clone(core),inputFingerprint:fingerprint(canonical(core))};}
function recordVersion(record){return record?.miningDescriptorVersion??record?.descriptorVersion;}
// Imported recipes may reuse a human label. Only the same record is self, not
// every distinct equation that happens to have that label.
function scoreRecords(records,archive=[],options={k:8}){
  const self=new Set(records);
  return noveltyScores(records.map((record,i)=>({...record,id:`score-${i}`})),archive.filter(record=>!self.has(record)).map((record,i)=>({...record,id:`reference-${i}`})),options);
}

/** Saved v2 receipts dispatch to an unchanged implementation, not a migration. */
export function mine(options={},onProgress=()=>{}){
  if(options?.replayInput?.searchVersion==='persistent-mining-v2')return mineV2(options,onProgress);
  return mineCurrent(options,onProgress);
}

/** Pure bounded search; persist replayOptions and the complete result for a campaign. */
function mineCurrent({parents=[],archive=[],seed=20261207,rounds=3,population=12,familyMode='preserve',ruleMode='family',symmetryMode='prefer',selection='novelty',evaluation:requestedEvaluation=MINING_EVALUATION,replayInput}={},onProgress=()=>{}){
  modeOption(familyMode);ruleModeOption(ruleMode);symmetryModeOption(symmetryMode);
  if(!['novelty','random'].includes(selection))throw new RangeError('selection must be novelty or random.');
  boundedInteger(rounds,'Mining rounds',1,MINING_LIMITS.rounds);boundedInteger(population,'Mining population',1,MINING_LIMITS.population);
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Mining seed must be an unsigned 32-bit integer.');
  if(!Array.isArray(parents))throw new TypeError('Mining parents must be an array.');
  const hasLoom=inputs=>Array.isArray(inputs)&&inputs.some(r=>(r?.config??r)?.design?.schema===LOOM_VERSION);
  const graphMode=ruleMode==='graphs';
  const useLoom=graphMode||(replayInput?replayInput.searchVersion===LOOM_SEARCH_VERSION:hasLoom(parents)||hasLoom(archive?.records??archive));
  const searchVersion=graphMode?GRAPH_SEARCH_VERSION:useLoom?LOOM_SEARCH_VERSION:MINING_SEARCH_VERSION;
  const requested=useLoom&&requestedEvaluation===MINING_EVALUATION?{...requestedEvaluation,maxCurves:10000}:requestedEvaluation;
  const evaluation=evaluationOptions(requested),settings={seed,rounds,population,familyMode,ruleMode,symmetryMode,selection,evaluation};
  const counts={parentEvaluations:0,archiveEvaluations:0,archiveCurrentReevaluations:0,archiveStaleEvaluations:0,archiveReused:0,offspringEvaluations:0};
  const rejected={invalid:0,noncontractive:0,truncated:0,duplicateDefinition:0,redundantDescriptor:0,symmetry:0};
  const failures=[],rejectionReasons=[],lineage=[],history=[];
  let archiveCoverage,reference=[],preparedParents=[],receipt;
  let lastRejection=null;
  const evaluate=(config,stage)=>{
    counts[`${stage}Evaluations`]++;lastRejection=null;
    try{
      const record=evaluateMiningConfig(config,evaluation);
      if(!record.metrics.analysis.valid||!validDescriptor(record)){rejected.invalid++;lastRejection='invalid configuration or descriptor';}
      else if(!record.metrics.analysis.contractive){rejected.noncontractive++;lastRejection='noncontractive';}
      else if(record.metrics.generation.truncated){rejected.truncated++;lastRejection='incomplete finite evaluation';}
      if(lastRejection){rejectionReasons.push({stage,id:config.id,reason:lastRejection});return null;}
      return stamp(record,evaluation);
    }catch(error){rejected.invalid++;lastRejection=error.message;failures.push({stage,id:config.id,message:error.message});rejectionReasons.push({stage,id:config.id,reason:error.message});return null;}
  };
  if(replayInput){
    if(replayInput.schema!==MINING_RECEIPT_SCHEMA||replayInput.evaluatorVersion!==MINING_DESCRIPTOR_VERSION||replayInput.searchVersion!==searchVersion)throw new Error('This replay receipt uses a different search or evaluator version. Start an explicit re-evaluation run instead.');
    if(canonical(replayInput.settings)!==canonical(settings))throw new Error('Replay settings differ from the recorded run.');
    if(replayInput.inputFingerprint!==fingerprint(canonical(receiptCore(replayInput))))throw new Error('The replay input receipt is damaged or has been changed.');
    if(!Array.isArray(replayInput.reference)||replayInput.reference.length>MINING_LIMITS.archive||!Array.isArray(replayInput.parents)||replayInput.parents.length>MINING_LIMITS.parents)throw new Error('Replay inputs exceed the working-set limits.');
    receipt=clone(replayInput);const audit=receipt.inputAudit;
    if(!audit||!audit.counts||!audit.rejected||!Array.isArray(audit.failures)||!Array.isArray(audit.rejectionReasons))throw new Error('Replay input audit is missing.');
    Object.assign(counts,audit.counts);Object.assign(rejected,audit.rejected);failures.push(...audit.failures);rejectionReasons.push(...audit.rejectionReasons);archiveCoverage=clone(audit.archiveCoverage);
    for(const prior of receipt.reference){
      const config=prepareConfig(prior,prior.id),fresh=stamp(evaluateMiningConfig(config,evaluation),evaluation);
      if(recordVersion(prior)!==MINING_DESCRIPTOR_VERSION||!eligible(fresh)||canonical(fresh.descriptor)!==canonical(prior.descriptor)||canonical(fresh.descriptorValidity)!==canonical(prior.descriptorValidity)||canonical(fresh.metrics)!==canonical(prior.metrics))throw new Error(`Replay reference ${prior.id} no longer matches its independently evaluated recipe.`);
      reference.push(clone(prior));
    }
    preparedParents=receipt.parents.map((config,i)=>prepareConfig(config,`parent-${i+1}`));
  }else{
    const inputs=Array.isArray(archive)?archive:archive?.records;
    if(!Array.isArray(inputs))throw new TypeError('Archive must be records or {records,evaluation}.');
    const inheritedEvaluation=Array.isArray(archive)?null:archive.evaluation,cacheTrusted=!Array.isArray(archive)&&archive.cacheTrusted===true;
    const considered=spreadInputs(inputs,MINING_LIMITS.archiveInputs),current=[],stale=[];
    for(const [index,input] of considered.entries()){
      const priorSettings=input?.miningEvaluation??input?.evaluation??inheritedEvaluation;
      const matching=recordVersion(input)===MINING_DESCRIPTOR_VERSION&&priorSettings&&Object.keys(evaluation).every(key=>priorSettings[key]===evaluation[key]);
      (matching?current:stale).push({input,index,current:!!matching});
    }
    const selectedCurrent=spreadInputs(current,MINING_LIMITS.archive),selectedStale=spreadInputs(stale,MINING_LIMITS.archiveEvaluations),selected=[...selectedCurrent,...selectedStale].sort((a,b)=>a.index-b.index);
    archiveCoverage={inputCount:inputs.length,consideredCount:considered.length,selectedCurrent:selectedCurrent.length,selectedStale:selectedStale.length,omittedInputLimit:inputs.length-considered.length,omittedCurrentLimit:current.length-selectedCurrent.length,omittedStaleLimit:stale.length-selectedStale.length,omittedWorkingSet:0,parentInputsOmitted:0,workingCount:0,cacheTrusted,bootstrap:!Array.isArray(archive)?archive.bootstrap??null:null};
    const unique=new Set(),evaluated=[];
    for(const [index,row] of selected.entries()){
      try{
        const config=prepareConfig(row.input,`archive-${row.index+1}`);let record;
        const definitionFingerprint=fingerprint(miningGeometryKey(config));
        if(cacheTrusted&&row.current&&eligible(row.input)&&row.input.miningDefinitionFingerprint===definitionFingerprint){
          const analysis=analyzeConfig(config);
          if(!analysis.valid||!analysis.contractive){rejected[analysis.valid?'noncontractive':'invalid']++;rejectionReasons.push({stage:'archive',id:config.id,reason:'cached recipe failed independent validity/contraction check'});continue;}
          record=stamp({...clone(row.input),config,metrics:{...clone(row.input.metrics),analysis}},evaluation);counts.archiveReused++;
        }else{
          counts[row.current?'archiveCurrentReevaluations':'archiveStaleEvaluations']++;
          record=evaluate(config,'archive');
        }
        if(record){const key=miningGeometryKey(record.config);if(unique.has(key)){rejected.duplicateDefinition++;rejectionReasons.push({stage:'archive',id:record.id,reason:'duplicate definition'});}else{unique.add(key);evaluated.push(record);}}
      }catch(error){rejected.invalid++;failures.push({stage:'archive',id:row.input?.id??null,message:error.message});rejectionReasons.push({stage:'archive',id:row.input?.id??null,reason:error.message});}
      onProgress({phase:'archive',completed:index+1,total:selected.length,reused:counts.archiveReused});
    }
    reference=diverse(evaluated,MINING_LIMITS.archive,0);archiveCoverage.omittedWorkingSet=evaluated.length-reference.length;archiveCoverage.workingCount=reference.length;
    let inputsForParents=parents;
    if(!inputsForParents.length&&reference.length)inputsForParents=diverse(reference,MINING_LIMITS.parents,0);
    if(!inputsForParents.length)inputsForParents=ruleMode==='explore'?constructionEntries():familyEntries();
    const selectedParents=spreadInputs(inputsForParents,MINING_LIMITS.parents);archiveCoverage.parentInputsOmitted=inputsForParents.length-selectedParents.length;
    for(const [index,input] of selectedParents.entries())try{preparedParents.push(prepareConfig(input,`parent-${index+1}`));}catch(error){rejected.invalid++;failures.push({stage:'parent-input',id:input?.id??null,message:error.message});rejectionReasons.push({stage:'parent-input',id:input?.id??null,reason:error.message});}
    receipt=sealReceipt({schema:MINING_RECEIPT_SCHEMA,evaluatorVersion:MINING_DESCRIPTOR_VERSION,searchVersion,settings,reference,parents:preparedParents,inputAudit:{counts,rejected,failures,rejectionReasons,archiveCoverage},scope:'Exact bounded effective search inputs. Original request counts and exclusions are preserved; raw user request is stored separately by the campaign session.'});
  }
  const context=fingerprint(canonical({settings,evaluator:MINING_DESCRIPTOR_VERSION,search:searchVersion,reference:reference.map(r=>({id:r.id,config:r.config,descriptor:r.descriptor,validity:r.descriptorValidity})),parents:preparedParents}));
  let memory=reference.map(clone);const starters=[],sourceParents=[],parentKeys=new Set();
  for(const [index,parentConfig] of preparedParents.entries()){
    const config=clone(parentConfig),sourceId=config.id,key=miningGeometryKey(config);
    if(parentKeys.has(key)){rejected.duplicateDefinition++;rejectionReasons.push({stage:'parent',id:sourceId,reason:'duplicate definition'});continue;}
    parentKeys.add(key);config.id=`MINE-PARENT-${context}-${index+1}`;
    const record=evaluate(config,'parent');
    if(record){const registered=familyOf(config),familyGroup=registered?`family:${registered.id}`:`ancestry:${config.family}`;record.provenance={stage:'mine-parent',sourceId,rootParent:sourceId,familyGroup,sourceFamilyId:registered?.id??null};starters.push(record);sourceParents.push(sourceId);}
    onProgress({phase:'parents',completed:index+1,total:preparedParents.length,accepted:starters.length});
  }
  if(graphMode&&(!starters.length||starters.some(r=>!r.metrics.loom)))throw Error('Choose Hopf Loom or a Loom find to grow new graphs.');
  memory=memory.filter(r=>!parentKeys.has(miningGeometryKey(r.config)));
  const known=[...memory,...starters],seen=new Set([...memory.map(r=>miningGeometryKey(r.config)),...parentKeys]),offspring=[],groups=[...new Set(starters.map(r=>r.provenance.familyGroup))];
  const graphSearch=graphMode?createGraphSearch(known):null;
  const scorePool=pool=>{const scores=scoreRecords(pool,memory,{k:8});pool.forEach((r,i)=>{r.noveltyScore=scores[i];r.rankings.structuralNovelty=scores[i];});};
  for(let round=1;round<=rounds&&starters.length;round++){
    const pool=[...starters,...offspring];scorePool(pool);let accepted=0;
    for(let index=0;index<population;index++){
      const familyGroup=groups[((round-1)*population+index)%groups.length],familyPool=pool.filter(r=>r.provenance.familyGroup===familyGroup);
      const parentDrawSeed=parseInt(fingerprint(canonical({seed,round,index,stream:'parent-v2'})),16),mutationSeed=parseInt(fingerprint(canonical({seed,round,index,stream:'mutation-v2'})),16);
      const parentRandom=seededRandom(parentDrawSeed),tournament=Array.from({length:3},()=>familyPool[Math.floor(parentRandom()*familyPool.length)]);
      const parent=selection==='random'?tournament[0]:tournament.sort(compare)[0],id=`MINE-${seed}-${context}-${String(round).padStart(2,'0')}-${String(index+1).padStart(2,'0')}`;
      const ancestry={id,parent:parent.provenance.stage==='mine-parent'?parent.provenance.sourceId:parent.id,rootParent:parent.provenance.rootParent,familyGroup,sourceFamilyId:parent.provenance.sourceFamilyId,round,index:index+1,parentDrawSeed,mutationSeed};
      try{
        const {config,kind,symmetry,symmetryBranch,remember}=mutateForMining(parent,seededRandom(mutationSeed),id,{familyMode,ruleMode,symmetryMode,graphSearch,selection});
        Object.assign(ancestry,{mutation:kind,symmetryBranch,symmetryVerified:symmetry.verified,ruleMode,sourceMechanism:familyOf(parent.config)?.id??null,mechanism:familyOf(config)?.id??null,structuralChanges:clone((config.lastMutation?.changes??[]).filter(change=>change.structural===true))});
        // Evaluate each constructed offspring before duplicate rejection: matched runs
        // receive the same bounded attempt/evaluation schedule, with exceptions reported.
        const record=evaluate(config,'offspring'),key=miningGeometryKey(config);
        if(!record)ancestry.rejected=lastRejection??'failed evaluation';
        else if(seen.has(key)){rejected.duplicateDefinition++;ancestry.rejected='duplicate definition';}
        else{remember?.();seen.add(key);record.provenance={stage:'mining',seed,...ancestry};offspring.push(record);accepted++;}
      }catch(error){if(error.code==='symmetry-required'){rejected.symmetry++;Object.assign(ancestry,{rejected:'unverified symmetry',symmetryBranch:error.symmetryBranch,symmetryVerified:false});}else{rejected.invalid++;failures.push({stage:'mutation',id,message:error.message});ancestry.rejected=error.message;}}
      if(ancestry.rejected)rejectionReasons.push({stage:'offspring',id,reason:ancestry.rejected});
      lineage.push(ancestry);onProgress({phase:'search',round,rounds,completed:(round-1)*population+index+1,total:rounds*population,accepted:offspring.length});
    }
    history.push({round,attempted:population,accepted});
  }
  const all=[...memory,...starters,...offspring],scores=scoreRecords(all,[],{k:8});all.forEach((r,i)=>{r.noveltyScore=scores[i];r.rankings.structuralNovelty=scores[i];});
  for(const record of offspring)record.noveltyExplanation=explainNovelty(record,known);
  const ordered=[...offspring].sort(compare),candidates=familyBalancedSelection(ordered,12,groups);
  const preserved=ordered.find(r=>r.config.exactScaffold&&r.metrics.analysis.connectivity?.pathConnected);
  if(preserved&&!candidates.some(r=>r.config.exactScaffold)){const i=candidates.findIndex(r=>r.provenance.familyGroup===preserved.provenance.familyGroup);if(i>=0)candidates[i]=preserved;else if(candidates.length<12)candidates.push(preserved);}
  if(symmetryMode==='prefer')preferSymmetryCoverage(candidates,ordered);
  if(offspring.some(r=>r.config.design?.schema==='fractal-family-v3'))constructionCoverage(candidates,ordered,symmetryMode);
  const recommended=new Set(candidates.map(r=>r.id)),discoveries=[...candidates,...ordered.filter(r=>!recommended.has(r.id))];
  const archiveRecords=diverse([...all].sort(compare),MINING_LIMITS.archive).map(r=>stamp(r,evaluation));
  const symmetryCounts=records=>({verified:records.filter(r=>r.miningSymmetry?.verified).length,unrestricted:records.filter(r=>!r.miningSymmetry?.verified).length,total:records.length});
  const symmetryCoverage=symmetryCounts(candidates),familyCoverage=groups.map(group=>({group,sourceFamilyId:starters.find(r=>r.provenance.familyGroup===group).provenance.sourceFamilyId,parents:starters.filter(r=>r.provenance.familyGroup===group).length,attempted:lineage.filter(r=>r.familyGroup===group).length,accepted:offspring.filter(r=>r.provenance.familyGroup===group).length,returned:candidates.filter(r=>r.provenance.familyGroup===group).length}));
  const omitted=archiveCoverage.omittedInputLimit+archiveCoverage.omittedCurrentLimit+archiveCoverage.omittedStaleLimit+archiveCoverage.omittedWorkingSet;
  const mechanismCoverage=constructionFamilies.map(family=>({mechanism:family.id,attempted:lineage.filter(row=>row.mechanism===family.id).length,accepted:offspring.filter(record=>record.provenance.mechanism===family.id).length,returned:candidates.filter(record=>record.provenance.mechanism===family.id).length})).filter(row=>row.attempted||row.accepted);
  const metadata={seed,familyMode,ruleMode,symmetryMode,selectionMode:selection,evaluatorVersion:MINING_DESCRIPTOR_VERSION,searchVersion,contextFingerprint:context,inputFingerprint:receipt.inputFingerprint,rounds,population,evaluation,descriptorVersion:MINING_DESCRIPTOR_VERSION,
    requestedOffspring:rounds*population,attemptedOffspring:lineage.length,acceptedOffspring:offspring.length,returnedCandidates:candidates.length,returnedDiscoveries:discoveries.length,archiveSize:archiveRecords.length,archiveCoverage,
    counts,rejected,rejectionReasons,failures,history,lineage,parentIds:sourceParents,familyCoverage,mechanismCoverage,symmetryCoverage,symmetryOffspring:symmetryCounts(offspring),symmetryParents:symmetryCounts(starters),symmetryAttempts:{preserving:lineage.filter(r=>r.symmetryBranch==='symmetry-preserving').length,deliberateUnrestricted:lineage.filter(r=>r.symmetryBranch==='deliberate-unrestricted').length,other:lineage.filter(r=>!['symmetry-preserving','deliberate-unrestricted'].includes(r.symmetryBranch)).length},
    preservedScaffoldOffspring:offspring.filter(r=>r.config.exactScaffold).length,returnedScaffoldCount:candidates.filter(r=>r.config.exactScaffold).length,limits:MINING_LIMITS,
    sourceLineage:{workingReferenceIds:receipt.reference.map(r=>r.id),preparedParentIds:receipt.parents.map(r=>r.id),recipeVersions:[...new Set(receipt.parents.map(c=>c.design?.schema??'explicit custom recipe'))]},
    selection:`Attempts are allocated across source families. ${selection==='random'?'Uniform parent selection (benchmark baseline)':'Three-way k=8 archive-relative novelty tournaments'} uses independent per-slot parent and mutation random streams. Recommendations preserve family coverage and fill by descriptor diversity. No complexity objective.`,
    deduplication:'Versioned sufficient numerical geometry/equation key only. Zero or small descriptor distance never rejects a distinct definition: finite measurements and unknown masks cannot prove equivalence. This is not complete attractor equivalence or ambient-isotopy testing.',
    familyMutation:'Registered recipes retain their compiler version. Semantic recompilation requires an actual geometry match; custom edits use inherited rules. Legacy recipes are never implicitly converted to v2.',
    ...(graphMode?{graphSearch:{...graphSearch.stats,policy:'Grow 2–4 lattice frames, rotate the motif and attach it to the spine. Exclude rigid grid duplicates and compare wiring against the twelve reference layouts, the working archive and this batch.'}}:{}),
    ...(useLoom?{loomEvaluator:LOOM_EVALUATOR,loomPolicy:'Keep layouts locks both stages. Explore mixes port-aligned layouts with common symmetry where possible. Within Loom, use wiring, link witnesses, transport and angular distributions in stage order, reducing equivalent child rolls by the common rotation group.'}:{}),
    constructionRulePolicy:'Family mode keeps each registered v3 mechanism. Explore allows a seeded 25% switch among the three registered v3 mechanisms. Within-mechanism mutations prioritize a declared discrete structural control in 60% of attempts. V1/v2 and custom equations are never implicitly converted to v3. Lineage records source and resulting mechanisms; successful mechanisms and source families are kept visible where the shortlist budget permits. No score bonus or historical novelty claim is attached to a mechanism change.',
    symmetryPolicy:'Prefer uses a seeded 90% guided choice and 10% deliberate unrestricted choice where a group action is available. Shortlists of at least five retain one accepted exploratory result and aim for 80% verified symmetry while keeping families represented. Strict requires actual numerical group/seed/map/root verification. Novelty distances and scores have no symmetry or complexity bonus.',
    cachePolicy:'Exact evaluator/settings/definition matching is required for explicit trusted in-memory reuse. Untrusted current checkpoints up to 160 are re-evaluated completely. At most 48 uniformly selected stale or unstamped inputs are migrated; omissions are reported. Replay independently verifies its recorded reference.',
    historicalNoveltyProven:false,warnings:[...(omitted?[`${omitted} archive inputs were outside the bounded effective context; inspect archiveCoverage. Their records are not deleted from the campaign.`]:[]),...(!starters.length?['No contractive, uncapped parent survived.']:[]),...(symmetryMode==='strict'&&rejected.symmetry?[`${rejected.symmetry} offspring failed independent symmetry checks; no implicit family conversion was performed.`]:[]),...(symmetryMode==='strict'&&!candidates.length?['Strict symmetry produced no verified, distinct, uncapped result within this budget.']:[]),...(symmetryMode==='prefer'&&starters.some(r=>!r.miningSymmetry.verified&&!['v2','v3','v4'].includes(familyOf(r.config)?.version))?['Some custom or legacy parents lack a verified group action; original equations and versions are retained.']:[]),...(symmetryMode==='prefer'&&candidates.length>=5&&symmetryCoverage.verified<Math.ceil(candidates.length*.8)?['Accepted alternatives could not reach 80% verified symmetry while retaining family and exploratory coverage.']:[]),...familyCoverage.filter(f=>!f.accepted).map(f=>`No distinct, uncapped offspring was accepted from ${f.sourceFamilyId??f.group} in this budget.`),...mechanismCoverage.filter(row=>row.accepted&&!row.returned).map(row=>`Accepted ${row.mechanism} variations did not fit all shortlist coverage constraints; they remain in discoveries.`),'Descriptor novelty is relative to the effective archive, not historical novelty.','Finite measurements do not certify infinite topology.']};
  const replayOptions={...settings,replayInput:receipt};
  onProgress({phase:'complete',completed:lineage.length,total:rounds*population,accepted:offspring.length,returned:candidates.length});
  return clone({candidates,discoveries,archiveRecords,metadata,receipt,replayOptions});
}
