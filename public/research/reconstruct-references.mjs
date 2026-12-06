// Source conversion and independent finite checks; run with Node >=20.
// Original recipes: okwhynot-wtf, MIT. See ATTRIBUTION.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'reference-configs');
fs.mkdirSync(out, { recursive: true });
const read = f => JSON.parse(fs.readFileSync(path.join(here, f), 'utf8'));
const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0);
const sub = (a,b) => a.map((x,i)=>x-b[i]);
const add = (a,b) => a.map((x,i)=>x+b[i]);
const mul = (a,s) => a.map(x=>x*s);
const norm = a => Math.hypot(...a);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mv = (m,v) => [dot(m.slice(0,3),v),dot(m.slice(3,6),v),dot(m.slice(6,9),v)];
const mm = (a,b) => Array.from({length:9},(_,i)=>dot(a.slice(3*Math.floor(i/3),3*Math.floor(i/3)+3),[b[i%3],b[3+i%3],b[6+i%3]]));
const trans = m => [m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
const eye = [1,0,0,0,1,0,0,0,1];
const det = m=>dot(m.slice(0,3),cross(m.slice(3,6),m.slice(6,9)));
const err = (a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const frac = s => {const q=String(s).split('/').map(Number); return q.length===2?q[0]/q[1]:q[0];};
const files = {
 upright:'source-upright-loops-data-upright-loops.json',
 counterflow:'source-upright-loops-research-nested-infinities-source-open_counterflow.json',
 rope:'source-upright-loops-research-nested-infinities-source-three_strand_rope.json',
 rings:'source-rotational-seed-fractals-survey-open-center-m3-q1_2.json'
};
const data = Object.fromEntries(Object.entries(files).map(([k,f])=>[k,read(f)]));
function seed(d) {return {type:'graph',vertices:d.construction.vertices,edges:d.construction.edges};}
function rules(d,from,to) {return d.maps.map((m,i)=>({id:`${from}-${i}`,from,to,matrix:m.R.flat().map(x=>x*m.r),translation:m.t,sourceMapIndex:i,sourceGroup:m.group??m.orbit??null}));}
const common = {schemaVersion:1,constructionMode:'replacement',depth:2,reference:true,novelty:{classification:'known reference reconstruction',confidence:'not a new discovery'},notes:'Numerical rendering export. Authoritative rational/radical definitions and original source references are attached. Finite graph geometry is an approximant, not the infinite attractor.'};
const configs = [
 {...common,id:'reference-upright-loops',name:'Upright Loops · reference',components:[{id:'G',label:'Whole two-loop graph',seed:seed(data.upright)}],rules:rules(data.upright,'G','G'),initial:[{type:'G'}],symmetry:{name:'not classified',status:'only identity found among signed-permutation conjugacies'},source:{url:'https://github.com/okwhynot-wtf/upright-loops/blob/3e66787ca1862fbe2f1d1a9a937dd705618ad8b8/data/upright-loops.json',commit:'3e66787ca1862fbe2f1d1a9a937dd705618ad8b8',exactConstruction:data.upright.construction}},
 {...common,id:'reference-open-counterflow',name:'Open Counterflow · related reference',components:[{id:'L',label:'Whole linked pair and bridge',seed:seed(data.counterflow)}],rules:rules(data.counterflow,'L','L'),initial:[{type:'L'}],symmetry:{name:'not classified',status:'unknown'},source:{url:'https://github.com/okwhynot-wtf/upright-loops/blob/3e66787ca1862fbe2f1d1a9a937dd705618ad8b8/research/nested-infinities/source/open_counterflow.json',commit:'3e66787ca1862fbe2f1d1a9a937dd705618ad8b8',exactConstruction:data.counterflow.construction},notes:'Available related 29-map recipe. NOT asserted to be the precise Threaded Loops Gold film recipe: published recipe hashes differ.'},
 {...common,id:'reference-nested-infinities',name:'Nested Infinities · coupled reference',components:[{id:'L',label:'Loop state',seed:seed(data.counterflow)},{id:'R',label:'Rope state',seed:seed(data.rope)}],rules:[...rules(data.counterflow,'L','R'),...rules(data.rope,'R','L')],initial:[{type:'L'}],symmetry:{name:'not classified',status:'unknown'},source:{url:'https://okwhynot-wtf.github.io/upright-loops/nested-infinities/',commit:'3e66787ca1862fbe2f1d1a9a937dd705618ad8b8',exactConstruction:{L:data.counterflow.construction,R:data.rope.construction}},notes:'L = union of 29 F_i(R); R = union of 42 G_j(L). Two steps give 1218 maps. This is an existing mutual-recursion baseline.'}
];
// Split each source segment at every seed endpoint on it. This makes junctions
// explicit, so the source graph correctly has V=18,E=21,beta1=4.
function splitGraph(edges) {
 const vertices=[];
 const index=p=>{let i=vertices.findIndex(v=>norm(sub(v,p))<1e-12);if(i<0){i=vertices.length;vertices.push(p);}return i;};
 for(const e of edges){index(e.u);index(e.v);}
 const pairs=[];
 for(const e of edges){const v=sub(e.v,e.u),vv=dot(v,v); const on=vertices.map((p,i)=>({i,t:dot(sub(p,e.u),v)/vv,p})).filter(o=>o.t>=-1e-12&&o.t<=1+1e-12&&norm(sub(o.p,add(e.u,mul(v,o.t))))<1e-12).sort((a,b)=>a.t-b.t);for(let j=1;j<on.length;j++)pairs.push([on[j-1].i,on[j].i]);}
 return {type:'graph',vertices,edges:pairs};
}
configs.push({...common,id:'reference-three-rings',name:'Three Rings · reference',depth:1,components:[{id:'G',label:'Borromean graph and bridges',seed:splitGraph(data.rings.seed_edges)}],rules:rules(data.rings,'G','G'),initial:[{type:'G'}],symmetry:{name:'at least C3',status:'exact conjugacy in rational source'},source:{url:'https://github.com/okwhynot-wtf/rotational-seed-fractals/blob/5f8a65b87122c38e260ed74f982fb73a94ba4f3a/survey/open-center-m3-q1_2.json',commit:'5f8a65b87122c38e260ed74f982fb73a94ba4f3a',exactConstruction:data.rings.definition,exactMaps:data.rings.exact_maps},notes:'117 ratio-1/12 similarities. Source graph is literally retained in the limit by interval covering; finite depth may be capped by the viewer.'});
for(const c of configs)fs.writeFileSync(path.join(out,`${c.id}.json`),JSON.stringify(c,null,2)+'\n');
function audit(name,d) {
 let orth=0,orient=0,endpoints=0,construction=0;
 const ratios=[];
 d.maps.forEach((m,i)=>{
   const R=m.R.flat(); orth=Math.max(orth,err(mm(trans(R),R),eye)); orient=Math.max(orient,Math.abs(det(R)-1));ratios.push(m.r);
   const ends=d.construction?.reference_endpoints??m.source_endpoints;
   const target=d.construction?d.construction.edges[i].map(j=>d.construction.vertices[j]):m.edge;
   for(let j=0;j<2;j++)endpoints=Math.max(endpoints,norm(sub(add(mul(mv(R,ends[j]),m.r),m.t),target[j])));
   if(d.construction){
     const U=target[0],V=target[1],e=sub(V,U),r=norm(e)/2,v=mul(e,1/norm(e));
     const axis=d.construction.frame_axes?.[i]??[0,0,1]; const av=cross(axis,v); const w=mul(av,1/norm(av)),n=cross(v,w),q=frac(d.construction.twist_half_angle_tangents[i]),co=(1-q*q)/(1+q*q),si=2*q/(1+q*q);
     const cols=[v,add(mul(w,co),mul(n,si)),add(mul(w,-si),mul(n,co))]; const reconstructed=trans(cols.flat());
     construction=Math.max(construction,err(R,reconstructed),Math.abs(m.r-r),err(m.t,mul(add(U,V),0.5)));
   }
 });
 let lo=0,hi=10;for(let i=0;i<100;i++){let mid=(lo+hi)/2;if(ratios.reduce((s,r)=>s+r**mid,0)>1)lo=mid;else hi=mid;}
 return {name,mapCount:d.maps.length,minRatio:Math.min(...ratios),maxRatio:Math.max(...ratios),maxOrthogonalityResidual:orth,maxDeterminantOneResidual:orient,maxEndpointResidual:endpoints,maxIndependentConstructionResidual:construction,similarityPowerSumRoot:(lo+hi)/2,status:'floating-point finite checks, tolerance 1e-12; not an all-scale topology proof',pass:Math.max(orth,orient,endpoints,construction)<1e-12&&Math.max(...ratios)<1};
}
const U=data.upright.maps.map(m=>({A:m.R.flat().map(x=>m.r*x),t:m.t}));
const H=[-1,0,0,0,-1,0,0,0,1];
const perm=U.map(m=>U.findIndex(n=>err(mm(H,m.A),n.A)<1e-12&&err(mv(H,m.t),n.t)<1e-12));
const axisPermutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]],conjugacies=[];
for(const axes of axisPermutations)for(let bits=0;bits<8;bits++){
 const Q=Array(9).fill(0);for(let i=0;i<3;i++)Q[3*i+axes[i]]=(bits>>i)&1?-1:1;
 const permutation=U.map(m=>U.findIndex(n=>err(mm(mm(Q,m.A),trans(Q)),n.A)<1e-12&&err(mv(Q,m.t),n.t)<1e-12));
 if(permutation.every(i=>i>=0)&&new Set(permutation).size===U.length)conjugacies.push({matrix:Q,permutation});
}
const receipt={generatedDate:'2026-12-06',scope:'Independent finite reconstruction checks only',sources:Object.entries(files).map(([key,file])=>({key,file,sha256:createHash('sha256').update(fs.readFileSync(path.join(here,file))).digest('hex')})),audits:Object.entries(data).map(([k,d])=>audit(k,d)),uprightHalfTurn:{matrix:H,leftActionPermutation:perm,isMapPermutation:perm.every(i=>i>=0),interpretation:'This half-turn does NOT permute the defining maps by left action. This rejected sufficient-symmetry test is not a reconstruction failure, and does not disprove attractor symmetry.'},uprightSignedCoordinateConjugacies:{tested:48,conjugacies,status:'numerical sufficient symmetry search, tolerance 1e-12',interpretation:'Only the identity permutes the maps by Q f Q^-1 among the 48 signed-coordinate matrices. This is not a classification of every possible symmetry of the attractor.'},configs:configs.map(c=>({id:c.id,file:`reference-configs/${c.id}.json`,mapCount:c.rules.length,initial:c.initial}))};
fs.writeFileSync(path.join(here,'reference-verification.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt,null,2));
if(receipt.audits.some(a=>!a.pass))process.exitCode=1;

