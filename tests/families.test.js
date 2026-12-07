import test from 'node:test';
import assert from 'node:assert/strict';
import {families,createFamily,familyEntries,legacyFamilyEntries,createLegacyFamily,familyOf,verifyFamilySymmetry,verifyPortConnections} from '../src/families/catalogue.js';
import {familyEntries as originalEntries,createFamily as originalFamily} from '../src/families/legacy.js';
import {generate,analyzeConfig,linkingNumber,createSeed} from '../src/engine/index.js';
import {minimizeTypes,evaluateConfig} from '../src/discovery/novelty.js';
import {enumerateReturnCycles} from '../src/film/recursion.js';
import {packTrails} from '../src/families/orbit-compiler.js';

const motifs=['necklace','crown','braid','cage','network','link'];
const configGeometry=c=>JSON.stringify([c.components,c.rules,c.initial,c.constructionMode]);
function occupancy(config){const points=generate(config,{depth:1,generations:'last',maxCurves:4000,maxPoints:300000}).curves.flatMap(c=>c.points),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const p of points)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}const center=lo.map((x,k)=>(x+hi[k])/2),size=Math.max(...hi.map((x,k)=>x-lo[k]));return new Set(points.map(p=>p.map((x,k)=>Math.round(24*(x-center[k])/size)).join(',')));}

test('v2 has eight families and 24 distinct presets, with explicit prefer/strict/unrestricted controls',()=>{
 assert.equal(families.length,8);const entries=familyEntries();assert.equal(entries.length,24);assert.equal(new Set([...entries,...legacyFamilyEntries()].map(e=>e.id)).size,48);
 for(const f of families){assert.equal(f.defaults.symmetryMode,'prefer');assert.deepEqual(f.controls.find(c=>c.key==='symmetryMode').options.map(o=>o.value),['prefer','strict','unrestricted']);assert.equal(entries.filter(e=>e.config.design.familyId===f.id).length,3);}
});

test('every v1 recipe is preserved exactly and old metadata dispatches to the old compiler',()=>{
 assert.deepEqual(legacyFamilyEntries(),originalEntries());assert.deepEqual(familyEntries({version:'v1'}),originalEntries());
 for(const e of originalEntries()){assert.equal(familyOf(e.config).version,'v1');assert.deepEqual(createFamily(e.config.design.familyId,e.config.design.parameters,{version:'v1'}),originalFamily(e.config.design.familyId,e.config.design.parameters));}
 assert.deepEqual(createLegacyFamily('sculptures'),originalFamily('sculptures'));assert.deepEqual(createLegacyFamily('necklaces'),originalFamily('necklaces'));
});

test('all v2 presets have independently verified symmetry, proper contractions and complete depth-two evaluations',()=>{
 for(const e of familyEntries()){
  const c=e.config,a=analyzeConfig(c),v=verifyFamilySymmetry(c);assert.equal(c.design.schema,'fractal-family-v2');assert.equal(a.valid,true,e.id);assert.equal(a.contractive,true,e.id);assert.equal(a.allSimilarities,true,e.id);assert.equal(a.allInvertible,true,e.id);assert.equal(v.verified,true,e.id);assert.ok(Object.values(v.checks).every(Boolean),e.id);
  const g=generate(c,{depth:2,samples:24,maxCurves:2400,maxPoints:80000});assert.equal(g.stats.truncated,false,e.id);assert.ok(g.curves.length,e.id);assert.ok(enumerateReturnCycles(c,{maxLength:2,firstReturnOnly:true,maxCycles:32}).some(x=>x.valid),e.id);
  assert.equal(c.provenance.formulaMatched,false);assert.equal(c.novelty.historicalNovelty,false);
 }
});

test('all control extremes and C2-C6/C12 choices stay contractive and preserve their selected symmetry mode',()=>{
 for(const f of families)for(const control of f.controls)for(const value of control.type==='select'?control.options.map(o=>o.value):[control.min,control.max]){
  const c=createFamily(f.id,{[control.key]:value}),label=`${f.id}/${control.key}/${value}`;assert.equal(analyzeConfig(c).contractive,true,label);
  assert.equal(verifyFamilySymmetry(c).valid,c.design.parameters.symmetryMode!=='unrestricted',label);
 }
});

