import test from 'node:test';
import assert from 'node:assert/strict';
import {cyclicGroup,conjugateMap,verifyFamilySymmetry,verifyPortConnections} from '../src/families/symmetry.js';
import {portSimilarity} from '../src/engine/scaffold.js';
import {IDENTITY,matVec} from '../src/engine/math.js';
import {families,createFamily,familyEntries,legacyFamilyEntries,familyOf} from '../src/families/catalogue.js';
import {analyzeConfig} from '../src/engine/analysis.js';
import {completePreview} from '../src/mine/complete-preview.js';
import {necklaceMaps,sixfoldMaps} from '../src/families/reference-data.js';

// Small independent construction: three bent paths share two axial ports.
// The test builds its own orbit rather than trusting family labels or witnesses.
function orbitFixture(){
  const group=cyclicGroup(3),ports=[[0,0,-1],[0,0,1]],vertices=[...ports,...group.map(g=>matVec(g.matrix,[.6,0,0]))],edges=[],rules=[];
  for(const [k,g] of group.entries())for(const [j,endpoints] of [[0,[ports[0],[.6,0,0]]],[1,[[.6,0,0],ports[1]]]]){
    const targetVertices=j===0?[0,k+2]:[k+2,1];edges.push(targetVertices);
    rules.push({id:`${k}-${j}`,from:'A',to:'A',...conjugateMap(portSimilarity(...ports,...endpoints,.17),g),targetVertices});
  }
  return {id:'independent-orbit-fixture',constructionMode:'replacement',components:[{id:'A',seed:{type:'graph',vertices,edges},ports:[0,1]}],rules,initial:[{type:'A'}],symmetryAction:{group},symmetry:{verified:true,order:999}};
}

test('independent symmetry and port witnesses use actual geometry, not trusted labels',()=>{
  const config=orbitFixture(),symmetry=verifyFamilySymmetry(config),ports=verifyPortConnections(config);
  assert.equal(symmetry.valid,true);assert.equal(symmetry.order,3);assert.ok(Object.values(symmetry.checks).every(Boolean));
  assert.match(symmetry.arithmetic,/not an exact or interval certificate/);assert.equal(ports.valid,true);assert.equal(ports.allEdgesCovered,true);
  const renamed=structuredClone(config);delete renamed.symmetry;renamed.id='arbitrary';assert.equal(verifyFamilySymmetry(renamed).valid,true);
  for(const edit of [c=>c.components[0].seed.vertices[2][0]+=.01,c=>c.rules[0].translation[0]+=.01,c=>c.initial[0].translation=[.01,0,0]]){
    const broken=structuredClone(config);edit(broken);assert.equal(verifyFamilySymmetry(broken).valid,false);
  }
});

test('a duplicated map cannot stand in for a missing orbit member or seed edge',()=>{
  const missing=orbitFixture();missing.rules.pop();
  assert.equal(verifyFamilySymmetry(missing).valid,false);assert.equal(verifyPortConnections(missing).valid,false);assert.equal(verifyPortConnections(missing).allEdgesCovered,false);
  const duplicate=orbitFixture();duplicate.rules[1]={...structuredClone(duplicate.rules[0]),id:'duplicate'};
  assert.equal(verifyFamilySymmetry(duplicate).valid,false);assert.equal(verifyPortConnections(duplicate).valid,false);
});

test('malformed matrices, permissive tolerances and incomplete groups cannot certify ports or symmetry',()=>{
  const nan=orbitFixture();nan.rules[0].matrix[0]=NaN;
  assert.equal(verifyFamilySymmetry(nan).valid,false);assert.equal(verifyPortConnections(nan).valid,false);
  for(const tolerance of [Infinity,NaN,-1,1])assert.equal(verifyPortConnections(orbitFixture(),{tolerance}).valid,false);
  const incomplete=orbitFixture();incomplete.symmetryAction.group.pop();assert.equal(verifyFamilySymmetry(incomplete).valid,false);
  const bad=orbitFixture();bad.symmetryAction.group[1].matrix[0]*=2;assert.equal(verifyFamilySymmetry(bad).valid,false);
});

