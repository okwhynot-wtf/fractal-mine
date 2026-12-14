/** Versioned live-mining evaluator. Historic engine/discovery sources are untouched.
 * Replacement samples depend on maps, not the arbitrary display scaffold.
 * Retained-seed measurements use unique segments and bounded polygonal cycle checks.
 * Intrinsic features contain no declared symmetry score or axis-aligned voxel counts.
 */
import {analyzeConfig,IDENTITY,compose,applyAffine,norm,sub,singularValues,determinant} from '../engine/index.js';
import {loomDescriptor,loomDistance} from './hopf-search.js';
import {loomKey} from '../families/hopf-loom.js';
import {canonicalModel,typeCenters} from './descriptor-model.js';
import {inspectSeedTopology} from './descriptor-topology.js';
export const MINING_DESCRIPTOR_VERSION='spatial-mining-v2';
export const descriptorDefinitions=[
  ['retained-seed-mode','set equation',1],['effective-type-count','equation presentation',.5],
  ['retained-seed-cycles','retained seed graph',1.4],['retained-seed-junctions','retained seed graph',1.2],
  ['observed-linked-cycle-pairs','selected seed polygons',1.5],['retained-seed-components','retained seed graph',.9],
  ['mean-branching','equation presentation',.6],['branching-variation','equation presentation',.6],
  ['strong-components','equation presentation',.5],['recurrence-period','equation presentation',.5],
  ['mean-contraction','affine rules',1],['scale-variation','affine rules',1],['anisotropy','affine rules',1.2],['reflection-fraction','affine rules',1],
  ['planarity','finite intrinsic geometry',.8],['elongation','finite intrinsic geometry',.8],['radial-variation','finite intrinsic geometry',.8],['radial-fourth-moment','finite intrinsic geometry',.8],['radial-sixth-moment','finite intrinsic geometry',.5],
  ['observed-root-linked-cycle-pairs','initial retained polygons',1.5]
].map(([name,group,weight])=>({name,group,weight}));
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)));};
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const squash=(x,s=1)=>Math.max(0,x)/(Math.max(0,x)+s);
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const integer=(value,fallback,min,max,label)=>{const n=value??fallback;if(!Number.isInteger(n)||n<min||n>max)throw new Error(`${label} must be an integer from ${min} to ${max}`);return n;};

