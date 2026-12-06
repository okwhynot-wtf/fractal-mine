import { generate, analyzeConfig, linkingNumber } from '../engine/index.js';
import { experiments, makeExperiment, parameterGrid } from './experiments.js';

// Fixed normalizations make distances comparable between generations/runs.
// Scores are descriptor novelty against this archive, not historical novelty.
export const descriptorDefinitions = [
  ['effective-type-count','quotient rule graph',.9],['seed-cycles','quotient seed topology',1.5],['seed-junctions','quotient seed topology',1.5],['knotted-seed-fraction','quotient seed topology',1.4],
  ['linked-seed-fraction','seed topology',1.5],['graph-cycle-rank','rule graph',1.1],['strong-components','rule graph',1],['recurrence-period','rule graph',1.2],
  ['mean-branching','rule graph',.8],['degree-variation','rule graph',.9],['mean-contraction','affine rules',.9],['scale-variation','affine rules',1],
  ['anisotropy','affine rules',1.2],['reflection-fraction','affine rules',1.2],['translation-spread','affine rules',.8],['origin-fixed-fraction','affine rules',1.2],
  ['planarity','finite geometry',.65],['elongation','finite geometry',.65],['radial-spread','finite geometry',.6],['voxel-occupancy','finite geometry',.6],
  ['occupancy-growth','finite geometry',.6],['seed-to-map-size','affine rules',.6],['declared-orbit-order','arrangement',.5],['closed-path-fraction','seed topology',1.3]
].map(([name,group,weight])=>({name,group,weight}));
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const squash=(v,s=1)=>Math.max(0,v)/(Math.max(0,v)+s);
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(v=>(v-m)**2)));};
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export function seededRandom(seed=20261206){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
const canonical=value=>JSON.stringify(value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,JSON.parse(canonical(value[k]))])):Array.isArray(value)?value.map(v=>JSON.parse(canonical(v))):value);
// A deterministic 64-bit FNV-1a fingerprint over the ordered, exact serialized
// prior IDs/configurations. This identifies search context, not authenticity.
function archiveFingerprint(records){
  const serialized=canonical(records.map(r=>({id:r.id,config:r.config})));let hash=0xcbf29ce484222325n;
  for(let i=0;i<serialized.length;i++){hash^=BigInt(serialized.charCodeAt(i));hash=(hash*0x100000001b3n)&0xffffffffffffffffn;}
  return hash.toString(16).padStart(16,'0');
}

/** Safe syntactic bisimulation: no rounding or inferred geometric equivalence. */
export function minimizeTypes(config){
  const ids=config.components.map(c=>c.id),seedKeys=config.components.map(c=>canonical(c.seed));
  const number=keys=>{const unique=[...new Set(keys)].sort();return keys.map(k=>unique.indexOf(k));};
  let colors=number(seedKeys);
  for(let step=0;step<ids.length;step++){
    const signatures=ids.map((id,i)=>seedKeys[i]+'|'+[...new Set(config.rules.filter(r=>r.from===id).map(r=>canonical({matrix:r.matrix??[1,0,0,0,1,0,0,0,1],translation:r.translation??[0,0,0],target:colors[ids.indexOf(r.to)]})))].sort().join('|'));
    const next=number(signatures),same=ids.every((_,i)=>ids.every((__,j)=>(colors[i]===colors[j])===(next[i]===next[j])));colors=next;if(same)break;
  }
  const classes=[...new Set(colors)].sort((a,b)=>a-b).map(color=>ids.filter((_,i)=>colors[i]===color));
  const toClass=new Map(classes.flatMap((members,i)=>members.map(id=>[id,`Q${i}`]))),components=classes.map((members,i)=>({...config.components.find(c=>c.id===members[0]),id:`Q${i}`}));
  const rules=[];
  for(const [i,members] of classes.entries()){
    const seen=new Set();for(const r of config.rules.filter(r=>r.from===members[0])){
      const next={from:`Q${i}`,to:toClass.get(r.to),matrix:r.matrix??[1,0,0,0,1,0,0,0,1],translation:r.translation??[0,0,0]},key=canonical(next);
      if(!seen.has(key)){seen.add(key);rules.push({...next,id:`q-rule-${rules.length}`});}
    }
  }
  const initial=[],seenRoots=new Set();for(const root of config.initial??config.components.map(c=>({type:c.id}))){const p={type:toClass.get(root.type),matrix:root.matrix??[1,0,0,0,1,0,0,0,1],translation:root.translation??[0,0,0]},key=canonical(p);if(!seenRoots.has(key)){seenRoots.add(key);initial.push(p);}}
  return{config:{...config,components,rules,initial},originalTypeCount:ids.length,quotientTypeCount:classes.length,mergedTypeCount:ids.length-classes.length,classes,
    originalMapCount:config.rules.length,quotientMapCount:rules.length,method:'Exact serialized seed and affine-map bisimulation; duplicate union maps removed; no numeric rounding',scope:'Sufficient equivalence only: different encodings of equal seeds/maps can remain unmerged.'};
}

