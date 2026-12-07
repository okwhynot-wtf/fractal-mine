import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mine,mutateForMining,MINING_SEARCH_VERSION,MINING_EVALUATION,MINING_DESCRIPTOR_VERSION} from '../src/mine/search.js';
import {mine as mineV2} from '../src/mine/search-v2.js';
import {seededRandom} from '../src/discovery/novelty.js';
import {miningGeometryKey,evaluateMiningConfig} from '../src/mine/descriptor.js';
import {createFamily,familyOf,verifyFamilySymmetry} from '../src/families/catalogue.js';
import {constructionFamilies,constructionEntries,createConstruction} from '../src/families/experimental-catalogue.js';
import {createSearchWorkerHandler} from '../src/mine/search-worker.js';
import {endpointGraph} from '../scripts/construction-campaign.mjs';

const json=value=>JSON.parse(JSON.stringify(value));
const keys=result=>result.discoveries.map(record=>miningGeometryKey(record.config)).sort();

test('campaign graph evidence welds shared vertices but does not invent joins at interior crossings',()=>{
  const crossed=endpointGraph([{points:[[-1,0,0],[1,0,0]]},{points:[[0,-1,0],[0,1,0]]}]);assert.equal(crossed.components,2);assert.equal(crossed.cycleRank,0);
  const square=endpointGraph([{points:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,0]]}]);assert.equal(square.components,1);assert.equal(square.cycleRank,1);
  const joined=endpointGraph([{points:[[0,0,0],[1,0,0]]},{points:[[1+1e-10,0,0],[2,0,0]]}]);assert.equal(joined.components,1);assert.equal(joined.cycleRank,0);
});

test('frozen v2 receipts replay through the current worker without migration',()=>{
  assert.equal(createHash('sha256').update(readFileSync(new URL('../src/mine/search-v2.js',import.meta.url),'utf8').replace(/\r\n/g,'\n')).digest('hex'),'80cfd2ee33b2631ff2540694d3dbd96da731bd5194ecb9b79d5fc5459c88e3cf');
  const original=mineV2({parents:[createFamily('crowns')],seed:42,rounds:1,population:3});
  assert.equal(original.receipt.searchVersion,'persistent-mining-v2');assert.deepEqual(mine(json(original.replayOptions)),json(original));
  const messages=[];createSearchWorkerHandler(message=>messages.push(message))({data:{id:'legacy-replay',options:json(original.replayOptions)}});
  assert.deepEqual(messages.at(-1).result,json(original));assert.equal(messages.at(-1).id,'legacy-replay');
});

test('default registered-family mutation geometry stays in the previous search space',()=>{
  const options={parents:[createFamily('crowns'),createFamily('alternating')],seed:701,rounds:1,population:4};
  const previous=mineV2(options),current=mine(options);
  assert.deepEqual(keys(current),keys(previous));assert.equal(current.metadata.ruleMode,'family');
  assert.equal(current.receipt.searchVersion,MINING_SEARCH_VERSION);assert.equal(current.receipt.evaluatorVersion,MINING_DESCRIPTOR_VERSION);
  assert.deepEqual(mine(json(current.replayOptions)),json(current));
  assert.throws(()=>mine({...options,ruleMode:'complexity'}),/ruleMode/);
});

test('all nine new presets are contractive and evaluable within the frozen browser budget',()=>{
  const entries=constructionEntries();assert.equal(entries.length,9);assert.equal(new Set(entries.map(entry=>entry.config.family)).size,3);
  for(const entry of entries){
    const record=evaluateMiningConfig(entry.config,MINING_EVALUATION);
    assert.equal(record.metrics.analysis.valid,true,entry.name);assert.equal(record.metrics.analysis.contractive,true,entry.name);assert.equal(record.metrics.generation.truncated,false,entry.name);
    assert.equal(familyOf(entry.config)?.version,'v3');assert.equal(verifyFamilySymmetry(entry.config).verified,true,entry.name);
  }
});

