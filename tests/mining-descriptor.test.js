import test from 'node:test';
import assert from 'node:assert/strict';
import {createFamily} from '../src/families/catalogue.js';
import {IDENTITY,rotation,transpose,matMul,matVec,add,sub,compose,createSeed} from '../src/engine/index.js';
import {evaluateMiningConfig,miningGeometryKey,descriptorDistance,descriptorDefinitions,MINING_DESCRIPTOR_VERSION} from '../src/mine/descriptor.js';

const copy=x=>structuredClone(x);
function near(a,b,tolerance=2e-7){assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=tolerance,`feature ${i}: ${v} vs ${b[i]}`));}
function reorder(config){const c=copy(config),rename=new Map(c.components.map((t,i)=>[t.id,`renamed-${19-i}`]));for(const component of c.components){component.id=rename.get(component.id);const s=component.seed;if(s.type==='graph'){const n=s.vertices.length;s.vertices.reverse();s.edges=s.edges.flatMap(path=>path.slice(1).map((v,i)=>[n-1-v,n-1-path[i]])).reverse();}}c.components.reverse();c.rules=c.rules.reverse().map((r,i)=>({...r,id:`changed-${i}`,from:rename.get(r.from),to:rename.get(r.to)}));c.initial=c.initial.reverse().map(r=>({...r,type:rename.get(r.type)}));return c;}
function rigidConjugate(config){const c=copy(config),R=rotation([1,2,3],.714),inverse=transpose(R),offset=[2.3,-1.2,.7];const transform=p=>add(matVec(R,p),offset),map=r=>{const matrix=matMul(matMul(R,r.matrix??IDENTITY),inverse);return {...r,matrix,translation:sub(transform(r.translation??[0,0,0]),matVec(matrix,offset))};};for(const t of c.components)if(t.seed.type==='graph')t.seed.vertices=t.seed.vertices.map(transform);c.rules=c.rules.map(map);c.initial=c.initial.map(map);return c;}
function retained(seed){return {id:'retained-control',name:'Control',constructionMode:'condensation',components:[{id:'A',seed}],rules:[{id:'small',from:'A',to:'A',matrix:[.2,0,0,0,.2,0,0,0,.2],translation:[0,0,0]}],initial:[{type:'A'}]};}

