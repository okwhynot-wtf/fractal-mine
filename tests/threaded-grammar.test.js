import test from 'node:test';
import assert from 'node:assert/strict';
import {build,definition,verifyThreading,THREADING_LIMITS} from '../src/families/threaded-grammar.js';
import {verifyFamilySymmetry} from '../src/families/symmetry.js';
import {evaluateMiningConfig,miningGeometryKey} from '../src/mine/descriptor.js';
import {linkingNumber,applyAffine,compose} from '../src/engine/index.js';

const recipe=(parameters={})=>({id:'test-threading',name:'Threading test',family:definition.id,...build(parameters)});
const polygon=seed=>({points:seed.edges[0].map(i=>seed.vertices[i]),closed:true});
const transform=(curve,map)=>({points:curve.points.map(point=>applyAffine(map,point)),closed:true});

test('threading is between a single retained parent loop and every immediate child',()=>{
  const config=recipe(),evidence=verifyThreading(config);
  assert.equal(config.components.length,1);assert.equal(config.components[0].seed.edges.length,1);
  assert.equal(config.constructionMode,'condensation');assert.equal(evidence.valid,true);assert.equal(evidence.verified,true);assert.equal(evidence.threaded,true);
  assert.equal(evidence.classification,'threaded');assert.equal(evidence.coverage.parentChildPairsChecked,config.rules.length);
  assert.ok(evidence.pairs.every(pair=>pair.reliable&&pair.disjoint&&Math.abs(pair.linkNumber)===1&&pair.clearanceLowerBound>1e-5));
  assert.equal(evidence.siblingClearance.complete,true);assert.equal(evidence.siblingClearance.allDisjoint,true);
  const measured=evaluateMiningConfig(config);
  assert.equal(measured.metrics.seed.cycles,1);assert.equal(measured.metrics.seed.links,0,'the seed alone is not a prebuilt Hopf pair');
  assert.equal(measured.metrics.rootLinkedPairs,0,'cross-generation evidence is genuinely separate from root/seed linking');
  assert.match(evidence.scope,/does not certify global disjointness/);
});

test('outside is an explicit separated unlinked control, checked from geometry',()=>{
  const config=recipe({threading:'outside',recurrence:'three-stage'}),evidence=verifyThreading(config);
  assert.equal(evidence.verified,true);assert.equal(evidence.threaded,false);assert.equal(evidence.classification,'separated-unlinked');
  assert.ok(evidence.pairs.every(pair=>pair.linkNumber===0&&pair.boundingBallSeparation>0&&pair.clearanceLowerBound>0));
  config.construction.threading='through';config.threadingEvidence={threaded:true};
  assert.equal(verifyThreading(config).classification,'separated-unlinked','a cached label cannot turn separated polygons into a link');
});

test('three public presets retain actual recurrence periods and fit uniform mining budgets',()=>{
  const keys=[];
  for(const [i,variant]of definition.variants.entries()){
    const config=recipe(variant.parameters),record=evaluateMiningConfig(config,{depth:2,samples:24,maxCurves:2400,maxPoints:80000});
    assert.equal(verifyFamilySymmetry(config).verified,true);assert.equal(verifyThreading(config).threaded,true);
    assert.equal(record.metrics.grammar.period,i+1);assert.equal(record.metrics.grammar.types,i+1);
    assert.equal(record.metrics.generation.truncated,false);assert.equal(record.metrics.analysis.contractive,true);
    keys.push(miningGeometryKey(config));
  }
  assert.equal(new Set(keys).size,3);
  assert.ok(['threading','recurrence','symmetryOrder'].every(key=>definition.controls.find(c=>c.key===key).structural));
});

test('admissible size, lean and order extremes preserve linked clearances across all stages',()=>{
  for(const n of [2,3,4,5,6,8,12])for(const childSize of [.3,.8])for(const lean of [-35,35]){
    const config=recipe({symmetryOrder:String(n),childSize,lean,recurrence:'three-stage'}),evidence=verifyThreading(config);
    assert.equal(evidence.threaded,true,`${n}/${childSize}/${lean}: ${JSON.stringify(evidence.errors)}`);
    assert.equal(evidence.coverage.parentChildPairsChecked,3*n);assert.equal(evidence.siblingClearance.allDisjoint,true);
    assert.ok(evidence.coverage.segmentPairWork<=THREADING_LIMITS.maxTotalSegmentPairs);
  }
  const largest=evaluateMiningConfig(recipe({symmetryOrder:'12',recurrence:'three-stage'}),{depth:2,samples:24,maxCurves:2400,maxPoints:80000});
  assert.equal(largest.metrics.generation.truncated,false);assert.equal(largest.metrics.generation.pointCount,45216);
});