function graphStats(config){
  const ids=config.components.map(c=>c.id),n=ids.length,adj=Array.from({length:n},()=>[]),out=Array(n).fill(0);
  for(const r of config.rules){const a=ids.indexOf(r.from),b=ids.indexOf(r.to);if(a>=0&&b>=0){adj[a].push(b);out[a]++;}}
  const reach=adj.map((a,i)=>Array.from({length:n},(_,j)=>i===j||a.includes(j)));
  for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)reach[i][j]||=reach[i][k]&&reach[k][j];
  const seen=new Set(),scc=[];for(let i=0;i<n;i++)if(!seen.has(i)){const c=[];for(let j=0;j<n;j++)if(reach[i][j]&&reach[j][i]){seen.add(j);c.push(j);}scc.push(c);}
  let period=0;
  for(const c of scc){const dist=Array(n).fill(null),queue=[c[0]],inside=new Set(c);dist[c[0]]=0;for(let q=0;q<queue.length;q++)for(const v of adj[queue[q]])if(inside.has(v)&&dist[v]===null){dist[v]=dist[queue[q]]+1;queue.push(v);}
    let g=0;for(const u of c)for(const v of adj[u])if(inside.has(v))g=gcd(g,Math.abs(dist[u]+1-dist[v]));period=Math.max(period,g);
  }
  const parent=Array.from({length:n},(_,i)=>i);const find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
  for(let u=0;u<n;u++)for(const v of adj[u])parent[find(u)]=find(v);
  const weak=new Set(parent.map((_,i)=>find(i))).size;
  return {types:n,maps:config.rules.length,scc:scc.length,period,weak,cycleRank:config.rules.length-n+weak,meanBranching:mean(out),degreeVariation:sd(out),outDegrees:out};
}
function seedStats(seed){
  if(seed.type==='group')return seed.seeds.map(seedStats).reduce((a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+b[k]])),{paths:0,cycles:0,junctions:0,knots:0,links:0,closed:0});
  if(seed.type==='hopf-link')return{paths:2,cycles:2,junctions:0,knots:0,links:1,closed:2};
  if(seed.type==='graph'){
    const n=seed.vertices.length,p=Array.from({length:n},(_,i)=>i),d=Array(n).fill(0),f=i=>p[i]===i?i:(p[i]=f(p[i]));
    const segments=[...new Set(seed.edges.flatMap(edge=>edge.slice(1).map((b,i)=>[Math.min(edge[i],b),Math.max(edge[i],b)].join(','))))].map(s=>s.split(',').map(Number));
    for(const[a,b]of segments){p[f(a)]=f(b);d[a]++;d[b]++;}
    const b0=new Set(p.map((_,i)=>f(i))).size;
    return{paths:seed.edges.length,cycles:segments.length-n+b0,junctions:d.filter(x=>x>2).length,knots:0,links:0,closed:0};
  }
  const closed=seed.closed!==false;
  return{paths:1,cycles:closed?1:0,junctions:0,knots:seed.type==='torus-knot'?1:0,links:0,closed:closed?1:0};
}
function eigenvalues(matrix){
  const a=matrix.map(r=>[...r]);
  for(let k=0;k<24;k++){let p=0,q=1;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)if(Math.abs(a[i][j])>Math.abs(a[p][q])){p=i;q=j;}
    if(Math.abs(a[p][q])<1e-12)break;
    const phi=.5*Math.atan2(2*a[p][q],a[q][q]-a[p][p]),c=Math.cos(phi),s=Math.sin(phi);
    const app=c*c*a[p][p]-2*s*c*a[p][q]+s*s*a[q][q],aqq=s*s*a[p][p]+2*s*c*a[p][q]+c*c*a[q][q];
    for(let i=0;i<3;i++)if(i!==p&&i!==q){const ip=c*a[i][p]-s*a[i][q],iq=s*a[i][p]+c*a[i][q];a[i][p]=a[p][i]=ip;a[i][q]=a[q][i]=iq;}
    a[p][p]=app;a[q][q]=aqq;a[p][q]=a[q][p]=0;
  }return [a[0][0],a[1][1],a[2][2]].sort((a,b)=>b-a).map(x=>Math.max(0,x));
}
function geometryStats(curves){
  const count=curves.reduce((s,c)=>s+c.points.length,0),stride=Math.max(1,Math.ceil(count/4096)),points=[];let seen=0;
  for(const c of curves)for(const p of c.points)if(seen++%stride===0)points.push(p);
  if(!points.length)return{pointSamples:0,planarity:0,elongation:0,radialSpread:0,occupancy:0,occupancyGrowth:0,radius:0};
  const center=[0,1,2].map(i=>mean(points.map(p=>p[i]))),pc=points.map(p=>p.map((v,i)=>v-center[i]));
  const cov=Array.from({length:3},(_,i)=>Array.from({length:3},(_,j)=>mean(pc.map(p=>p[i]*p[j]))));
  const eigen=eigenvalues(cov),rad=pc.map(p=>Math.hypot(...p)),r=Math.max(...rad,1e-10);
  function boxes(n){const b=new Set();for(const p of pc)b.add(p.map(v=>Math.min(n-1,Math.max(0,Math.floor((v/r+1)*n/2)))).join(','));return b.size;}
  const b8=boxes(8),b16=boxes(16);
  return{pointSamples:points.length,planarity:1-eigen[2]/Math.max(eigen[0],1e-12),elongation:1-eigen[1]/Math.max(eigen[0],1e-12),radialSpread:sd(rad)/Math.max(mean(rad),1e-12),occupancy:b16/4096,occupancyGrowth:Math.log(Math.max(1,b16/b8))/Math.log(2),radius:r,covarianceEigenvalues:eigen,boxCounts:{8:b8,16:b16}};
}