function modelConfig(canonical){const m=canonical.model;return {constructionMode:canonical.mode,components:m.components.map((t,i)=>({id:String(i),seed:{type:'sampled',points:[[0,0,0],[0,0,0]],closed:false},segments:t.segments})),rules:m.rules.map(([from,to,matrix,translation],i)=>({id:`m${i}`,from:String(from),to:String(to),matrix,translation})),initial:m.roots.map(([type,matrix,translation])=>({type:String(type),matrix,translation}))};}
function grammarStats(c){
  const n=c.components.length,adj=Array.from({length:n},()=>[]);for(const r of c.rules)adj[Number(r.from)].push(Number(r.to));
  const reach=adj.map((a,i)=>Array.from({length:n},(_,j)=>i===j||a.includes(j)));for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)reach[i][j]||=reach[i][k]&&reach[k][j];
  const seen=new Set(),components=[];for(let i=0;i<n;i++)if(!seen.has(i)){const group=[];for(let j=0;j<n;j++)if(reach[i][j]&&reach[j][i]){seen.add(j);group.push(j);}components.push(group);}
  let period=0;for(const group of components){const inside=new Set(group),distance=Array(n).fill(null),queue=[group[0]];distance[group[0]]=0;for(let i=0;i<queue.length;i++)for(const v of adj[queue[i]])if(inside.has(v)&&distance[v]===null){distance[v]=distance[queue[i]]+1;queue.push(v);}let g=0;for(const u of group)for(const v of adj[u])if(inside.has(v))g=gcd(g,Math.abs(distance[u]+1-distance[v]));period=Math.max(period,g);}
  const degrees=adj.map(a=>a.length);return {types:n,maps:c.rules.length,scc:components.length,period,meanBranching:mean(degrees),degreeVariation:sd(degrees),outDegrees:degrees,scope:'Finite equation-presentation statistics; period and type count are not intrinsic attractor invariants.'};
}
function finiteMeasure(c,centers,{depth,maxCurves,maxPoints}){
  const mode=c.constructionMode,types=c.components.map(t=>t.id),out=new Map(types.map(t=>[t,c.rules.filter(r=>r.from===t)]));
  let counts=new Map(types.map(t=>[t,0n]));for(const root of c.initial)counts.set(root.type,counts.get(root.type)+1n);
  let nodes=0n,curveCount=0n,pointCount=0n;
  for(let level=0;level<=depth;level++){
    for(const type of c.components){const count=counts.get(type.id);nodes+=count;if(mode==='condensation'||level===depth){curveCount+=count;pointCount+=count*BigInt(mode==='condensation'?type.segments.length*3:1);}}
    const next=new Map(types.map(t=>[t,0n]));for(const rule of c.rules)next.set(rule.to,next.get(rule.to)+counts.get(rule.from));counts=next;
  }
  const truncated=curveCount>BigInt(maxCurves)||pointCount>BigInt(maxPoints)||nodes>100000n;
  const stats={depth,mode,generations:mode==='condensation'?'all':'last',truncated,complete:!truncated,curveCount:truncated?0:Number(curveCount),pointCount:truncated?0:Number(pointCount),nodeCount:truncated?0:Number(nodes),requestedCurveCount:String(curveCount),requestedPointCount:String(pointCount),requestedNodeCount:String(nodes),limitReason:curveCount>BigInt(maxCurves)?'canonical node budget':pointCount>BigInt(maxPoints)?'quadrature point budget':nodes>100000n?'traversal budget':null,
    budgetScope:'maxCurves counts whole addressed seed copies; maxPoints counts intrinsic quadrature points. A capped evaluation emits no traversal prefix.',sampling:mode==='condensation'?'Three-point Gauss arclength quadrature on every unique segment of every retained copy':'All words at the requested level applied to map-derived type barycentres; display seeds ignored'};
  if(truncated)return {samples:[],stats};
  const samples=[],byType=new Map(c.components.map(t=>[t.id,t]));let frontier=c.initial;
  const gauss=[[(1-Math.sqrt(3/5))/2,5/18],[.5,4/9],[(1+Math.sqrt(3/5))/2,5/18]];
  for(let level=0;level<=depth;level++){
    const next=[];for(const node of frontier){if(mode==='condensation'||level===depth){if(mode==='replacement')samples.push({point:applyAffine(node,centers.get(node.type)),weight:1});else for(const[a,b]of byType.get(node.type).segments){const u=applyAffine(node,a),v=applyAffine(node,b),length=norm(sub(u,v));for(const[t,w]of gauss)samples.push({point:u.map((x,k)=>x+(v[k]-x)*t),weight:length*w});}}
      if(level<depth)for(const rule of out.get(node.type))next.push({...compose(node,rule),type:rule.to});}
    frontier=next;
  }
  return {samples,stats};
}
function eigenvalues(matrix){let a=[...matrix];for(let step=0;step<32;step++){let p=0,q=1;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)if(Math.abs(a[3*i+j])>Math.abs(a[3*p+q])){p=i;q=j;}if(Math.abs(a[3*p+q])<1e-14)break;const angle=.5*Math.atan2(2*a[3*p+q],a[3*q+q]-a[3*p+p]),c=Math.cos(angle),s=Math.sin(angle),j=[...IDENTITY];j[3*p+p]=c;j[3*q+q]=c;j[3*p+q]=s;j[3*q+p]=-s;const multiply=(a,b)=>Array.from({length:9},(_,k)=>{const i=Math.floor(k/3),j=k%3;return a[3*i]*b[j]+a[3*i+1]*b[j+3]+a[3*i+2]*b[j+6];});a=multiply([j[0],j[3],j[6],j[1],j[4],j[7],j[2],j[5],j[8]],multiply(a,j));}return [a[0],a[4],a[8]].map(x=>Math.max(0,x)).sort((a,b)=>b-a);}
function geometryStats(samples){
  const total=samples.reduce((s,p)=>s+p.weight,0);if(!samples.length||!total)return {valid:false,pointSamples:0,planarity:0,elongation:0,radialSpread:0,radialFourth:0,radialSixth:0,occupancy:null,occupancyGrowth:null};
  const center=[0,1,2].map(k=>samples.reduce((s,p)=>s+p.point[k]*p.weight,0)/total),cov=Array(9).fill(0);let first=0,second=0,fourth=0,sixth=0;
  for(const sample of samples){const p=sub(sample.point,center),w=sample.weight/total,r2=p.reduce((s,v)=>s+v*v,0);first+=Math.sqrt(r2)*w;second+=r2*w;fourth+=r2*r2*w;sixth+=r2*r2*r2*w;for(let i=0;i<3;i++)for(let j=0;j<3;j++)cov[3*i+j]+=w*p[i]*p[j];}
  const eigen=eigenvalues(cov),zero=second<1e-20;
  return {valid:true,pointSamples:samples.length,center,covarianceEigenvalues:eigen,planarity:zero?0:1-eigen[2]/Math.max(eigen[0],1e-30),elongation:zero?0:1-eigen[1]/Math.max(eigen[0],1e-30),radialSpread:zero?0:Math.sqrt(Math.max(0,second-first*first))/Math.max(first,1e-30),radialFourth:zero?0:fourth/(second*second),radialSixth:zero?0:sixth/(second*second*second),radius:Math.sqrt(second),occupancy:null,occupancyGrowth:null,scope:'Complete weighted finite sample moments, invariant to rigid motion and traversal order; no Hausdorff dimension or topology estimate.'};
}
const vectorsOf=value=>Array.isArray(value)?value:value.descriptor??value.vector;
const validityOf=value=>Array.isArray(value)?null:value.descriptorValidity??value.metrics?.featureValidity;
export function descriptorDistance(a,b){const loom=loomDistance(a,b);if(loom!==null)return loom;const av=vectorsOf(a),bv=vectorsOf(b),am=validityOf(a),bm=validityOf(b);if(!Array.isArray(av)||!Array.isArray(bv)||av.length!==descriptorDefinitions.length||bv.length!==descriptorDefinitions.length)throw new Error('Descriptor version or feature count mismatch');let total=0,weight=0;for(let i=0;i<descriptorDefinitions.length;i++){if(am?.[i]===false||bm?.[i]===false)continue;const w=descriptorDefinitions[i].weight;total+=w*(av[i]-bv[i])**2;weight+=w;}return weight?Math.sqrt(total/weight):0;}
// Do not let an unrelated family with a similar bounding box crowd out
// neighbours for which comparable wiring measurements are available.
export function comparablePeers(record,all){
  const peers=all.filter(other=>other.id!==record.id);
  const version=record.metrics?.loom?.version;
  if(!version)return peers;
  const looms=peers.filter(other=>other.metrics?.loom?.version===version);
  return looms.length?looms:peers;
}
export function noveltyScores(records,archive=[],{k=8}={}){
  const all=[...archive,...records];
  return records.map(record=>{
    const distances=comparablePeers(record,all).map(other=>descriptorDistance(record,other)).sort((a,b)=>a-b);
    return distances.length?mean(distances.slice(0,k)):1;
  });
}
export function miningGeometryKey(config){return loomKey(config)??canonicalModel(config).key;}