test('type relabellings alone cannot inflate nontrivial spatial symmetry order',()=>{
  const source=orbitFixture(),config={...source,components:['A','B'].map(id=>({...structuredClone(source.components[0]),id})),rules:['A','B'].flatMap(type=>source.rules.map(r=>({...structuredClone(r),id:`${type}-${r.id}`,from:type,to:type}))),initial:[{type:'A'},{type:'B'}],symmetryAction:{group:[{matrix:[...IDENTITY]},{matrix:[...IDENTITY],typePermutation:{A:'B',B:'A'}}]}};
  const result=verifyFamilySymmetry(config);
  assert.ok(!result.valid||result.spatialOrder===1,'a two-element type automorphism is not a twofold spatial rotation');
});

test('all v2 named presets converge and fit complete finite previews without losing orbit members',()=>{
  for(const entry of familyEntries()){
    const c=entry.config,a=analyzeConfig(c);assert.equal(a.valid,true,entry.id);assert.equal(a.contractive,true,entry.id);assert.equal(a.allSimilarities,true,entry.id);
    assert.equal(c.design.parameters.symmetryMode,'prefer');assert.equal(verifyFamilySymmetry(c).valid,true,entry.id);assert.equal(c.novelty.historicalNovelty,false);
    const finite=completePreview(c,{depth:2,generations:c.presentation.generations,samples:32,maxCurves:3000,maxPoints:95000,maxNodes:30000});
    assert.equal(finite.stats.truncated,false,entry.id);assert.ok(finite.stats.pointCount<=95000);assert.ok(finite.stats.curveCount<=3000);assert.ok(finite.preview.effectiveDepth>=1,`${entry.id} should display descendants at normal budgets`);
    const connected=verifyPortConnections(c);
    if(c.family==='sculptures')assert.equal(connected.valid,false,'generic sculpture maps do not have a port-connection proof');
    else{assert.equal(connected.valid,true,entry.id);if(c.constructionMode==='replacement')assert.equal(connected.allEdgesCovered,true,entry.id);}
  }
});

test('all 36 alternating pairs retain both type transitions and compatible common endpoint ports',()=>{
  const motifs=['necklace','crown','braid','cage','network','link'];
  for(const motifA of motifs)for(const motifB of motifs){
    const c=createFamily('alternating',{motifA,motifB}),label=`${motifA} → ${motifB}`,check=verifyPortConnections(c);
    assert.equal(verifyFamilySymmetry(c).valid,true,label);assert.equal(check.valid,true,label);assert.ok(check.maxResidual<1e-9,label);
    assert.ok(c.rules.some(r=>r.from==='A'&&r.to==='B'));assert.ok(c.rules.some(r=>r.from==='B'&&r.to==='A'));assert.ok(c.rules.every(r=>r.from!==r.to),label);
    assert.deepEqual(c.components.map(component=>component.ports.map(i=>component.seed.vertices[i])),[[[0,0,-1],[0,0,1]],[[0,0,-1],[0,0,1]]]);
    if(motifA==='link'||motifB==='link'){assert.equal(c.constructionMode,'condensation');assert.equal(check.coverageRequired,false);assert.equal(check.allEdgesCovered,false,'retained linked cycles are not all replaced edge by edge');}
  }
});

test('unrestricted remains contractive while geometry-derived symmetry and contact claims are withdrawn',()=>{
  for(const family of families){
    const c=createFamily(family.id,{symmetryMode:'unrestricted'});assert.equal(analyzeConfig(c).contractive,true,family.id);assert.equal(familyOf(c)?.version,'v2');
    assert.equal(verifyFamilySymmetry(c).valid,false);assert.equal(verifyPortConnections(c).valid,false);assert.equal(c.symmetry.verified,false);assert.equal(c.connections,undefined);
  }
});

test('v1 source recipes preserve actual maps and remain separately recognizable',()=>{
  const semantic=map=>({matrix:map.matrix,translation:map.translation});
  for(const [family,adapter] of [['necklaces',necklaceMaps],['sculptures',sixfoldMaps]]){
    const old=createFamily(family,{}, {version:'v1'}),current=createFamily(family);
    assert.deepEqual(old.rules.map(semantic),adapter().maps.map(semantic));assert.equal(old.design.schema,'fractal-family-v1');assert.equal(familyOf(old)?.version,'v1');assert.equal(familyOf(current)?.version,'v2');
    assert.notDeepEqual(current.rules.map(semantic),old.rules.map(semantic));assert.equal(current.provenance.formulaMatched,false);
  }
  const earlier=legacyFamilyEntries();assert.equal(earlier.length,24);assert.ok(earlier.every(e=>familyOf(e.config)?.version==='v1'));
  assert.equal(new Set([...earlier,...familyEntries()].map(e=>e.id)).size,48);
});