/** Descriptor topology entries describe the grammar/seed, never inferred limit Betti numbers. */
export function describe(config,generated,analysis=analyzeConfig(config)){
  const quotient=minimizeTypes(config),effective=quotient.config,effectiveAnalysis=analyzeConfig(effective),graph=graphStats(effective),ss=effective.components.map(c=>seedStats(c.seed)),seed=ss.reduce((a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+b[k]])),{paths:0,cycles:0,junctions:0,knots:0,links:0,closed:0});
  const g=geometryStats(generated.curves),maps=effectiveAnalysis.maps||[],scales=maps.map(m=>m.norm),translations=effective.rules.map(r=>Math.hypot(...r.translation));
  const anis=maps.map(m=>1-(m.minSingularValue??m.norm)/Math.max(m.norm,1e-12));
  const roots=generated.curves.filter(c=>c.generation===0),rootLinking=[];
  // Two-root cases can be checked cheaply without making the descriptor depend
  // on an arbitrary subset of a large link. Larger roots remain unassessed here.
  if(roots.length===2&&roots.every(c=>c.closed))rootLinking.push({a:0,b:1,...linkingNumber(roots[0],roots[1],{maxSegmentPairs:10000})});
  const rootLinkedPairs=rootLinking.filter(r=>r.reliable&&r.value!==0).length;
  const vector=[squash(graph.types,4),squash(seed.cycles,6),squash(seed.junctions,4),seed.knots/Math.max(1,seed.paths),Math.max(seed.links,rootLinkedPairs)/Math.max(1,effective.components.length),squash(graph.cycleRank,8),squash(graph.scc,3),squash(graph.period,3),squash(graph.meanBranching,4),squash(graph.degreeVariation,2),mean(scales),sd(scales)*3,mean(anis),mean(maps.map(m=>m.determinant<0?1:0)),squash(sd(translations)+mean(translations),1),mean(translations.map(v=>v<1e-10?1:0)),g.planarity,g.elongation,clamp(g.radialSpread),Math.sqrt(g.occupancy),g.occupancyGrowth/3,squash((analysis.boundedness?.seedRadius??1)/Math.max(.05,mean(translations)),3),squash(config.symmetry?.order??1,6),seed.closed/Math.max(1,seed.paths)].map(clamp);
  const {config:ignored,...quotientInfo}=quotient;
  return {vector,metrics:{grammar:graph,declaredGrammar:graphStats(config),quotient:quotientInfo,seed,rootLinking,rootLinkedPairs,rootLinkingScope:'Numerical polygonal pair check only when exactly two closed root curves are present; other root unions are not assessed.',geometry:g,meanContraction:mean(scales),scaleVariation:sd(scales),anisotropy:mean(anis),reflectionFraction:mean(maps.map(m=>m.determinant<0?1:0)),originFixedFraction:mean(translations.map(v=>v<1e-10?1:0))}};
}
export function descriptorDistance(a,b){
  const av=Array.isArray(a)?a:a.descriptor??a.vector,bv=Array.isArray(b)?b:b.descriptor??b.vector;
  let s=0,w=0;for(let i=0;i<descriptorDefinitions.length;i++){const wt=descriptorDefinitions[i].weight;s+=wt*((av[i]??0)-(bv[i]??0))**2;w+=wt;}return Math.sqrt(s/w);
}
export function noveltyScores(records,archive=[],{k=8}={}){
  const reference=[...archive,...records];
  return records.map(r=>{const distances=reference.filter(other=>other.id!==r.id).map(other=>descriptorDistance(r,other)).sort((a,b)=>a-b);return distances.length?mean(distances.slice(0,k)):1;});
}
/** Exact type relabelling canonicalization for <=7 types; WL invariant above 7. */
export function graphSignature(config){
  const ids=config.components.map(c=>c.id),n=ids.length,adj=Array.from({length:n},()=>Array(n).fill(0));
  for(const r of config.rules)adj[ids.indexOf(r.from)][ids.indexOf(r.to)]++;
  const seedLabels=config.components.map(c=>c.seed.type),roots=new Set((config.initial??config.components.map(c=>({type:c.id}))).map(p=>p.type));
  const labels=ids.map((id,i)=>`${seedLabels[i]}:${roots.has(id)?1:0}:${adj[i].reduce((a,b)=>a+b,0)}:${adj.reduce((s,row)=>s+row[i],0)}`);
  if(n<=7){
    const groups=[...new Set(labels)].sort().map(label=>ids.map((_,i)=>i).filter(i=>labels[i]===label));
    const permutations=a=>a.length<=1?[a]:a.flatMap((x,i)=>permutations(a.filter((_,j)=>i!==j)).map(rest=>[x,...rest]));
    let orders=[[]];for(const g of groups)orders=orders.flatMap(order=>permutations(g).map(p=>[...order,...p]));
    let best=null;for(const order of orders){const key=order.map(i=>labels[i]).join('|')+';'+order.map(i=>order.map(j=>adj[i][j]).join(',')).join(';');if(best===null||key<best)best=key;}
    return {value:best,method:'exact coloured directed-multigraph canonicalization',exact:true};
  }
  let colors=labels;
  for(let step=0;step<n;step++){
    const signatures=colors.map((color,i)=>`${color}[${adj[i].flatMap((m,j)=>m?[`${colors[j]}*${m}`]:[]).sort().join(',')}][${adj.flatMap((row,j)=>row[i]?[`${colors[j]}*${row[i]}`]:[]).sort().join(',')}]`);
    const unique=[...new Set(signatures)].sort();colors=signatures.map(s=>String(unique.indexOf(s)));
  }
  return{value:labels.slice().sort().join('|')+';'+colors.slice().sort().join(',')+';'+adj.map((row,i)=>`${colors[i]}:${row.flatMap((m,j)=>m?[`${colors[j]}*${m}`]:[]).sort().join(',')}`).sort().join('|'),method:'Weisfeiler–Lehman graph invariant; collisions possible',exact:false};
}
export function evaluateConfig(config,{depth=2,samples=24,maxCurves=1400,maxPoints=60000}={}){
  const analysis=analyzeConfig(config);
  if(!analysis.valid)throw new Error(`Invalid configuration ${config.id}: ${analysis.errors?.join('; ')}`);
  const generated=generate(config,{depth,generations:'all',samples,maxCurves,maxPoints});
  const d=describe(config,generated,analysis);
  return {id:config.id,name:config.name,family:config.family,experiment:config.experiment,parameters:config.parameters,config,descriptor:d.vector,
    metrics:{...d.metrics,analysis,generation:generated.stats,graphSignature:graphSignature(minimizeTypes(config).config)},noveltyScore:0,
    rankings:{topologicalComplexity:d.metrics.seed.cycles+d.metrics.seed.junctions*2+d.metrics.seed.links*3+d.metrics.seed.knots*2,geometricComplexity:d.metrics.geometry.occupancyGrowth,symmetry:config.symmetry?.order??1,structuralNovelty:0,visualDistinctiveness:0},
    novelty:{classification:!config.grammarMutated&&(config.family==='disjoint-nesting'||config.family==='shared-vertex')?'Known-family control / parameter variation':'Unverified combination of established constructions',confidence:'low',historicalNoveltyProven:false,description:'Descriptor novelty measures distance within this search only. It is not evidence of a new mathematical object.'},
    notes:[...(config.notes??[]),...(d.metrics.quotient.mergedTypeCount?[`${d.metrics.quotient.originalTypeCount} declared grammar states reduce to ${d.metrics.quotient.quotientTypeCount} geometrically equivalent type equations by exact syntactic bisimulation. Novelty features use this quotient; differently placed roots remain separate geometric copies.`]:[])],evidence:{contraction:analysis.contractive?'numerically checked sufficient contraction bound':'not certified',finiteGeometry:'sampled polylines',limitTopology:analysis.connectivity?.status??'unresolved',historicalNovelty:'unverified'},preview:`previews/${config.id}.svg`,configuration:`configurations/${config.id}.json`};
}
function allTypesReachable(config){
  const reach=new Set((config.initial??config.components.map(c=>({type:c.id}))).map(p=>p.type));let change=true;
  while(change){change=false;for(const r of config.rules)if(reach.has(r.from)&&!reach.has(r.to)){reach.add(r.to);change=true;}}
  return config.components.every(c=>reach.has(c.id)&&config.rules.some(r=>r.from===c.id));
}
function randomSeed(rng){
  const kind=['circle','ellipse','polygon','spline','torus-knot','graph','hopf-link'][Math.floor(rng()*7)];
  if(kind==='hopf-link')return{type:kind,radius:.65};
  return makeExperiment('mutual-pair',{seedType:kind}).components[0].seed;
}
export function mutate(parent,rng,id){
  const p={...parent.parameters},u=()=>rng()*2-1;
  p.scale=Math.max(.15,Math.min(.7,p.scale+u()*.09));p.twist+=u()*.55;p.offset=Math.max(.15,Math.min(1.35,p.offset+u()*.2));
  if(rng()<.35)p.anisotropy=Math.max(0,Math.min(.65,p.anisotropy+u()*.2));
  if(rng()<.18)p.seedType=['circle','ellipse','polygon','spline','torus-knot','graph'][Math.floor(rng()*6)];
  if(['pentagonal','screw','shared-vertex','broken-symmetry'].includes(parent.family)&&rng()<.3)p.count=Math.max(2,Math.min(12,p.count+(rng()<.5?-1:1)));
  let config;
  if(parent.config.grammarMutated||!experiments.some(e=>e.id===parent.family)){
    config=JSON.parse(JSON.stringify(parent.config));config.id=id;config.parameters=p;
    // Keep inherited topology. A small per-edge similarity perturbation changes
    // geometry without silently rebuilding the original hand-written family.
    const target=Math.floor(rng()*config.rules.length),r=config.rules[target];
    if(r){const a=analyzeConfig(config).maps[target],ratio=Math.min(.82/Math.max(a.norm,1e-10),.87+rng()*.26);r.matrix=r.matrix.map(v=>v*ratio);r.translation=r.translation.map(v=>v*(.9+rng()*.2));}
  }else config=makeExperiment(parent.family,{...p,id});
  const operations=[];
  if(rng()<.35){
    const options=['rewire','add-edge','remove-edge','add-type','change-seed'],operation=options[Math.floor(rng()*options.length)],before=JSON.parse(JSON.stringify(config));
    const pick=a=>a[Math.floor(rng()*a.length)],ids=config.components.map(c=>c.id);
    if(operation==='rewire'&&ids.length>1){const r=pick(config.rules);r.to=pick(ids.filter(type=>type!==r.to));operations.push(operation);}
    if(operation==='add-edge'&&config.rules.length<96){const source=pick(config.rules);if(config.rules.filter(r=>r.from===source.from).length<8){const r=JSON.parse(JSON.stringify(source));r.id=`new-edge-${id}`;r.to=pick(ids);r.translation=r.translation.map(v=>v+u()*.18);if(rng()<.5)r.matrix=r.matrix.map((v,i)=>i%3===0?-v:v);config.rules.push(r);operations.push(operation);}}
    if(operation==='remove-edge'){const removable=config.rules.filter(r=>config.rules.filter(e=>e.from===r.from).length>1);if(removable.length){const r=pick(removable);config.rules=config.rules.filter(e=>e!==r);operations.push(operation);}}
    if(operation==='add-type'&&ids.length<8){let type=`T${ids.length+1}`;while(ids.includes(type))type+='x';const source=pick(config.rules),seed=randomSeed(rng);config.components.push({id:type,label:`Hybrid ${type}`,seed,color:'#c9aeef'});config.rules.push({...JSON.parse(JSON.stringify(source)),id:`new-type-in-${id}`,to:type});config.rules.push({...JSON.parse(JSON.stringify(source)),id:`new-type-out-${id}`,from:type,to:pick(ids)});operations.push(operation);}
    if(operation==='change-seed'){pick(config.components).seed=randomSeed(rng);operations.push(operation);}
    if(!allTypesReachable(config)){config=before;operations.length=0;}
  }
  if(operations.length||parent.config.grammarMutated){
    config.grammarMutated=true;
    config.mutationHistory=[...(parent.config.mutationHistory??[]),...(operations.length?[{id,parent:parent.id,operations}]:[])];
    config.symmetry={label:'No global symmetry certified after graph mutation',status:'unresolved',order:1};
    config.notes=[`A graph-mutated descendant of ${parent.family}; its current type equations are authoritative.`,
      'Added, removed or redirected maps and heterogeneous seeds can invalidate properties of the original family. Convergence and topology must be checked on this configuration.',
      'Affine maps retain their strict contraction; no global embedding or inter-copy separation is inferred.'];
    config.parameterNotes=['The parameters summarize the ancestral family and latest scalar perturbations; the explicit matrices and seeds define this hybrid.'];
    if(parent.config.exactScaffold)config.scaffoldConstraintsBroken=true;
  }
  config.actualSeedTypes=[...new Set(config.components.map(c=>c.seed.type))];
  config.name=`${config.grammarMutated?'Hybrid ':''}${experiments.find(e=>e.id===parent.family)?.name??parent.config.name.split(' · ')[0]} · ${id.split('-').slice(-2).join('.')}`;
  config.lastMutation={operations,parent:parent.id};
  return config;
}
function updateArchive(archive,candidates,{minDistance=.025,maxArchive=160}={}){
  const ordered=[...candidates].sort((a,b)=>b.noveltyScore-a.noveltyScore||a.id.localeCompare(b.id));
  const added=[];
  for(const r of ordered){if(r.metrics.generation.truncated||archive.some(a=>a.id===r.id))continue;
    const distance=archive.length?Math.min(...archive.map(a=>descriptorDistance(a,r))):Infinity;
    if(distance<minDistance)continue;
    if(archive.length<maxArchive){archive.push(r);added.push(r.id);continue;}
    // At capacity, replace a redundant member only if the newcomer improves
    // minimum descriptor spacing. The archive keeps adapting after it fills.
    let closest=Infinity,pair=[0,1];
    for(let i=0;i<archive.length;i++)for(let j=i+1;j<archive.length;j++){
      const d=descriptorDistance(archive[i],archive[j]);if(d<closest){closest=d;pair=[i,j];}
    }
    if(distance>closest+1e-10){const [a,b]=pair,index=archive[a].noveltyScore<archive[b].noveltyScore?a:b;archive[index]=r;added.push(r.id);}
  }return added;
}
export function selectShortlist(records,count=20){
  const eligible=records.filter(r=>r.metrics.analysis.contractive&&!r.metrics.generation.truncated),selected=[];
  // Every requested experiment is represented; then max-min descriptor spacing.
  for(const family of experiments){
    const pool=eligible.filter(r=>r.family===family.id&&!r.config.grammarMutated)
      .filter(r=>!r.config.components.some(c=>c.seed.type==='graph'))
      .filter(r=>!['mutual-pair','linked-exchange'].includes(family.id)||r.config.components.every(c=>c.seed.type==='circle'))
      .filter(r=>family.id!=='tetrahedral'||r.config.components.length===4)
      .filter(r=>family.id!=='pentagonal'||r.parameters.count===5);
    if(!pool.length)continue;
    const chosen=pool.sort((a,b)=>{
      // Prefer interpretable circular controls and exact linking seeds for first representatives.
      const score=r=>r.noveltyScore+(r.parameters.seedType==='circle'?.025:0)+(r.id.startsWith('RSL')?.012:0);
      return score(b)-score(a)||a.id.localeCompare(b.id);
    })[0];selected.push(chosen);
  }
  // Endpoint-matched replacement graphs are mathematically distinct from the
  // retained-seed families and deserve explicit representatives.
  for(const subfamily of ['theta','bouquet']){
    const pool=eligible.filter(r=>r.config.exactScaffold&&!r.config.scaffoldConstraintsBroken&&r.parameters.subfamily?.includes(subfamily));
    if(pool.length&&selected.length<count){pool.sort((a,b)=>b.noveltyScore-a.noveltyScore);selected.push(pool[0]);}
  }
  // Reserve three places for actual graph-edited hybrids, beyond parameter tuning.
  for(let i=0;i<3&&selected.length<count;i++){
    const pool=eligible.filter(r=>r.config.grammarMutated&&(!r.config.exactScaffold||r.config.scaffoldConstraintsBroken)&&!selected.some(s=>s.id===r.id));
    if(!pool.length)break;
    pool.sort((a,b)=>Math.min(...selected.map(s=>descriptorDistance(b,s)))-Math.min(...selected.map(s=>descriptorDistance(a,s))));selected.push(pool[0]);
  }
  while(selected.length<Math.min(count,eligible.length)){
    let best=null,bestScore=-Infinity;
    for(const r of eligible){if(selected.some(s=>s.id===r.id))continue;
      if(selected.filter(s=>s.family===r.family).length>=3)continue;
      const distance=Math.min(...selected.map(s=>descriptorDistance(r,s)));
      const score=distance+.12*r.noveltyScore;
      if(score>bestScore){best=r;bestScore=score;}
    }if(!best)break;selected.push(best);
  }
  return selected;
}