export function evaluateMiningConfig(config,options={}){
  const depth=integer(options.depth,2,0,4,'Depth'),samples=integer(options.samples,24,8,128,'Seed samples'),maxCurves=integer(options.maxCurves,2400,1,100000,'Copy budget'),maxPoints=integer(options.maxPoints,80000,1,1000000,'Point budget');
  const analysis=analyzeConfig(config);if(!analysis.valid)throw new Error(`Invalid configuration: ${analysis.errors.join('; ')}`);
  const loom=loomDescriptor(config);
  const canonical=canonicalModel(config,{samples}),c=modelConfig(canonical),centers=typeCenters(c.components,c.rules,canonical.mode),grammar=grammarStats(c),retained=canonical.mode==='condensation';
  const byType=retained?c.components.map(t=>({type:t.id,...inspectSeedTopology(t.segments,options.topology??{})})):[];
  const seed={paths:byType.reduce((s,t)=>s+t.paths,0),cycles:byType.reduce((s,t)=>s+t.cycles,0),junctions:byType.reduce((s,t)=>s+t.junctions,0),components:byType.reduce((s,t)=>s+t.components,0),links:byType.reduce((s,t)=>s+t.links,0),knots:null,closed:byType.reduce((s,t)=>s+t.closed,0),byType,scope:retained?'Retained polygonal seed graphs only. No limit Betti numbers; no generic knot classifier.':'Display seed is irrelevant to a replacement attractor and is excluded from every descriptor feature and equality key.'};
  let rootEvidence=null;
  if(retained){const rootSegments=c.initial.flatMap(root=>c.components[Number(root.type)].segments.map(s=>s.map(p=>applyAffine(root,p))));rootEvidence=rootSegments.length<=2048?inspectSeedTopology(rootSegments,options.topology??{}):{linking:{complete:false,value:null,observedLinkedPairs:0,pairs:[],status:'unknown: initial segment budget exceeded',segmentLimit:2048,caveat:'Initial-root linking was not assessed; no zero-linking claim.'}};}
  const linkComplete=retained&&byType.every(t=>t.linking.complete),rootLinks=rootEvidence?.linking.observedLinkedPairs??0,rootComplete=rootEvidence?.linking.complete===true,finite=finiteMeasure(c,centers.centers,{depth,maxCurves,maxPoints}),geometry=geometryStats(finite.samples),singular=c.rules.map(r=>singularValues(r.matrix)),scales=singular.map(s=>s[0]),anisotropy=mean(singular.map(s=>1-s[2]/Math.max(s[0],1e-30))),reflection=mean(c.rules.map(r=>determinant(r.matrix)<0?1:0));
  const descriptor=[retained?1:0,squash(grammar.types,4),squash(seed.cycles,6),squash(seed.junctions,4),squash(seed.links,4),squash(seed.components,3),squash(grammar.meanBranching,8),squash(grammar.degreeVariation,4),squash(grammar.scc,3),squash(grammar.period,3),mean(scales),sd(scales)*3,anisotropy,reflection,geometry.planarity,geometry.elongation,squash(geometry.radialSpread,1),squash(Math.max(0,geometry.radialFourth-1),3),squash(Math.max(0,geometry.radialSixth-1),10),squash(rootLinks,4)].map(clamp);
  const descriptorValidity=descriptor.map(()=>true);for(const i of [2,3,5])descriptorValidity[i]=retained;descriptorValidity[4]=linkComplete;for(let i=14;i<19;i++)descriptorValidity[i]=geometry.valid&&centers.valid&&!finite.stats.truncated;descriptorValidity[19]=rootComplete;
  const {classes,originalTypeCount,quotientTypeCount,mergedTypeCount}=canonical.model;
  return {id:config.id,name:config.name,family:config.family,experiment:config.experiment,parameters:config.parameters,config,descriptor,descriptorValidity,miningDescriptorVersion:MINING_DESCRIPTOR_VERSION,
    metrics:{...(loom?{loom}:{}),analysis,generation:finite.stats,grammar,declaredGrammar:grammar,seed,geometry,quotient:{classes,originalTypeCount,quotientTypeCount,mergedTypeCount,method:'Canonical geometric segment equations; replacement display seeds ignored; numerical bisimulation at 1e-9',scope:canonical.normalization.scope},normalization:canonical.normalization,featureValidity:descriptorValidity,meanContraction:mean(scales),scaleVariation:sd(scales),anisotropy,reflectionFraction:reflection,rootLinking:rootEvidence?.linking.pairs??[],rootLinkedPairs:rootLinks,rootLinkingEvidence:rootEvidence,rootLinkingScope:retained?'Selected disjoint cycles in the union of actual initial seed placements. Includes cross-component/root pairs; no higher-order or cross-scale linking classification.':'Replacement display scaffolds are excluded from linking scores.',linking:{complete:linkComplete,observedLinkedPairs:seed.links,status:retained?(linkComplete?'complete for selected seed-cycle checks':'unknown or incomplete'):'not a replacement-attractor seed invariant'},graphSignature:{value:JSON.stringify(grammar.outDegrees.slice().sort((a,b)=>a-b)),exact:false,method:'Degree summary; equality key uses full normalized equations'}},
    rankings:{topologicalComplexity:loom?loom.stages[0].cycles:retained?seed.cycles+2*seed.junctions+3*seed.links:0,geometricComplexity:geometry.radialSpread??0,symmetry:null,structuralNovelty:0,visualDistinctiveness:0},noveltyScore:0,
    novelty:{classification:'Unverified exploration within explicit finite equations',confidence:'low',historicalNoveltyProven:false,description:'Distances compare versioned rule, retained-seed and finite-measure features. They do not establish historical novelty or limit topology.'},notes:[...(Array.isArray(config.notes)?config.notes:[]),'Unknown features are masked out of descriptor distances; a zero placeholder is not zero-linking evidence.'],evidence:{contraction:analysis.contractive?'numerically checked sufficient contraction bound':'not certified',finiteGeometry:finite.stats.sampling,limitTopology:'unresolved by this evaluator',historicalNovelty:'unverified'}};
}