test('replacement descriptors and equality keys ignore arbitrary display scaffold seeds',()=>{
  const a=createFamily('sculptures'),b=copy(a);b.components[0].seed={type:'circle',radius:7};
  const aa=evaluateMiningConfig(a),bb=evaluateMiningConfig(b);assert.deepEqual(aa.descriptor,bb.descriptor);assert.equal(descriptorDistance(aa,bb),0);assert.equal(miningGeometryKey(a),miningGeometryKey(b));assert.match(aa.metrics.seed.scope,/irrelevant/);assert.equal(aa.descriptorValidity[2],false);
});
test('versioned evaluator ignores declared symmetry and metadata in intrinsic distance and key',()=>{
  const a=createFamily('cages'),b=copy(a);b.symmetry={order:999,verified:true,label:'imaginary'};b.name='An unrelated label';b.family='custom';b.id='changed';b.notes=['untrusted claim'];
  const aa=evaluateMiningConfig(a),bb=evaluateMiningConfig(b);assert.equal(aa.miningDescriptorVersion,MINING_DESCRIPTOR_VERSION);assert.equal(aa.descriptor.length,descriptorDefinitions.length);assert.deepEqual(aa.descriptor,bb.descriptor);assert.equal(miningGeometryKey(a),miningGeometryKey(b));assert.equal(aa.rankings.symmetry,null);
});
test('map/type/vertex ordering and graph trail packing do not alter retained-seed measurements or key',()=>{
  const a=createFamily('alternating',{motifA:'network',motifB:'link',symmetryOrder:'3'}),b=reorder(a),aa=evaluateMiningConfig(a),bb=evaluateMiningConfig(b);
  assert.equal(miningGeometryKey(a),miningGeometryKey(b));near(aa.descriptor,bb.descriptor);assert.deepEqual(aa.descriptorValidity,bb.descriptorValidity);assert.equal(aa.metrics.seed.cycles,bb.metrics.seed.cycles);assert.equal(aa.metrics.seed.links,bb.metrics.seed.links);
});
test('rigid coordinate conjugacy and whole-root rigid placement preserve descriptors and numerical equation keys',()=>{
  for(const id of ['cages','links','alternating']){
    const a=createFamily(id),b=rigidConjugate(a),aa=evaluateMiningConfig(a),bb=evaluateMiningConfig(b);near(aa.descriptor,bb.descriptor);assert.equal(miningGeometryKey(a),miningGeometryKey(b),id+' conjugacy');
    const moved=copy(a),world={matrix:rotation([2,-1,3],.83),translation:[-4,.5,2]};moved.initial=moved.initial.map(root=>({...root,...compose(world,root)}));near(aa.descriptor,evaluateMiningConfig(moved).descriptor);assert.equal(miningGeometryKey(a),miningGeometryKey(moved),id+' placement');
  }
});
test('actual polygonal Hopf linking is distinguished from unlinked circles with explicit scope',()=>{
  const linked=retained({type:'hopf-link',radius:1}),unlinked=retained({type:'group',seeds:[{type:'circle',center:[-2,0,0]},{type:'circle',center:[2,0,0]}]});
  const a=evaluateMiningConfig(linked),b=evaluateMiningConfig(unlinked);assert.equal(a.metrics.seed.links,1);assert.equal(b.metrics.seed.links,0);assert.equal(a.metrics.linking.complete,true);assert.equal(b.metrics.linking.complete,true);assert.equal(a.descriptorValidity[4],true);assert.ok(a.descriptor[4]>b.descriptor[4]);assert.match(a.metrics.seed.byType[0].linking.caveat,/higher-order/);
});
test('v2 Links is assessed as a geometric graph and exposes at least its three actual linked pairs',()=>{
  const a=evaluateMiningConfig(createFamily('links'));assert.ok(a.metrics.seed.links>=3);assert.equal(a.metrics.linking.complete,true);assert.ok(a.metrics.seed.byType[0].linking.checkedPairs>=3);assert.ok(a.metrics.seed.byType[0].linking.pairs.filter(p=>p.reliable&&Math.abs(p.value)===1).length>=3);
});
test('incomplete cycle and pair budgets yield unknown evidence, never an asserted unlink',()=>{
  const c=retained({type:'hopf-link'}),full=evaluateMiningConfig(c),limited=evaluateMiningConfig(c,{topology:{maxPairs:0}});
  assert.equal(limited.metrics.linking.complete,false);assert.equal(limited.metrics.seed.byType[0].linking.value,null);assert.equal(limited.descriptorValidity[4],false);assert.ok(limited.metrics.seed.byType[0].linking.unknownPairs>0);
  const comparison=copy(full);comparison.descriptor=[...limited.descriptor];comparison.descriptor[4]=.99;comparison.descriptorValidity=[...limited.descriptorValidity];assert.equal(descriptorDistance(limited,comparison),0,'unknown linking placeholder must not be scored');
  const noCycles=evaluateMiningConfig(c,{topology:{maxCycles:0}});assert.equal(noCycles.metrics.linking.complete,false);assert.equal(noCycles.descriptorValidity[4],false);
});
test('finite geometry budgets reject complete evaluation rather than measuring an order-biased prefix',()=>{
  const a=createFamily('cages'),b=reorder(a),aa=evaluateMiningConfig(a,{maxPoints:1}),bb=evaluateMiningConfig(b,{maxPoints:1});
  assert.equal(aa.metrics.generation.truncated,true);assert.equal(aa.metrics.generation.pointCount,0);assert.equal(aa.metrics.geometry.pointSamples,0);assert.deepEqual(aa.descriptor,bb.descriptor);assert.ok(aa.descriptorValidity.slice(14).every(x=>!x));
});
test('retained seed topology affects distance while path grouping alone does not',()=>{
  const circle=retained({type:'circle'}),pair=retained({type:'group',seeds:[{type:'circle',center:[-3,0,0]},{type:'circle',center:[3,0,0]}]});
  const a=evaluateMiningConfig(circle),b=evaluateMiningConfig(pair);assert.equal(a.metrics.seed.cycles,1);assert.equal(b.metrics.seed.cycles,2);assert.ok(descriptorDistance(a,b)>0);assert.notEqual(miningGeometryKey(circle),miningGeometryKey(pair));
});