/** Pure CPU routine, suitable for a Web Worker or Node. No network or file I/O. */
export function runSearch({seed=20261206,rounds=6,population=32,grid=parameterGrid(),priorArchive=[],onProgress=()=>{},evaluation={}}={}){
  const rng=seededRandom(seed),records=[],history=[];
  const prior=[...new Map(priorArchive.filter(r=>r?.config&&Array.isArray(r.descriptor)&&r.descriptor.length===descriptorDefinitions.length).map(r=>[r.id,r])).values()].slice(0,160);
  const archive=JSON.parse(JSON.stringify(prior)),archiveCapacity=Math.max(160,prior.length+100);
  const archiveContextHash=prior.length?archiveFingerprint(prior):null;
  for(let i=0;i<grid.length;i++){
    const record=evaluateConfig(grid[i],evaluation);record.provenance={stage:'systematic',gridIndex:i};records.push(record);
    if(i%20===0)onProgress({stage:'systematic',done:i+1,total:grid.length});
  }
  noveltyScores(records,archive,{k:8}).forEach((n,i)=>records[i].noveltyScore=n);
  const initialAdded=updateArchive(archive,records,{maxArchive:Math.max(100,prior.length+40)});history.push({round:0,evaluations:records.length,archiveSize:archive.length,added:initialAdded});
  for(let round=1;round<=rounds;round++){
    noveltyScores(archive,[],{k:8}).forEach((n,i)=>archive[i].noveltyScore=n);
    const cohort=[];
    for(let i=0;i<population;i++){
      // Tournament is based only on archive novelty, never on curve count or complexity.
      const pool=archive.length?archive:records,a=pool[Math.floor(rng()*pool.length)],b=pool[Math.floor(rng()*pool.length)],parent=a.noveltyScore>b.noveltyScore?a:b;
      const id=`NOV-${seed}${archiveContextHash?`-${archiveContextHash}`:''}-${String(round).padStart(2,'0')}-${String(i+1).padStart(3,'0')}`;
      const candidate=evaluateConfig(mutate(parent,rng,id),evaluation);candidate.provenance={stage:'novelty',round,parent:parent.id};cohort.push(candidate);
    }
    noveltyScores(cohort,archive,{k:8}).forEach((n,i)=>cohort[i].noveltyScore=n);
    const added=updateArchive(archive,cohort,{maxArchive:archiveCapacity});records.push(...cohort);
    history.push({round,evaluations:cohort.length,archiveSize:archive.length,added,meanNovelty:mean(cohort.map(r=>r.noveltyScore)),maxNovelty:Math.max(...cohort.map(r=>r.noveltyScore))});
    onProgress({stage:'novelty',round,total:rounds,archiveSize:archive.length});
  }
  // Re-evaluate all novelty scores against the final archive so displayed ranks are comparable.
  for(const r of records){const peers=archive.filter(a=>a.id!==r.id),ds=peers.map(a=>descriptorDistance(r,a)).sort((a,b)=>a-b);r.searchNoveltyScore=r.noveltyScore;r.noveltyScore=ds.length?mean(ds.slice(0,8)):1;r.rankings.structuralNovelty=r.noveltyScore;
    const geometryDistances=peers.map(a=>Math.sqrt(mean(r.descriptor.slice(16,21).map((v,i)=>(v-a.descriptor[i+16])**2)))).sort((a,b)=>a-b);r.rankings.visualDistinctiveness=geometryDistances.length?mean(geometryDistances.slice(0,8)):0;
  }
  const shortlist=selectShortlist(records,20);
  return {schemaVersion:1,metadata:{seed,rounds,population,systematicCount:grid.length,evolutionaryCount:rounds*population,totalEvaluated:records.length,archiveSize:archive.length,priorArchiveCount:prior.length,archiveContextHash,grammarMutatedCount:records.filter(r=>r.config.grammarMutated&&(!r.config.exactScaffold||r.config.scaffoldConstraintsBroken)).length,distinctGraphSignatures:new Set(records.map(r=>r.metrics.graphSignature.value)).size,evaluation:{depth:2,samples:24,maxCurves:1400,maxPoints:60000,...evaluation},novelty:{method:'weighted k-nearest-neighbour descriptor distance',k:8,minArchiveDistance:.025,maxArchive:archiveCapacity,selection:'novelty tournament + archive spacing; at capacity replace a member of the closest pair only when new spacing is larger',grammarMutationProbability:.35,historicalNovelty:false},history},descriptorDefinitions,families:[...experiments,...(records.some(r=>r.family==='edge-scaffold')?[{id:'edge-scaffold',name:'Endpoint-matched spatial graphs',experiment:13}]:[])],candidates:records,shortlist:shortlist.map(r=>r.id),archive:archive.map(r=>r.id),...(prior.length?{archiveRecords:archive}:{})};
}