test('strict and prefer compile the same complete rule orbits; unrestricted deliberately changes actual placements',()=>{
 for(const f of families){const preferred=createFamily(f.id),strict=createFamily(f.id,{symmetryMode:'strict'}),unrestricted=createFamily(f.id,{symmetryMode:'unrestricted'});assert.equal(configGeometry(preferred),configGeometry(strict));assert.notEqual(configGeometry(preferred),configGeometry(unrestricted));assert.equal(verifyFamilySymmetry(unrestricted).verified,false);assert.equal(unrestricted.symmetryAction,undefined);assert.equal(familyOf(unrestricted).parameters.symmetryMode,'unrestricted');}
});

test('connected graph replacements cover every seed edge; retained links separately certify endpoint attachment',()=>{
 for(const id of ['necklaces','crowns','braids','cages','networks']){const c=createFamily(id),v=verifyPortConnections(c);assert.equal(v.valid,true,id);assert.equal(v.allEdgesCovered,true,id);assert.equal(v.seedConnected,true,id);assert.equal(v.endpointsValid,true,id);assert.equal(v.coverageRequired,true,id);assert.ok(v.maxResidual<1e-12,id);}
 const links=verifyPortConnections(createFamily('links'));assert.equal(links.valid,true);assert.equal(links.allEdgesCovered,false);assert.equal(links.coverageRequired,false);assert.equal(links.seedConnected,true);assert.equal(links.endpointsValid,true);assert.equal(verifyPortConnections(createFamily('sculptures')).valid,false);
});

test('all 36 alternating combinations preserve complete symmetry, true stage period two and matching child ports',()=>{
 for(const motifA of motifs)for(const motifB of motifs){const c=createFamily('alternating',{motifA,motifB}),label=`${motifA}→${motifB}`;assert.deepEqual(c.stages.map(s=>s.type),['A','B']);assert.ok(c.rules.every(r=>r.from!==r.to));assert.equal(minimizeTypes(c).quotientTypeCount,2,label);assert.equal(evaluateConfig(c,{depth:1,samples:16}).metrics.grammar.period,2,label);assert.equal(verifyFamilySymmetry(c).valid,true,label);assert.equal(verifyPortConnections(c).valid,true,label);for(const [depth,type] of [[0,'A'],[1,'B'],[2,'A']]){const geometry=generate(c,{depth,generations:'last',maxCurves:10000,maxPoints:300000});assert.ok(geometry.curves.length);assert.ok(geometry.curves.every(curve=>curve.component===type));}}
});

test('new linked motifs contain actual closed polygonal Hopf pairs before recursive interactions are considered',()=>{
 const c=createFamily('links'),paths=createSeed(c.components[0].seed),n=Number(c.design.parameters.symmetryOrder),start=paths.length-2*n;
 for(let i=0;i<n;i++){const link=linkingNumber(paths[start+i],paths[start+n+i]);assert.equal(link.reliable,true);assert.equal(Math.abs(link.value),1);}
});

test('normalized finite geometry distinguishes families and their three variations',()=>{
 const sets=families.map(f=>({id:f.id,set:occupancy(createFamily(f.id))}));for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++){const a=sets[i],b=sets[j],intersection=[...a.set].filter(v=>b.set.has(v)).length,union=new Set([...a.set,...b.set]).size;assert.ok(1-intersection/union>.1,`${a.id}/${b.id}`);}
 for(const f of families){const signatures=familyEntries().filter(e=>e.config.family===f.id).map(e=>JSON.stringify([...occupancy(e.config)].sort()));assert.equal(new Set(signatures).size,3,f.id);}
});

test('JSON roundtrips retain versioned recipes; edited geometry cannot keep family controls or symmetry claims',()=>{
 for(const e of familyEntries()){const c=JSON.parse(JSON.stringify(e.config));assert.equal(familyOf(c).version,'v2');assert.deepEqual(familyOf(c).parameters,c.design.parameters);c.name='My title';assert.ok(familyOf(c));c.rules[0].translation[0]+=.01;assert.equal(familyOf(c),null);assert.equal(verifyFamilySymmetry(c).valid,false);}
 const c=createFamily('alternating');c.components[1].seed.vertices[2][0]+=.01;assert.equal(verifyFamilySymmetry(c).valid,false);assert.equal(familyOf(c),null);
});

test('trail packing uses every supplied segment exactly once and introduces no false connectors',()=>{
 for(const [n,edges] of [[5,[[0,1],[1,2],[1,3],[1,4]]],[4,[[0,1],[1,2],[2,3],[3,0],[0,2]]],[6,[[0,1],[1,2],[3,4],[4,5]]]]){const paths=packTrails(n,edges),key=e=>[...e].sort((a,b)=>a-b).join(','),actual=paths.flatMap(p=>p.slice(1).map((v,i)=>key([p[i],v]))).sort();assert.deepEqual(actual,edges.map(key).sort());}
});
