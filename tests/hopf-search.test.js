import test from 'node:test';
import assert from 'node:assert/strict';
import {createFamily,familyOf,verifyFamilySymmetry} from '../src/families/catalogue.js';
import {matchingTrials} from '../src/mine/loom-survey.js';
import {noveltyScores,descriptorDefinitions} from '../src/mine/descriptor.js';
import {loomEntries,study,trialEntry,sweepRows,equalDimensionEntries} from '../src/families/hopf-catalogue.js';
import {createLoom,loomFacts,loomKey,layouts} from '../src/families/hopf-loom.js';
import {loomDistance,loomDescriptor} from '../src/mine/hopf-search.js';
import {mine,LOOM_SEARCH_VERSION,MINING_SEARCH_VERSION} from '../src/mine/search.js';
import {generate} from '../src/engine/generate.js';
import {createRecord,decodeShare,buildShareURL} from '../src/mine/records.js';
import {listJourneyCycles} from '../src/mine/journey.js';

const json=x=>JSON.parse(JSON.stringify(x));
const measured=p=>({metrics:{loom:loomDescriptor(createLoom(p))}});

test('recreate the 20 selected Loom recipes with checked actions and camera routes',()=>{
  const entries=loomEntries();
  assert.equal(entries.length,20);
  assert.equal(study.attempted,11904);
  assert.equal(study.duplicates+study.retained,study.attempted);
  assert.equal(new Set(entries.map(e=>loomKey(e.config))).size,entries.length);
  for(const {config:c} of entries){
    const f=familyOf(json(c)),facts=loomFacts(c);
    assert.equal(f.version,'v4');
    assert.equal(verifyFamilySymmetry(c).valid,facts.order>1);
    assert.deepEqual(createFamily(f.id,f.parameters,{version:f.version}),c);
    assert.ok(facts.stages.every(s=>s.metrics.linkedPairs>0));
    assert.ok(listJourneyCycles(c).routes.length>=3);
    const corrupted=json(c);
    corrupted.rules[4].translation[0]+=.00001;
    assert.equal(familyOf(corrupted),null);
    assert.equal(loomFacts(corrupted),null);
  }
});

test('full sweep preserves source numbers, gaps, filters and trial links',()=>{
  const rows=sweepRows();
  assert.equal(rows.length,study.retained);
  assert.equal(matchingTrials({alternate:'pair'}).length,study.alternating);
  assert.equal(matchingTrials({alternate:'none'}).length,study.singles);
  assert.equal(new Set(rows.map(p=>p.trial)).size,rows.length);
  assert.equal(trialEntry(study.omitted[0]),null);
  assert.equal(trialEntry(0),null);
  const examples=equalDimensionEntries();
  assert.equal(examples.length,5);
  assert.ok(examples.every(e=>e.config.rules.length===28&&loomFacts(e.config).zoom===8));
  const controls=matchingTrials({layout:'fourfold',alternate:'none',pattern:'uniform',roll:'0',extension:'0'});
  assert.equal(controls.length,1);
  assert.equal(controls[0].trial,1);
  assert.deepEqual(trialEntry(1).config,createLoom({roll:0}));
  for(const row of rows.slice(0,12))assert.deepEqual(trialEntry(row.trial).config,createLoom(row));
});

test('mixed archives keep the same wiring score when comparable Loom records exist',()=>{
  const descriptor=descriptorDefinitions.map(()=>0);
  const a={...measured({layout:'chain'}),id:'a',descriptor};
  const b={...measured({layout:'fourfold'}),id:'b',descriptor};
  const unrelated={id:'other',descriptor};
  assert.ok(loomDistance(a,b)>0);
  assert.deepEqual(noveltyScores([a],[unrelated,b],{k:1}),[loomDistance(a,b)]);
  assert.deepEqual(noveltyScores([a],[unrelated]),[0]);
});

test('Fourfold angle returns, quarter-turn deduplication and real variation',()=>{
  for(const [roll,returns] of [[0,1],[45,2],[30,3],[22.5,4],[70,9]]){
    const c=createLoom({roll}),equivalent=createLoom({roll:roll-90});
    assert.equal(loomFacts(c).returns,returns);
    assert.equal(loomKey(c),loomKey(equivalent));
    assert.equal(loomDistance(measured({roll}),measured({roll:roll-90})),0);
    assert.equal(loomKey(c),loomKey(createLoom({roll,alternate:'fourfold',returnRoll:roll-90})));
    assert.notEqual(loomKey(c),loomKey(createLoom({roll:roll+.5})));
  }
  assert.notEqual(loomKey(createLoom({layout:'simple',roll:0})),loomKey(createLoom({layout:'simple',roll:90})));
  assert.equal(new Set(layouts.map(l=>JSON.stringify(measured({layout:l.id}).metrics.loom.vectors))).size,layouts.length);
});

test('the interleaved return uses the product of both edge counts and both scales',()=>{
  const c=createLoom({layout:'triaxial',alternate:'chain',roll:45,returnRoll:0,pattern:'weave'});
  const f=loomFacts(c);
  assert.equal(f.zoom,192);assert.equal(f.maps,4760);assert.equal(f.order,2);
  assert.equal(f.dimension,Math.log(4760)/Math.log(192));
  assert.equal(f.stages[0].metrics.brunnianWitness,1);
  assert.equal(f.stages[1].metrics.brunnianWitness,0);
  const g=generate(c,{depth:2});
  assert.equal(g.curves.length,4760);
  assert.ok(g.curves.every(s=>s.component==='A'&&Math.abs(s.worldScale-1/192)<1e-12));
});

test('longest alternating recipe survives portable sharing and locked-layout search',async()=>{
  const config=createLoom({layout:'cascade',alternate:'crown',extension:16,roll:-37.5,returnRoll:22.5,pattern:'helix'});
  assert.ok(config.rules.length>160);
  const route=listJourneyCycles(config).routes[2];
  const record=await createRecord({config,journeySettings:{cycleId:route.cycleId,loomDepth:3}});
  const url=await buildShareURL(record,'https://example.com/');
  const saved=await decodeShare(url);
  assert.deepEqual(saved,record);assert.equal(familyOf(saved.config).version,'v4');
  const batch=mine({parents:[saved],rounds:1,population:4,ruleMode:'family',symmetryMode:'unrestricted'});
  assert.ok(batch.discoveries.length);
  for(const d of batch.discoveries){
    assert.equal(d.config.design.parameters.layout,'cascade');
    assert.equal(d.config.design.parameters.alternate,'crown');
    assert.equal(d.metrics.generation.truncated,false);
  }
});

test('strict Loom search mixes stages, records its reasons and replays after JSON export',()=>{
  const run=mine({parents:[createLoom()],rounds:2,population:6,seed:901,ruleMode:'explore',symmetryMode:'strict'});
  assert.equal(run.metadata.searchVersion,LOOM_SEARCH_VERSION);
  assert.ok(run.discoveries.some(d=>d.config.components.length===2));
  assert.ok(run.discoveries.every(d=>d.miningSymmetry.verified&&d.noveltyExplanation.differences.length));
  assert.equal(run.metadata.rejected.truncated,0);
  assert.deepEqual(mine(json(run.replayOptions)),run);
  const next=mine({parents:[createLoom()],archive:{records:run.archiveRecords},rounds:1,population:2,seed:902});
  assert.deepEqual(mine(json(next.replayOptions)),next);
  assert.equal(mine({parents:[createFamily('crowns')],rounds:1,population:1}).metadata.searchVersion,MINING_SEARCH_VERSION);
});