test('family mode never converts registered mechanisms and prioritizes actual discrete rule changes',()=>{
  let structural=0;
  for(const family of constructionFamilies){
    const parent=createConstruction(family.id);
    for(let i=1;i<=8;i++){
      const child=mutateForMining({id:parent.id,config:parent},seededRandom(i+17),`locked-${family.id}-${i}`,{familyMode:'preserve',ruleMode:'family',symmetryMode:'prefer'});
      assert.equal(familyOf(child.config)?.id,family.id);assert.equal(child.config.design.schema,'fractal-family-v3');
      assert.notEqual(miningGeometryKey(child.config),miningGeometryKey(parent));
      const changed=child.config.lastMutation.changes.filter(change=>change.structural);if(changed.length)structural++;
      if(child.kind==='construction-rule-recompile')assert.ok(changed.length);
    }
  }
  assert.ok(structural>=12,`Discrete mutations should be a substantial share, observed ${structural}/24.`);
});

test('explicit mechanism exploration records real transitions, preserves source coverage and replays',()=>{
  const options={parents:constructionEntries(),ruleMode:'explore',seed:104729,rounds:2,population:12,symmetryMode:'prefer'},result=mine(options);
  assert.deepEqual(mine(json(result.replayOptions)),json(result));assert.equal(result.metadata.ruleMode,'explore');
  const switches=result.discoveries.filter(record=>record.provenance.mutation==='registered-mechanism-switch');assert.ok(switches.length>0);
  for(const record of switches){assert.notEqual(record.provenance.sourceMechanism,record.provenance.mechanism);assert.equal(record.provenance.mechanism,familyOf(record.config)?.id);assert.ok(record.provenance.structuralChanges.some(change=>change.key==='mechanism'));}
  assert.equal(result.metadata.familyCoverage.length,3);for(const row of result.metadata.familyCoverage){assert.ok(row.attempted);assert.ok(row.accepted);assert.ok(row.returned);}
  assert.equal(new Set(result.candidates.map(record=>record.provenance.mechanism)).size,3);assert.ok(result.metadata.mechanismCoverage.every(row=>!row.accepted||row.returned));
  for(const record of result.discoveries){assert.equal(record.metrics.analysis.contractive,true);assert.equal(record.metrics.generation.truncated,false);assert.equal(record.novelty.historicalNoveltyProven,false);}
  assert.ok(result.metadata.lineage.some(row=>row.structuralChanges?.length));assert.equal(result.metadata.failures.length,0);
});

test('strict new-rule search independently verifies actions and retains genuine three-stage grammar',()=>{
  const parent=createConstruction('woven-edges',{stages:3}),threaded=createConstruction('threaded-rings',{recurrence:'three-stage'});
  for(const config of [parent,threaded]){const record=evaluateMiningConfig(config,MINING_EVALUATION);assert.equal(config.components.length,3);assert.equal(record.metrics.grammar.types,3);assert.equal(record.metrics.grammar.period,3);assert.ok(config.rules.every(rule=>rule.from!==rule.to));}
  const result=mine({parents:constructionFamilies.map(f=>createConstruction(f.id)),ruleMode:'explore',symmetryMode:'strict',seed:47,rounds:1,population:9});
  assert.ok(result.discoveries.length>0);for(const record of result.discoveries){assert.equal(record.miningSymmetry.verified,true);assert.equal(verifyFamilySymmetry(record.config).verified,true);}
  const edited=structuredClone(parent);edited.rules[0].translation[0]+=.137;edited.symmetry={verified:true,order:12,status:'asserted'};assert.equal(familyOf(edited),null);
  assert.throws(()=>mutateForMining({id:'edited',config:edited},seededRandom(1),'rejected',{ruleMode:'explore',symmetryMode:'strict'}),error=>error.code==='symmetry-required');
});

test('new-rule opt-in never silently converts an older or custom parent',()=>{
  const original=createFamily('crowns');const child=mutateForMining({id:original.id,config:original},seededRandom(1),'old-child',{ruleMode:'explore',familyMode:'preserve'});
  assert.equal(familyOf(child.config)?.version,'v2');assert.equal(familyOf(child.config)?.id,'crowns');
  const custom=createConstruction('threaded-rings');delete custom.design;
  const variation=mutateForMining({id:'custom-thread',config:custom},seededRandom(3),'custom-child',{ruleMode:'explore',symmetryMode:'strict'});
  assert.equal(familyOf(variation.config),null);assert.equal(variation.kind,'group-compatible-scalar-perturbation');
  assert.deepEqual(variation.config.components,custom.components);
});
