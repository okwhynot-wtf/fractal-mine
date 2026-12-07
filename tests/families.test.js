import test from 'node:test';
import assert from 'node:assert/strict';
import {families,createFamily,familyEntries,familyOf} from '../src/families/catalogue.js';
import {necklaceMaps,sixfoldMaps} from '../src/families/reference-data.js';
import {analyzeConfig,generate,createSeed,linkingNumber,validateScaffold} from '../src/engine/index.js';
import {minimizeTypes,evaluateConfig} from '../src/discovery/novelty.js';
import {enumerateReturnCycles} from '../src/film/recursion.js';

const semanticMap=map=>({matrix:map.matrix,translation:map.translation});
function occupancy(config){
  const curves=generate(config,{depth:1,generations:'last',samples:32,maxCurves:2000,maxPoints:100000}).curves,points=curves.flatMap(c=>c.points),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const point of points)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],point[k]);hi[k]=Math.max(hi[k],point[k]);}
  const center=lo.map((v,k)=>(v+hi[k])/2),span=Math.max(...hi.map((v,k)=>v-lo[k]));
  return new Set(points.map(p=>p.map((v,k)=>Math.round(24*(v-center[k])/span)).join(',')));
}

test('eight registry families expose semantic controls and three independent named entries each',()=>{
  assert.deepEqual(families.map(f=>f.id),['necklaces','crowns','sculptures','braids','cages','networks','links','alternating']);
  const entries=familyEntries();assert.equal(entries.length,24);assert.equal(new Set(entries.map(e=>e.id)).size,24);
  for(const family of families){assert.equal(entries.filter(e=>e.config.design.familyId===family.id).length,3);assert.ok(family.controls.length>=3);for(const control of family.controls){assert.ok(control.key&&control.label);assert.ok(['range','select'].includes(control.type));if(control.type==='range')assert.ok(control.min<control.max&&control.step>0);else assert.ok(control.options.every(o=>o.value&&o.label));}}
});

test('all named recipes are bounded contractive proper-similarity systems with useful complete finite defaults',()=>{
  for(const entry of familyEntries()){
    const config=entry.config,a=analyzeConfig(config);assert.equal(a.valid,true,entry.id);assert.equal(a.contractive,true,entry.id);assert.equal(a.allSimilarities,true,entry.id);assert.equal(a.allInvertible,true,entry.id);
    for(const component of config.components){const count=config.rules.filter(r=>r.from===component.id).length;assert.ok(count>=3&&count<=12,`${entry.id}: unexpected branching ${count}`);}
    const geometry=generate(config,{depth:2,samples:24,maxCurves:2400,maxPoints:80000});assert.equal(geometry.stats.truncated,false,entry.id);assert.ok(geometry.curves.length>0,entry.id);
    const cycles=enumerateReturnCycles(config,{maxLength:3,firstReturnOnly:true});assert.ok(cycles.length>0,entry.id);assert.ok(cycles.every(c=>c.valid&&c.scale>0&&c.scale<1),entry.id);
  }
});

test('control extrema and select choices recompile without losing contraction or graph alignment',()=>{
  for(const family of families)for(const control of family.controls)for(const value of control.type==='select'?control.options.map(o=>o.value):[control.min,control.max]){
    const config=createFamily(family.id,{[control.key]:value}),a=analyzeConfig(config);assert.equal(a.valid,true,`${family.id}/${control.key}/${value}`);assert.equal(a.contractive,true,`${family.id}/${control.key}/${value}`);
    if(config.scaffold)assert.equal(validateScaffold(config).valid,true,`${family.id}/${control.key}/${value}`);
  }
});

test('graph-motif families retain the port-aligned compiler witness',()=>{
  for(const id of ['crowns','braids','cages','networks']){
    const config=createFamily(id),witness=validateScaffold(config);assert.equal(config.constructionMode,'replacement');assert.equal(witness.valid,true,id);assert.ok(witness.maxEndpointResidual<1e-12,id);assert.equal(analyzeConfig(config).connectivity.pathConnected,true,id);
  }
});

