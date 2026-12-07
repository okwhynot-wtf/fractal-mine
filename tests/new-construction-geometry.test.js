import test from 'node:test';
import assert from 'node:assert/strict';
import {definition as wovenDefinition,build as woven} from '../src/families/open-grammar.js';
import {definition as polyDefinition,build as polyhedral,polyhedralGroup,verifyPolyhedralAttachments} from '../src/families/polyhedral-grammar.js';
import {verifyFamilySymmetry,verifyPortConnections} from '../src/families/symmetry.js';
import {analyzeConfig,generate,createSeed,applyAffine,norm,sub,add,mul,determinant,rotation,matMul} from '../src/engine/index.js';
import {evaluateMiningConfig,miningGeometryKey} from '../src/mine/descriptor.js';
import {enumerateReturnCycles} from '../src/film/recursion.js';

const families=[[wovenDefinition,woven],[polyDefinition,polyhedral]],segments=seed=>createSeed(seed).reduce((n,p)=>n+p.points.length-1,0);
const close=(a,b)=>assert.ok(norm(sub(a,b))<1e-9,`${a} != ${b}`);

test('both experimental definitions expose three distinct structural presets and bounded defaults',()=>{
  for(const[definition,build]of families){
    assert.equal(definition.version,'v3');assert.equal(definition.defaults.symmetryMode,'prefer');assert.equal(definition.variants.length,3);
    assert.ok(definition.controls.filter(c=>c.structural).length>=3);
    const signatures=new Set();
    for(const variant of definition.variants){const c=build(variant.parameters),analysis=analyzeConfig(c);assert.equal(analysis.contractive,true,variant.name);assert.equal(analysis.allSimilarities,true);assert.ok(c.rules.length<=160);assert.ok(c.components.every(t=>segments(t.seed)<=512));assert.equal(verifyFamilySymmetry(c).valid,true,variant.name);assert.equal(evaluateMiningConfig(c).metrics.generation.truncated,false,variant.name);signatures.add(miningGeometryKey(c));}
    assert.equal(signatures.size,3);
    const c=build(),geometry=generate(c,{depth:2,samples:24,maxCurves:2400,maxPoints:80000});assert.equal(geometry.stats.truncated,false,definition.id);assert.ok(geometry.curves.length);
    assert.ok(enumerateReturnCycles(c,{maxLength:3,maxCycles:12,firstReturnOnly:true}).some(c=>c.valid));
  }
});

test('woven subdivisions cover every old edge by adjacent intervals with recomputed port joins',()=>{
  for(const subdivisions of [1,2,3]){
    const c=woven({motif:'double-loop',subdivisions,stages:3,symmetryOrder:3}),witness=verifyPortConnections(c);assert.equal(witness.valid,true);assert.equal(witness.allEdgesCovered,true);
    for(const stage of c.construction.coarseEdges){const type=c.components.find(t=>t.id===stage.type);for(const coarse of stage.edges){
      const rules=c.rules.filter(r=>r.from===stage.type&&r.interval.strand===coarse.strand&&r.interval.edge===coarse.edge).sort((a,b)=>a.interval.index-b.interval.index);assert.equal(rules.length,subdivisions);
      const [u,v]=coarse.endpoints;
      rules.forEach((r,i)=>{const child=c.components.find(t=>t.id===r.to);close(applyAffine(r,child.seed.vertices[child.ports[0]]),add(u,mul(sub(v,u),i/subdivisions)));close(applyAffine(r,child.seed.vertices[child.ports[1]]),add(u,mul(sub(v,u),(i+1)/subdivisions)));if(i)assert.equal(rules[i-1].targetVertices[1],r.targetVertices[0]);assert.ok(type.seed.vertices[r.targetVertices[0]]);});
    }}
  }
});

test('one, two and three stages are actual distinct typed cycles, not same-type shortcuts',()=>{
  for(const stages of [1,2,3]){
    const c=woven({stages}),types=c.components.map(t=>t.id);assert.equal(types.length,stages);assert.equal(new Set(c.components.map(t=>JSON.stringify(t.seed))).size,stages);
    for(const rule of c.rules)assert.equal(rule.to,types[(types.indexOf(rule.from)+1)%stages]);
    const evaluated=evaluateMiningConfig(c);assert.equal(evaluated.metrics.quotient.quotientTypeCount,stages);assert.equal(evaluated.metrics.grammar.period,stages);
    for(let depth=0;depth<=stages;depth++){const g=generate(c,{depth,generations:'last',maxCurves:20000,maxPoints:500000});assert.equal(g.stats.truncated,false);assert.ok(g.curves.every(curve=>curve.component===types[depth%stages]));}
  }
});

test('woven structural control combinations stay contractive and within rule budgets',()=>{
  for(const motif of ['diamond','braid','double-loop'])for(const subdivisions of [1,2,3])for(const stages of [1,2,3])for(const symmetryOrder of [2,3,4]){
    const c=woven({motif,subdivisions,stages,symmetryOrder,openness:1,roll:80});assert.ok(c.rules.length<=160);assert.equal(analyzeConfig(c).contractive,true);assert.equal(verifyPortConnections(c).valid,true);assert.equal(verifyFamilySymmetry(c).valid,true);
  }
});

