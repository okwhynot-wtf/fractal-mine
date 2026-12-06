import test from 'node:test';
import assert from 'node:assert/strict';
import { experiments, makeExperiment, parameterGrid } from '../src/discovery/experiments.js';
import { evaluateConfig, descriptorDistance, noveltyScores, seededRandom, runSearch, mutate, graphSignature, minimizeTypes } from '../src/discovery/novelty.js';
import { analyzeConfig, generate } from '../src/engine/index.js';

test('systematic survey covers all twelve experiments and C2 through C12',()=>{
  const grid=parameterGrid();assert.equal(grid.length,311);
  for(const e of experiments)assert.ok(grid.filter(c=>c.family===e.id).length>=20,e.id);
  for(let count=2;count<=12;count++)assert.ok(grid.some(c=>c.survey==='cyclic 2–12'&&c.parameters.count===count));
  assert.ok(grid.some(c=>c.parameters.seedType==='graph'));
  assert.equal(new Set(grid.map(c=>c.id)).size,grid.length);
});

test('all systematic matrices are finite contractive configurations',()=>{
  for(const config of parameterGrid()){
    const a=analyzeConfig(config);assert.ok(a.valid,`${config.id}: ${a.errors}`);assert.ok(a.contractive,config.id);assert.ok(a.boundedness.certified,config.id);
    assert.equal(config.constructionMode,config.exactScaffold?'replacement':'condensation');
  }
});

test('novelty separates a changed topology descriptor and ignores a duplicate ID',()=>{
  const zeros=Array(24).fill(0),changed=[...zeros];changed[2]=1;
  assert.equal(descriptorDistance(zeros,zeros),0);assert.ok(descriptorDistance(zeros,changed)>.1);
  const records=[{id:'a',descriptor:zeros},{id:'b',descriptor:zeros},{id:'c',descriptor:changed}];
  const values=noveltyScores(records,[],{k:1});assert.equal(values[0],0);assert.equal(values[1],0);assert.ok(values[2]>.1);
});