test('family geometry differs after centering and scale normalization, not only by labels',()=>{
  const signatures=families.map(f=>({id:f.id,voxels:occupancy(createFamily(f.id))}));
  for(let i=0;i<signatures.length;i++)for(let j=i+1;j<signatures.length;j++){
    const a=signatures[i],b=signatures[j],intersection=[...a.voxels].filter(v=>b.voxels.has(v)).length,union=new Set([...a.voxels,...b.voxels]).size,difference=1-intersection/union;
    assert.ok(difference>.1,`${a.id} and ${b.id} have almost identical normalized finite geometry (${difference})`);
  }
  for(const family of families){const entries=familyEntries().filter(e=>e.config.design.familyId===family.id),keys=entries.map(e=>JSON.stringify([...occupancy(e.config)].sort()));assert.equal(new Set(keys).size,3,`${family.id}: variants repeat the same generated geometry`);}
});

test('central necklace and Sixfold maps match supplied adapters, and altered maps drop inherited claims',()=>{
  const necklace=createFamily('necklaces'),sixfold=createFamily('sculptures');
  assert.deepEqual(necklace.rules.map(semanticMap),necklaceMaps().maps.map(semanticMap));assert.deepEqual(sixfold.rules.map(semanticMap),sixfoldMaps().maps.map(semanticMap));
  assert.equal(necklace.provenance.formulaMatched,true);assert.equal(sixfold.provenance.formulaMatched,true);assert.equal(sixfold.presentation.kind,'sculpture');assert.equal(sixfold.presentation.depth,5);assert.equal(sixfold.depth,5);
  const changed=createFamily('necklaces',{twist:40});assert.equal(changed.provenance.formulaMatched,false);assert.equal(changed.provenance.idealFormulaProperties,undefined);assert.ok(changed.provenance.caveats.some(c=>c.includes('not carried over')));
  assert.equal(createFamily('sculptures',{height:1.2}).provenance.formulaMatched,false);
});

test('links retain a true Hopf seed while leaving global inter-copy topology unclaimed',()=>{
  const config=createFamily('links'),paths=createSeed(config.components[0].seed,48),link=linkingNumber(paths[0],paths[1]);assert.equal(config.constructionMode,'condensation');assert.equal(link.reliable,true);assert.equal(Math.abs(link.value),1);assert.ok(config.notes.some(n=>n.includes('unclassified')));
});

test('every alternating motif pair has real A/B stages and quotient recurrence period two',()=>{
  const motifs=['necklace','crown','braid','cage','network','link'];
  for(const motifA of motifs)for(const motifB of motifs){
    const config=createFamily('alternating',{motifA,motifB});assert.equal(config.components.length,2);assert.deepEqual(config.stages.map(s=>s.type),['A','B']);assert.ok(config.rules.every(r=>(r.from==='A'&&r.to==='B')||(r.from==='B'&&r.to==='A')));
    const quotient=minimizeTypes(config);assert.equal(quotient.quotientTypeCount,2,`${motifA}→${motifB}`);
    assert.equal(evaluateConfig(config,{depth:1,samples:16}).metrics.grammar.period,2,`${motifA}→${motifB}`);
    for(const [depth,type] of [[0,'A'],[1,'B'],[2,'A']]){const geometry=generate(config,{depth,generations:'last',samples:16});assert.ok(geometry.curves.length>0);assert.ok(geometry.curves.every(c=>c.component===type),`${motifA}→${motifB}: generation ${depth}`);}
    assert.equal(config.exactScaffold,undefined,'Single-family graph certificates must not leak into a mixed grammar');
  }
});

test('recipe validation survives JSON import but rejects stale metadata after actual geometry edits',()=>{
  for(const entry of familyEntries()){
    const imported=JSON.parse(JSON.stringify(entry.config)),family=familyOf(imported);assert.equal(family?.id,entry.config.design.familyId);assert.deepEqual(family.parameters,entry.config.design.parameters);
    imported.name='A personal title';assert.equal(familyOf(imported)?.id,family.id);
    imported.rules[0].translation[0]+=.001;assert.equal(familyOf(imported),null,entry.id);
  }
  const altered=createFamily('crowns');altered.design.parameters.count=6;assert.equal(familyOf(altered),null);
});

test('recipes and entry lists are reproducible without shared mutable configuration objects',()=>{
  assert.deepEqual(createFamily('alternating',{motifA:'network',motifB:'cage'}),createFamily('alternating',{motifA:'network',motifB:'cage'}));
  const one=familyEntries(),two=familyEntries();one[0].config.rules[0].translation[0]=100;assert.notEqual(two[0].config.rules[0].translation[0],100);
  assert.throws(()=>createFamily('unknown'),/Unknown construction family/);assert.throws(()=>createFamily('alternating',{motifA:'imaginary'}),/Unknown motifA/);assert.throws(()=>createFamily('crowns',{openness:NaN}),/finite/);
});