test('polyhedral groups are faithful proper spatial actions and every placement choice is equivariant',()=>{
  for(const solid of ['tetrahedral','octahedral']){
    const group=polyhedralGroup(solid);assert.equal(group.length,solid==='tetrahedral'?12:24);assert.equal(new Set(group.map(g=>JSON.stringify(g.matrix))).size,group.length);assert.ok(group.every(g=>determinant(g.matrix)===1));
    for(const attachment of ['vertex','edge','face'])for(const chamber of ['frame','nested']){
      const c=polyhedral({solid,attachment,chamber}),symmetry=verifyFamilySymmetry(c),joins=verifyPolyhedralAttachments(c);assert.equal(symmetry.valid,true,`${solid}/${attachment}/${chamber}`);assert.equal(joins.valid,true);assert.ok(joins.attachmentSites>=4);assert.equal(joins.attachmentSites,c.rules.length);assert.equal(evaluateMiningConfig(c).metrics.generation.truncated,false);
      // A scalar triple product witnesses a genuinely spatial site set.
      const sites=c.construction.attachmentSites;assert.ok(sites.some(a=>sites.some(b=>sites.some(d=>Math.abs(determinant([...a,...b,...d]))>.01))));
    }
  }
});

test('polyhedral defaults retain connected rotated chambers instead of vertex-half replacement maps',()=>{
  const c=polyhedral();assert.equal(c.constructionMode,'condensation');assert.ok(c.rules.every(r=>Math.abs(r.matrix[1])+Math.abs(r.matrix[2])+Math.abs(r.matrix[3])>.01));
  const g=generate(c,{depth:1,generations:'all'});assert.ok(g.curves.some(p=>p.generation===0));assert.ok(g.curves.some(p=>p.generation===1));
  for(const r of c.rules){const child=c.components.find(t=>t.id===r.to),parent=c.components.find(t=>t.id===r.from);close(applyAffine(r,child.seed.vertices[r.attachment.childVertex]),parent.seed.vertices[r.attachment.parentVertex]);}
});

test('attachment witness rejects displaced, nonfinite, disconnected, mistyped and stale witnesses',()=>{
  const original=polyhedral();for(const mutate of [
    c=>{c.rules[0].translation[0]+=.01;},c=>{c.rules[0].matrix[0]=NaN;},c=>{c.rules[0].from='missing';},c=>{c.rules[0].attachment.childVertex=-1;},c=>{c.components[0].seed.vertices.push([6,6,6]);},c=>{delete c.rules[0].attachment;},c=>{c.constructionMode='replacement';}
  ]){const c=structuredClone(original);mutate(c);assert.equal(verifyPolyhedralAttachments(c).valid,false);}
  assert.equal(verifyPolyhedralAttachments(original,{tolerance:Infinity}).valid,false);
  assert.equal(verifyPortConnections(original).valid,false,'Single-anchor witnesses are not two-port replacements');
});

test('strict and prefer share exact geometry; unrestricted breaks actual orbits and removes claims',()=>{
  for(const[,build]of families){const p=build(),s=build({symmetryMode:'strict'}),u=build({symmetryMode:'unrestricted'});assert.deepEqual(p.components,s.components);assert.deepEqual(p.rules,s.rules);assert.equal(verifyFamilySymmetry(s).valid,true);assert.equal(u.symmetryAction,undefined);assert.equal(u.connections,undefined);assert.notDeepEqual(p.rules,u.rules);assert.equal(verifyFamilySymmetry({...u,symmetryAction:p.symmetryAction}).valid,false,'Restoring the old label cannot repair a broken orbit');assert.equal(analyzeConfig(u).contractive,true);}
  assert.equal(verifyPolyhedralAttachments(polyhedral({symmetryMode:'unrestricted'})).valid,false);
  assert.equal(verifyPortConnections(woven({symmetryMode:'unrestricted'})).valid,true,'Open woven mode still recomputes geometrically meaningful joins');
});

test('recipes roundtrip independently and attachment checks follow actual transformed coordinates',()=>{
  for(const[,build]of families){const c=build(),roundtrip=JSON.parse(JSON.stringify(c));assert.deepEqual(roundtrip,JSON.parse(JSON.stringify(build())));assert.equal(verifyFamilySymmetry(roundtrip).valid,true);}
  const c=polyhedral(),R=rotation([1,2,3],.47);for(const t of c.components)t.seed.vertices=t.seed.vertices.map(p=>applyAffine({matrix:R},p));const inverse=[R[0],R[3],R[6],R[1],R[4],R[7],R[2],R[5],R[8]];for(const r of c.rules){r.matrix=matMul(matMul(R,r.matrix),inverse);r.translation=applyAffine({matrix:R},r.translation);}delete c.connections;delete c.construction;assert.equal(verifyPolyhedralAttachments(c).valid,true,'No family marker or cached witness is trusted');
});

test('invalid public control values fail explicitly instead of generating unbounded grammars',()=>{
  for(const input of [{stages:4},{subdivisions:0},{symmetryOrder:12},{openness:NaN},{roll:1000}])assert.throws(()=>woven(input));
  for(const input of [{solid:'cube'},{attachment:'floating'},{scale:1},{roll:Infinity},{symmetryMode:'pretend'}])assert.throws(()=>polyhedral(input));
});