test('selected parent-child links persist at a second actual affine address',()=>{
  const config=recipe({recurrence:'three-stage',symmetryOrder:'4',lean:25});
  const first=config.rules.find(rule=>rule.from==='A'),second=config.rules.find(rule=>rule.from==='B');
  const localParent=polygon(config.components.find(c=>c.id==='B').seed),localChild=polygon(config.components.find(c=>c.id==='C').seed);
  const evidence=linkingNumber(transform(localParent,first),transform(localChild,compose(first,second)),{maxSegmentPairs:20000});
  assert.equal(evidence.reliable,true);assert.equal(Math.abs(evidence.value),1);assert.ok(evidence.minDistance>1e-5);
});

test('unrestricted placement breaks actual cyclic symmetry without erasing local threading',()=>{
  const config=recipe({symmetryMode:'unrestricted',recurrence:'alternating',symmetryOrder:'5',lean:35});
  assert.equal(config.symmetryAction,undefined);assert.equal(verifyFamilySymmetry(config).verified,false);
  assert.equal(verifyThreading(config).threaded,true);
  assert.equal(verifyFamilySymmetry(recipe({symmetryMode:'strict'})).verified,true);
});

test('edited maps, roots and self-intersecting seeds cannot inherit cached threading claims',()=>{
  const moved=recipe();moved.rules[0].translation=[10,0,0];moved.construction.threading='through';
  assert.equal(verifyThreading(moved).threaded,false);assert.equal(verifyThreading(moved).classification,'mixed');
  const expansive=recipe();expansive.rules[0].matrix=[2,0,0,0,2,0,0,0,2];assert.equal(verifyThreading(expansive).verified,false);
  const collapsed=recipe();collapsed.initial[0].matrix=Array(9).fill(0);assert.equal(verifyThreading(collapsed).verified,false);
  const unresolved=recipe();unresolved.rules[0].translation=[1e100,0,0];assert.equal(verifyThreading(unresolved).verified,false,'lost floating-point child geometry cannot inherit a closed-loop certificate');
  const crossed=recipe();crossed.components[0].seed={type:'graph',vertices:[[-1,-1,0],[1,1,0],[-1,1,0],[1,-1,0]],edges:[[0,1,2,3,0]]};
  assert.equal(verifyThreading(crossed).valid,false);assert.match(verifyThreading(crossed).errors.join(' '),/simple polygon/);
  const replacement=recipe();replacement.constructionMode='replacement';assert.equal(verifyThreading(replacement).verified,false);
});

test('work limits expose partial coverage instead of a false complete certificate',()=>{
  const config=recipe(),partial=verifyThreading(config,{maxParentChildPairs:1});
  assert.equal(partial.valid,true);assert.equal(partial.verified,false);assert.equal(partial.classification,'inconclusive');
  assert.equal(partial.coverage.parentChildPairsChecked,1);assert.equal(partial.coverage.parentChildComplete,false);assert.equal(partial.coverage.budgetExhausted,true);
  const siblings=verifyThreading(config,{maxSiblingPairs:0});assert.equal(siblings.threaded,true);assert.equal(siblings.siblingClearance.complete,false);assert.equal(siblings.siblingClearance.allDisjoint,false);
  assert.equal(verifyThreading(config,{maxTotalSegmentPairs:0}).verified,false);
  assert.equal(verifyThreading(config,{maxRules:Infinity}).verified,false);
  assert.equal(verifyThreading(config,{tolerance:0}).verified,false);
});

test('compiler inputs normalize deterministically and never evaluate code',()=>{
  assert.deepEqual(build({childSize:.653}),build({childSize:.65}));
  assert.throws(()=>build({symmetryOrder:'11'}),/Unknown symmetryOrder/);assert.throws(()=>build({recurrence:'eval(1)'}),/Unknown recurrence/);
  assert.throws(()=>build({childSize:Infinity}),/finite/);
  const config=recipe({symmetryOrder:'12',recurrence:'three-stage'});assert.deepEqual(verifyThreading(config),verifyThreading(JSON.parse(JSON.stringify(config))));
});
