import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {IDENTITY,add,sub,norm,matVec,matMul,rotation,scaleMatrix,reflection,compose,applyAffine} from '../src/engine/math.js';
import {createSeed} from '../src/engine/seeds.js';
import {analyzeSimilarity,fractionalSimilarity,enumerateReturnCycles,resolveReturnCycle,transformCamera,generateAdaptive} from '../src/film/recursion.js';

const identity=()=>({matrix:[...IDENTITY],translation:[0,0,0]});
const near=(a,b,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} differs from ${b}`);
const nearVector=(a,b,tolerance=1e-9)=>a.forEach((v,i)=>near(v,b[i],tolerance));
const nearAffine=(a,b,tolerance=1e-9)=>{nearVector(a.matrix,b.matrix,tolerance);nearVector(a.translation,b.translation,tolerance);};
const sampleConfig=(mode='replacement')=>({id:'binary-film',constructionMode:mode,components:[{id:'A',seed:{type:'polygon',vertices:[[0,0,0],[1,0,0],[.4,.8,.2]]}}],rules:[{id:'left',from:'A',to:'A',matrix:matMul(rotation('z',.4),scaleMatrix(.4)),translation:[-.5,0,0]},{id:'right',from:'A',to:'A',matrix:matMul(rotation('y',-.3),scaleMatrix(.35)),translation:[.5,0,0]}],initial:[{type:'A'}]});
const prefix=(a,b)=>a.length<=b.length&&a.every((v,i)=>v===b[i]);

test('fractional similarity matches identity, integer powers, inverse, and the group law',()=>{
  const fixedPoint=[.7,-1.2,.3],matrix=matMul(rotation([1,2,-1],1.1),scaleMatrix(.43)),map={matrix,translation:sub(fixedPoint,matVec(matrix,fixedPoint))};
  const info=analyzeSimilarity(map);assert.equal(info.valid,true);nearVector(info.fixedPoint,fixedPoint);
  nearAffine(fractionalSimilarity(map,0),identity());nearAffine(fractionalSimilarity(map,1),map);
  nearAffine(fractionalSimilarity(map,3),compose(map,compose(map,map)));
  nearAffine(compose(fractionalSimilarity(map,-1),map),identity());
  nearAffine(compose(fractionalSimilarity(map,.37),fractionalSimilarity(map,1.41)),fractionalSimilarity(map,1.78));
});

test('half-turn rotation has a stable real fractional power',()=>{
  const map={matrix:matMul(rotation([0,1,0],Math.PI),scaleMatrix(.6)),translation:[.2,.1,-.3]};
  const half=fractionalSimilarity(map,.5);nearAffine(compose(half,half),map);assert.ok(half.matrix.every(Number.isFinite));
});

test('fractional interpolation rejects reflections, anisotropy, singularity and noncontraction',()=>{
  for(const matrix of [matMul(reflection([1,0,0]),scaleMatrix(.5)),scaleMatrix([.3,.4,.5]),scaleMatrix([0,.3,.3]),scaleMatrix(1),scaleMatrix(1.1)]){
    assert.equal(analyzeSimilarity({matrix}).valid,false);assert.throws(()=>fractionalSimilarity({matrix},.5));
  }
});

test('typed return cycles compose in child-to-parent order and match the appropriate initial roots',()=>{
  const a={id:'ab',from:'A',to:'B',matrix:matMul(rotation('x',.5),scaleMatrix(.4)),translation:[.2,0,0]},b={id:'ba',from:'B',to:'A',matrix:matMul(rotation('y',.7),scaleMatrix(.5)),translation:[0,.3,0]};
  const config={components:[{id:'A',seed:{type:'circle'}},{id:'B',seed:{type:'circle'}}],rules:[a,b],initial:[{type:'B',translation:[3,0,0]},{type:'A'}],constructionMode:'replacement'};
  const cycles=enumerateReturnCycles(config,{maxLength:3,firstReturnOnly:true});assert.equal(cycles.length,2);
  const fromA=cycles.find(c=>c.type==='A'),fromB=cycles.find(c=>c.type==='B');assert.deepEqual(fromA.ruleIds,['ab','ba']);assert.deepEqual(fromA.initialIndices,[1]);assert.deepEqual(fromB.initialIndices,[0]);
  nearAffine(fromA.transform,compose(a,b));nearAffine(fromB.transform,compose(b,a));
  const adaptive=generateAdaptive(config,{cycle:fromA,cycleDepths:2,localDepth:1});assert.equal(adaptive.stats.initialIndex,1);assert.ok(adaptive.leaves.some(n=>n.root===0));assert.equal(adaptive.spine.nodes.at(-1).type,'A');
  assert.throws(()=>generateAdaptive(config,{cycle:fromA,initialIndex:0}),/source type/);
  assert.throws(()=>resolveReturnCycle(config,{type:'A',ruleIndices:[0]}),/not a return cycle/);
});

test('cycle enumeration reports caps and excludes unsupported maps',()=>{
  const config=sampleConfig();config.rules.push({id:'mirror',from:'A',to:'A',matrix:matMul(reflection([1,0,0]),scaleMatrix(.4))});
  const cycles=enumerateReturnCycles(config,{maxLength:3,maxCycles:1});assert.equal(cycles.length,1);assert.equal(cycles.stats.truncated,true);assert.equal(cycles.stats.excludedRules,1);
});

test('camera seam obeys one-cycle equivalence through a nontrivial initial placement',()=>{
  const config=sampleConfig(),cycle=enumerateReturnCycles(config,{firstReturnOnly:true})[0],initial={matrix:matMul(rotation([1,1,1],.8),scaleMatrix(2)),translation:[3,-2,.5]},base={position:[2,1,4],target:[.1,-.2,.3],up:[0,1,0]};
  const start=transformCamera(base,{cycle,progress:0,initial}),end=transformCamera(base,{cycle,progress:1,initial}),step=compose(initial,cycle.transform);
  nearVector(start.position,applyAffine(initial,base.position));nearVector(end.position,applyAffine(step,base.position));nearVector(end.target,applyAffine(step,base.target));near(end.distance/start.distance,cycle.scale);
  near(norm(end.up),1);near(end.up.reduce((s,v,i)=>s+v*end.forward[i],0),0);
  // An out-and-back periodic phase has a literal camera seam at its start/end.
  const phase=u=>3*(1-Math.cos(2*Math.PI*u))/2;
  const closed=transformCamera(base,{cycle,progress:phase(1),initial});nearVector(closed.position,start.position);nearVector(closed.up,start.up);
});

test('replacement geometry has a prefix-free complete cut and the requested local detail',()=>{
  const config=sampleConfig(),cycle=enumerateReturnCycles(config,{firstReturnOnly:true})[0],g=generateAdaptive(config,{cycle,cycleDepths:3,localDepth:2});
  assert.equal(g.stats.truncated,false);assert.equal(g.stats.attainedSpineDepth,3);assert.equal(g.stats.maxGeneration,5);
  for(let i=0;i<g.leaves.length;i++)for(let j=i+1;j<g.leaves.length;j++)assert.ok(!prefix(g.leaves[i].ruleIndices,g.leaves[j].ruleIndices)&&!prefix(g.leaves[j].ruleIndices,g.leaves[i].ruleIndices));
  // Every binary address at the deepest generated depth has exactly one leaf prefix.
  for(let word=0;word<2**g.stats.maxGeneration;word++){const address=Array.from({length:g.stats.maxGeneration},(_,i)=>(word>>(g.stats.maxGeneration-i-1))&1);assert.equal(g.leaves.filter(leaf=>prefix(leaf.ruleIndices,address)).length,1);}
  assert.equal(new Set(g.curves.map(c=>c.address)).size,g.leaves.length);
  const seed=createSeed(config.components[0].seed,48)[0];for(const leaf of g.leaves){const curve=g.curves.find(c=>c.address===leaf.address);nearVector(curve.points[1],applyAffine(leaf.transform,seed.points[1]));}
});

test('condensation retains every generated node once while replacement emits only leaves',()=>{
  const config=sampleConfig('condensation'),cycle=enumerateReturnCycles(config,{firstReturnOnly:true})[0],g=generateAdaptive(config,{cycle,cycleDepths:3,localDepth:2});
  assert.equal(g.stats.curveCount,g.stats.nodeCount);assert.equal(new Set(g.curves.map(c=>c.address)).size,g.stats.nodeCount);assert.ok(g.curves.some(c=>c.address==='0'));
  for(const node of g.spine.nodes)assert.ok(g.curves.some(curve=>curve.address===node.address));
  const actualSegments=g.curves.reduce((n,c)=>n+c.points.length-1,0);assert.equal(actualSegments,g.stats.segmentCount);
});

test('budget refusal preserves coarse siblings and reports incomplete requested refinement',()=>{
  const config=sampleConfig(),cycle=enumerateReturnCycles(config,{firstReturnOnly:true})[0],g=generateAdaptive(config,{cycle,cycleDepths:5,localDepth:2,maxLeaves:3,maxSegments:9});
  assert.equal(g.stats.truncated,true);assert.equal(g.stats.budgetLimited,true);assert.ok(g.stats.leafCount<=3);assert.ok(g.stats.segmentCount<=9);
  for(let word=0;word<2**8;word++){const address=Array.from({length:8},(_,i)=>(word>>(7-i))&1);assert.equal(g.leaves.filter(leaf=>prefix(leaf.ruleIndices,address)).length,1);}
  assert.ok(g.leaves.some(leaf=>leaf.ruleIndices[0]===1),'Unselected sibling was lost');
  assert.throws(()=>generateAdaptive(config,{cycle,maxSegments:2}),/every initial seed/);
});

test('multiple initial placements preserve all context and unique root-address namespaces',()=>{
  const config=sampleConfig();config.initial.push({type:'A',matrix:scaleMatrix(2),translation:[5,0,0]});const cycle=enumerateReturnCycles(config,{firstReturnOnly:true})[0];
  const g=generateAdaptive(config,{cycle,initialIndex:0,cycleDepths:2,localDepth:2,contextDepth:0});const other=g.leaves.find(leaf=>leaf.root===1);
  assert.deepEqual(other.ruleIndices,[]);assert.equal(other.address,'1');assert.ok(g.curves.some(c=>c.root===1));nearVector(g.curves.find(c=>c.root===1).points[0],[5,0,0]);
});

test('three selected film studies support five return cycles within finite budgets',()=>{
  for(const id of ['SC-017','RSL-09-001','NOV-20261206-01-011']){
    const config=JSON.parse(fs.readFileSync(new URL(`../public/configurations/${id}.json`,import.meta.url),'utf8')),cycles=enumerateReturnCycles(config,{firstReturnOnly:true});assert.ok(cycles.length>0,id);
    const g=generateAdaptive(config,{cycle:cycles[0],cycleDepths:5,localDepth:2});assert.equal(g.stats.truncated,false,id);assert.equal(g.stats.attainedCycleDepths,5,id);assert.ok(g.stats.segmentCount<=180000,id);assert.equal(g.stats.samples,48);assert.equal(g.stats.generator,'adaptive-periodic-v1');
  }
});
