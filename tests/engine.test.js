import test from 'node:test';
import assert from 'node:assert/strict';
import {IDENTITY,rotation,reflection,scaleMatrix,matMul,matVec,compose,applyAffine,singularValues,spectralRadius,spectralRadiusBounds,createSeed,generate,analyzeConfig,analyzeFinite,linkingNumber,segmentDistance,symmetryDirections,portSimilarity,compileScaffold,validateScaffold,scaffoldSurvey} from '../src/engine/index.js';

const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} should be near ${b}`);
const circle={id:'a',seed:{type:'circle'}};
const config=(overrides={})=>({components:[circle],rules:[{id:'half',from:'a',to:'a',matrix:scaleMatrix(.5),translation:[0,0,0]}],initial:[{type:'a'}],depth:3,...overrides});

test('row-major composition applies child before parent',()=>{
  const parent={matrix:rotation('z',Math.PI/2),translation:[1,2,3]},child={matrix:scaleMatrix(.5),translation:[2,0,0]},p=[4,2,0];
  const direct=applyAffine(parent,applyAffine(child,p)),composed=applyAffine(compose(parent,child),p);composed.forEach((x,i)=>near(x,direct[i]));
  near(composed[0],0);near(composed[1],6);near(composed[2],3);
});

test('singular values find Euclidean contraction, including anisotropy and shear',()=>{
  const sv=singularValues(matMul(rotation([1,2,3],.7),scaleMatrix([.2,.5,.9])));sv.forEach((x,i)=>near(x,[.9,.5,.2][i]));
  const a=analyzeConfig(config({rules:[{from:'a',to:'a',matrix:[.5,2,0,0,.5,0,0,0,.5],translation:[0,0,0]}]}));
  assert.equal(a.contractive,false);assert.ok(a.maxContraction>2);assert.equal(a.allSimilarities,false);
});

test('every closed seed repeats its first point exactly',()=>{
  for(const seed of [{type:'circle'},{type:'ellipse',radii:[1,.4]},{type:'polygon',sides:5},{type:'spline',points:[[0,0,0],[1,0,0],[1,1,1],[0,1,0]]},{type:'torus-knot',p:2,q:3},{type:'hopf-link'},{type:'parametric',x:[{cos:1}],y:[{sin:1}],z:[{sin:.3,frequency:3}]}]){
    for(const path of createSeed(seed,32)){assert.equal(path.closed,true);assert.deepEqual(path.points[0],path.points.at(-1));}
  }
});

test('graph paths preserve explicitly supplied junctions and need not be closed',()=>{
  const paths=createSeed({type:'graph',vertices:[[0,0,0],[1,0,0],[0,1,0]],edges:[[0,1],[0,2]]});assert.equal(paths.length,2);assert.equal(paths[0].closed,false);assert.deepEqual(paths[0].points[0],paths[1].points[0]);
});

test('replacement of circles by a single contraction shrinks rather than retaining a loop',()=>{
  const c=config(),g=generate(c,{depth:4,samples:16});assert.equal(g.curves.length,1);near(Math.hypot(...g.curves[0].points[0]),1/16);
  const a=analyzeConfig(c);assert.equal(a.closure.retainedInLimit,false);near(a.dimension.similarityExponent,0);
});

test('condensation retains all generations and supplies anchor dimension certificate',()=>{
  const c=config({constructionMode:'condensation',components:[{id:'a',seed:{type:'circle',center:[1,0,0]}}]});
  const g=generate(c,{depth:4,samples:16});assert.equal(g.curves.length,5);assert.deepEqual(g.curves.map(p=>p.generation),[0,1,2,3,4]);
  const a=analyzeConfig(c);assert.equal(a.closure.retainedInLimit,true);assert.equal(a.connectivity.status,'common-anchor sufficient condition');assert.equal(a.dimension.exact,1);
});

test('generation filters and explicit budgets are truthful',()=>{
  const c=config({rules:[{id:'a',from:'a',to:'a',matrix:scaleMatrix(.4),translation:[-1,0,0]},{id:'b',from:'a',to:'a',matrix:scaleMatrix(.4),translation:[1,0,0]}]});
  const g=generate(c,{depth:5,generations:'all',maxCurves:10,samples:16});assert.equal(g.curves.length,10);assert.equal(g.stats.truncated,true);assert.equal(g.stats.limitReason,'curve budget');
  const selected=generate(c,{depth:3,generations:[1,3],samples:16});assert.equal(selected.curves.length,10);assert.ok(selected.curves.every(p=>[1,3].includes(p.generation)));
  assert.throws(()=>generate(c,{depth:-1}),/depth/);assert.throws(()=>generate({...c,rules:[{from:'missing',to:'a'}]}),/unknown component/);
});

test('Perron root handles periodic and reducible nonnegative systems',()=>{
  near(spectralRadius([[0,2],[.5,0]]),1);near(spectralRadius([[1,1],[1,0]]),(1+Math.sqrt(5))/2);near(spectralRadius([[.4,10,0],[0,.2,0],[0,0,.8]]),.8);
});

test('graph-directed dimension solves spectral radius equation, excluding unreachable types',()=>{
  const c=config({components:[{id:'a',seed:{type:'circle'}},{id:'b',seed:{type:'circle'}},{id:'unused',seed:{type:'circle'}}],rules:[{from:'a',to:'a',matrix:scaleMatrix(.5)},{from:'a',to:'b',matrix:scaleMatrix(.5)},{from:'b',to:'a',matrix:scaleMatrix(.5)},{from:'unused',to:'unused',matrix:scaleMatrix(2)}]});
  const a=analyzeConfig(c);near(a.dimension.similarityExponent,Math.log((1+Math.sqrt(5))/2)/Math.log(2));assert.equal(a.contractive,true);assert.deepEqual(a.reachableComponents,['a','b']);
});

test('invariant ball contains generated points under translations and root placements',()=>{
  const c=config({constructionMode:'condensation',rules:[{from:'a',to:'a',matrix:matMul(rotation([1,1,0],.8),scaleMatrix(.55)),translation:[.3,-.2,.4]}],initial:[{type:'a',matrix:scaleMatrix(2),translation:[1,2,3]}]});
  const a=analyzeConfig(c),g=generate(c,{depth:6});assert.equal(a.boundedness.certified,true);assert.ok(g.curves.every(p=>p.points.every(v=>Math.hypot(...v)<=a.boundedness.radius+1e-9)));
});

test('finite Hopf link has two components, two graph cycles, and nonzero linking',()=>{
  const paths=createSeed({type:'hopf-link'},48),f=analyzeFinite(paths);assert.equal(f.betti0,2);assert.equal(f.betti1,2);assert.equal(f.coverage.completeContactSearch,true);assert.equal(Math.abs(f.linking[0].value),1);assert.equal(f.linking[0].reliable,true);
});

test('oriented linking changes sign under one curve reversal and ambient reflection',()=>{
  const [a,b]=createSeed({type:'hopf-link'},48),base=linkingNumber(a,b).value;
  near(linkingNumber({...a,points:[...a.points].reverse()},b).value,-base);
  const m=reflection([1,0,0]),reflect=p=>({...p,points:p.points.map(v=>matVec(m,v))});near(linkingNumber(reflect(a),reflect(b)).value,-base);
  assert.equal(linkingNumber(a,{...b,points:b.points.map(p=>[p[0]+5,p[1],p[2]])}).value,0);
  assert.equal(linkingNumber(a,a).reliable,false);
});

test('interior intersections are split in finite polyline topology',()=>{
  const curves=[{points:[[-1,0,0],[1,0,0]],closed:false},{points:[[0,-1,0],[0,1,0]],closed:false}],f=analyzeFinite(curves);assert.equal(f.betti0,1);assert.equal(f.betti1,0);assert.equal(f.vertices,5);assert.equal(f.edges,4);assert.equal(f.intersectionCandidates,1);
});

test('graph Betti number accounts for junctions',()=>{
  const curves=createSeed({type:'graph',vertices:[[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0]],edges:[[0,1],[1,2],[2,3],[3,0],[0,2],[1,3]]}),f=analyzeFinite(curves);assert.equal(f.betti0,1);assert.equal(f.betti1,4);
});

test('finite topology budgets expose incomplete coverage',()=>{
  const paths=createSeed({type:'hopf-link'},32),f=analyzeFinite(paths,{maxComparisons:1,maxPairs:0});assert.equal(f.coverage.completeContactSearch,false);assert.equal(f.coverage.linkPairsComplete,false);assert.match(f.topologyStatus,/provisional/);
});

test('segment distance treats crossing, skew and degenerate segments correctly',()=>{
  near(segmentDistance([-1,0,0],[1,0,0],[0,-1,0],[0,1,0]).distance,0);
  near(segmentDistance([-1,0,0],[1,0,0],[0,-1,1],[0,1,1]).distance,1);
  near(segmentDistance([0,0,0],[0,0,0],[1,0,0],[2,0,0]).distance,1);
});

test('symmetry helpers yield normalized vertex direction orbits',()=>{
  for(const [kind,n] of [['tetrahedral',4],['octahedral',6],['icosahedral',12]]){const d=symmetryDirections(kind);assert.equal(d.length,n);for(const p of d)near(Math.hypot(...p),1);}
  for(let n=2;n<=12;n++)assert.equal(symmetryDirections('cyclic',n).length,n);
});

test('nonzero floating anchor coincidence does not get an exact dimension certificate',()=>{
  const c=config({constructionMode:'condensation',anchor:[1,0,0],components:[{id:'a',seed:{type:'circle'}}],rules:[{from:'a',to:'a',matrix:scaleMatrix(.5),translation:[.5,0,0]}]});
  const a=analyzeConfig(c);assert.equal(a.connectivity.status,'common-anchor numerical witness');assert.equal(a.dimension.exact,null);
});

test('Perron estimates retain lower and upper bounds',()=>{
  const p=spectralRadiusBounds([[0,3],[1,0]]);assert.ok(p.lower<=Math.sqrt(3)+1e-12);assert.ok(p.upper>=Math.sqrt(3)-1e-12);assert.ok(p.upper-p.lower<1e-8);assert.equal(p.converged,true);
});

test('port similarity aligns arbitrary source ports and a vertical target edge',()=>{
  const A=[1,2,3],B=[2,4,6],U=[0,0,0],V=[0,0,1],m=portSimilarity(A,B,U,V,.7);
  applyAffine(m,A).forEach((v,k)=>near(v,U[k]));applyAffine(m,B).forEach((v,k)=>near(v,V[k]));
  singularValues(m.matrix).forEach(s=>near(s,1/Math.sqrt(14)));
});

test('port compiler validates connectedness and strict contraction',()=>{
  const diamond={vertices:[[2,3,4],[2,3,6],[3,3,5],[1,3,5]],edges:[[0,2,1,3,0]],ports:[0,1],roll:.3};
  const c=compileScaffold(diamond);assert.equal(c.rules.length,4);assert.equal(c.scaffold.seedCombinatorialBetti1,1);assert.equal(validateScaffold(c).valid,true);assert.equal(analyzeConfig(c).connectivity.pathConnected,true);
  assert.throws(()=>compileScaffold({...diamond,edges:[[0,1]]}),/connected/);
  assert.throws(()=>compileScaffold({vertices:[[-1,0,0],[1,0,0]],edges:[[0,1]],ports:[0,1]}),/does not contract/);
});

test('scaffold survey has 36 contractive endpoint-aligned configurations',()=>{
  const survey=scaffoldSurvey();assert.equal(survey.length,36);assert.equal(new Set(survey.map(c=>c.id)).size,36);
  for(const c of survey){assert.equal(c.constructionMode,'replacement');assert.equal(validateScaffold(c).valid,true);assert.ok(c.scaffold.maxScale<.5);assert.ok([2,3,4].includes(c.scaffold.seedCombinatorialBetti1));}
});

test('port-aligned finite bouquet replacements remain connected at several levels',()=>{
  const c=scaffoldSurvey()[18];for(const depth of [0,1,2]){const g=generate(c,{depth,maxCurves:1000});assert.equal(g.stats.truncated,false);const topology=analyzeFinite(g.curves,{maxCurves:1000,maxComparisons:5000000,maxPairs:0});assert.equal(topology.coverage.completeContactSearch,true);assert.equal(topology.betti0,1);}
});

test('editing scaffold matrices invalidates the connected-attractor certificate',()=>{
  const c=scaffoldSurvey()[0];c.rules[0].translation[0]+=.01;assert.equal(validateScaffold(c).valid,false);const a=analyzeConfig(c);assert.equal(a.connectivity.status,'unresolved');assert.ok(a.warnings.some(w=>w.includes('construction formula')));
});

test('worldScale is an exact uniform-scale proxy and RMS under anisotropy',()=>{
  const g=generate(config(),{depth:3});near(g.curves[0].worldScale,.125);
  const h=generate(config({initial:[{type:'a',matrix:scaleMatrix([1,2,3])}]}),{depth:0});near(h.curves[0].worldScale,Math.sqrt(14/3));
});