test('separate retained components are linked through their actual initial placements',()=>{
  const c={id:'separate-roots',constructionMode:'condensation',components:[{id:'A',seed:{type:'circle'}},{id:'B',seed:{type:'circle'}}],rules:[],initial:[{type:'A'},{type:'B',matrix:rotation('x',Math.PI/2),translation:[1,0,0]}]};
  const a=evaluateMiningConfig(c),unlinked=copy(c);unlinked.initial[1].translation=[4,0,0];const b=evaluateMiningConfig(unlinked);
  assert.equal(a.metrics.seed.links,0,'Each component alone has one circle');assert.equal(a.metrics.rootLinkedPairs,1);assert.equal(a.metrics.rootLinkingEvidence.linking.complete,true);assert.equal(b.metrics.rootLinkedPairs,0);assert.equal(b.metrics.rootLinkingEvidence.linking.complete,true);assert.ok(a.descriptor[19]>b.descriptor[19]);
  const world={matrix:rotation([1,3,-2],.67),translation:[3,-1,2]},moved=copy(c);moved.initial=moved.initial.map(root=>({...root,...compose(world,root)}));const translated=evaluateMiningConfig(moved);assert.equal(translated.metrics.rootLinkedPairs,1);near(a.descriptor,translated.descriptor);assert.equal(miningGeometryKey(c),miningGeometryKey(moved));
  const incomplete=evaluateMiningConfig(c,{topology:{maxPairs:0}});assert.equal(incomplete.metrics.rootLinkingEvidence.linking.value,null);assert.equal(incomplete.descriptorValidity[19],false);
  c.constructionMode='replacement';const replacement=evaluateMiningConfig(c);assert.equal(replacement.metrics.rootLinkedPairs,0);assert.equal(replacement.descriptorValidity[19],false);
});

test('smooth curves that alias at sampled points cannot establish equation equality',()=>{
  const a=retained({type:'parametric',x:[{cos:1,frequency:1}],y:[{sin:1,frequency:1}],z:[]}),b=copy(a);
  b.components[0].seed.z=[{sin:1,frequency:24}];
  near(evaluateMiningConfig(a).descriptor,evaluateMiningConfig(b).descriptor);
  assert.notEqual(miningGeometryKey(a),miningGeometryKey(b),'A high-frequency curve can agree at every sample and still be a different retained set');
  assert.equal(evaluateMiningConfig(a).metrics.normalization.smoothRecipeGuard,true);
  const callback=retained({type:'parametric',curve:t=>[Math.cos(2*Math.PI*t),Math.sin(2*Math.PI*t),0]});
  assert.throws(()=>miningGeometryKey(callback),/function closures/);
  callback.constructionMode='replacement';assert.doesNotThrow(()=>miningGeometryKey(callback),'Replacement keys never inspect the display seed');
});

test('initial placement enumeration is bounded before geometry or topology allocation',()=>{
  const c=retained({type:'circle'});c.initial=Array.from({length:129},()=>({type:'A'}));
  assert.throws(()=>evaluateMiningConfig(c),/grammar budget/);
});