test('descriptors are finite and distinguish graph junctions from a circle',()=>{
  const circle=evaluateConfig(makeExperiment('unequal-scales',{seedType:'circle'}));
  const graph=evaluateConfig(makeExperiment('unequal-scales',{seedType:'graph'}));
  for(const record of [circle,graph])assert.ok(record.descriptor.length===24&&record.descriptor.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.equal(circle.metrics.seed.junctions,0);assert.ok(graph.metrics.seed.junctions>0);assert.ok(descriptorDistance(circle,graph)>.1);
});

test('seeded search reproduces ancestry, archive and descriptors',()=>{
  const grid=experiments.map(e=>makeExperiment(e.id,{id:`test-${e.id}`,scale:.3}));
  const options={seed:91,rounds:2,population:4,grid,evaluation:{samples:12,maxCurves:500,maxPoints:20000}};
  const a=runSearch(options),b=runSearch(options);
  assert.deepEqual(a,b);assert.equal(a.candidates.length,20);assert.equal(a.metadata.evolutionaryCount,8);
  assert.ok(a.archive.length>1);assert.ok(a.candidates.some(c=>c.provenance.stage==='novelty'));
  assert.ok(a.candidates.filter(c=>c.provenance.stage==='novelty').every(c=>a.candidates.some(p=>p.id===c.provenance.parent)));
});

test('known point-collapse controls are kept distinct from replacement fractals',()=>{
  for(const family of ['shared-vertex','disjoint-nesting']){
    const config=makeExperiment(family);assert.ok(config.rules.every(r=>r.translation.every(v=>v===0)));
    const g=generate(config,{depth:3,generations:'all',samples:16});assert.ok(g.curves.length>1);assert.ok(g.curves.every(c=>c.closed));
    if(family==='shared-vertex')assert.ok(analyzeConfig(config).connectivity.status.includes('common-anchor'));
  }
});

test('seed PRNG agrees for identical seeds and changes for distinct seeds',()=>{
  const a=seededRandom(5),b=seededRandom(5),c=seededRandom(6);
  const av=Array.from({length:16},a),bv=Array.from({length:16},b),cv=Array.from({length:16},c);
  assert.deepEqual(av,bv);assert.notDeepEqual(av,cv);
});

test('grammar mutation persists in descendants and stays contractive',()=>{
  const rng=seededRandom(1204),parent=evaluateConfig(makeExperiment('mutual-triad'));
  let hybrid;
  for(let i=0;i<80&&!hybrid;i++){const c=mutate(parent,rng,`hybrid-${i}`);if(c.grammarMutated)hybrid=evaluateConfig(c);}
  assert.ok(hybrid);assert.ok(hybrid.config.mutationHistory.length>0);
  const child=mutate(hybrid,rng,'hybrid-child');assert.ok(child.grammarMutated);
  assert.deepEqual(child.mutationHistory.slice(0,hybrid.config.mutationHistory.length),hybrid.config.mutationHistory);
  assert.ok(analyzeConfig(child).contractive);assert.ok(child.notes.every(n=>!n.includes('Hausdorff dimension is exactly')));
});

test('small graph canonical signatures are invariant under type relabelling',()=>{
  const c=makeExperiment('mutual-triad'),r=structuredClone(c),rename={A:'Q',B:'Z',C:'M'};
  r.components=r.components.reverse().map(x=>({...x,id:rename[x.id]}));r.rules=r.rules.map(x=>({...x,from:rename[x.from],to:rename[x.to]}));r.initial=r.initial.map(x=>({...x,type:rename[x.type]}));
  assert.deepEqual(graphSignature(c),graphSignature(r));
});

test('historical archive is read without mutation and seeded IDs avoid run collisions',()=>{
  const previous=runSearch({seed:1,rounds:1,population:2,grid:experiments.slice(0,3).map(e=>makeExperiment(e.id))});
  const prior=previous.candidates.filter(c=>previous.archive.includes(c.id)),before=JSON.stringify(prior);
  const next=runSearch({seed:2,rounds:1,population:2,grid:experiments.slice(0,2).map(e=>makeExperiment(e.id)),priorArchive:prior});
  assert.equal(JSON.stringify(prior),before);assert.equal(next.metadata.priorArchiveCount,prior.length);assert.ok(next.archiveRecords.length>=prior.length);
  assert.ok(next.candidates.filter(c=>c.provenance.stage==='novelty').every(c=>c.id.startsWith('NOV-2-')));
});

test('actual seed metadata does not claim overridden knot seeds are present',()=>{
  const c=makeExperiment('shared-vertex',{seedType:'torus-knot'});assert.equal(c.parameters.seedType,'circle');assert.deepEqual(c.actualSeedTypes,['circle']);assert.equal(c.parameters.requestedSeedType,'torus-knot');
  const root=evaluateConfig(makeExperiment('mutual-pair',{seedType:'circle'}));assert.equal(root.metrics.rootLinkedPairs,1);assert.ok(root.metrics.rootLinking[0].reliable);
});

test('exact semantic quotient removes duplicated type names from novelty features',()=>{
  const base=makeExperiment('alternating'),a=structuredClone(base);a.components=a.components.slice(0,1);a.rules=a.rules.filter(r=>r.from==='A').map(r=>({...r,to:'A'}));a.initial=a.initial.slice(0,1);
  const b=structuredClone(a);b.components.push({...structuredClone(a.components[0]),id:'B'});b.rules=[...a.rules.map(r=>({...r,to:'B'})),...a.rules.map(r=>({...r,id:`copy-${r.id}`,from:'B',to:'A'}))];
  assert.equal(minimizeTypes(b).quotientTypeCount,1);assert.equal(minimizeTypes(b).mergedTypeCount,1);
  const ra=evaluateConfig(a),rb=evaluateConfig(b);assert.deepEqual(ra.metrics.grammar,rb.metrics.grammar);assert.deepEqual(ra.descriptor,rb.descriptor);
  b.rules.at(-1).matrix=[...b.rules.at(-1).matrix];b.rules.at(-1).matrix[0]+=1e-14;assert.equal(minimizeTypes(b).quotientTypeCount,2,'No rounding may erase a genuinely different matrix');
});

test('spatial graph path seeds expand every edge before counting cycles',()=>{
  const c=makeExperiment('shared-vertex');c.components[0].seed={type:'graph',vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],edges:[[0,1,2],[2,3,0]]};
  const r=evaluateConfig(c);assert.equal(r.metrics.seed.cycles,1);assert.equal(r.metrics.seed.junctions,0);
});

test('archive context fingerprints separate same-seed runs and reproduce identical priors',()=>{
  const grid=experiments.slice(0,3).map(e=>makeExperiment(e.id));
  const previous=runSearch({seed:71,rounds:0,grid}),prior=previous.candidates.filter(c=>previous.archive.includes(c.id));
  const options={seed:71,rounds:1,population:3,grid,priorArchive:prior};
  const a=runSearch(options),b=runSearch(options),changed=structuredClone(prior);
  changed[0].config.name+=' changed exact context';
  const c=runSearch({...options,priorArchive:changed}),without=runSearch({...options,priorArchive:[]});
  const ids=result=>result.candidates.filter(r=>r.provenance.stage==='novelty').map(r=>r.id);
  assert.deepEqual(a,b);assert.equal(a.metadata.archiveContextHash,b.metadata.archiveContextHash);
  assert.notEqual(a.metadata.archiveContextHash,c.metadata.archiveContextHash);assert.notDeepEqual(ids(a),ids(c));
  assert.ok(ids(a).every(id=>!ids(without).includes(id)));assert.equal(without.metadata.archiveContextHash,null);
  assert.ok(ids(without).every(id=>/^NOV-71-01-\d{3}$/.test(id)),'No-prior catalogue ID format stays unchanged');
});
