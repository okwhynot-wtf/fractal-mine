import {IDENTITY,add,mul,norm,dot,sub,matMul,transpose,determinant,singularValues,applyAffine,spectralRadius,spectralRadiusBounds,frame} from './math.js';
import {createSeed} from './seeds.js';
import {validateConfig} from './generate.js';
import {validateScaffold} from './scaffold.js';

/** Conservative Euclidean operator-norm bound from Gershgorin on A^T A. */
export function normUpperBound(m){const g=matMul(transpose(m),m);const bound=Math.sqrt(Math.max(0,...[0,1,2].map(i=>g[3*i+i]+[0,1,2].filter(j=>j!==i).reduce((s,j)=>s+Math.abs(g[3*i+j]),0))));return bound*(1+64*Number.EPSILON);}

function seedBound(seed){
  const type=seed.type??'circle',center=norm(seed.center??[0,0,0]);let radius;
  if(type==='circle')radius=center+(seed.radius??1);
  else if(type==='ellipse')radius=center+Math.max(...(seed.radii??[1,0.65]));
  else if(type==='polygon'&&!seed.vertices)radius=center+(seed.radius??1);
  else if(type==='torus-knot'||type==='torusKnot')radius=center+(seed.majorRadius??seed.R??1)+(seed.minorRadius??seed.r??0.35);
  else if(type==='hopf-link'||type==='hopfLink')radius=center+2*(seed.radius??1);
  else if(type==='spline')radius=4*Math.max(...seed.points.map(norm));
  else if(type==='group')radius=Math.max(...seed.seeds.map(seedBound));
  else if(type==='parametric'&&typeof seed.curve==='function')return null;
  else if(type==='parametric')radius=Math.hypot(...['x','y','z'].map((k,i)=>Math.abs(seed.offset?.[i]??0)+(seed[k]??[]).reduce((s,c)=>s+Math.abs(c.cos??0)+Math.abs(c.sin??0),0)));
  else radius=Math.max(...(seed.vertices??seed.points??[]).map(norm));
  if(!Number.isFinite(radius))return null;
  return normUpperBound(seed.matrix??IDENTITY)*radius+norm(seed.translation??[0,0,0]);
}
const seedIsRectifiable=seed=>seed.type==='group'?seed.seeds.every(seedIsRectifiable):!(seed.type==='parametric'&&typeof seed.curve==='function');

function fixedAnchorCertificate(config,reachable){
  const a=config.anchor??[0,0,0],tol=1e-10;let exact=true;
  function equal(v,w){const d=norm(sub(v,w));if(d!==0)exact=false;return d<tol;}
  function seedContainsConnected(seed){
    if(seed.matrix||seed.translation)return false;
    if((seed.type??'circle')==='circle'){
      const d=sub(a,seed.center??[0,0,0]),n=seed.normal??[0,0,1],r=seed.radius??1;
      const plane=dot(d,n),radial=dot(d,d)-r*r;if(plane!==0||radial!==0)exact=false;return Math.abs(plane)<tol&&Math.abs(radial)<tol;
    }
    if(['polygon','sampled','polyline','spline'].includes(seed.type)){
      const points=seed.vertices??seed.points;if(!points)return false;const p=points.find(p=>norm(sub(p,a))<tol);return p?equal(p,a):false;
    }
    if(seed.type==='graph'){
      const vertices=seed.vertices,edges=seed.edges,visited=new Set([edges[0][0]]);let change=true;while(change){change=false;for(const edge of edges)if(edge.some(v=>visited.has(v)))for(const v of edge)if(!visited.has(v)){visited.add(v);change=true;}}
      const vertex=[...visited].map(i=>vertices[i]).find(p=>norm(sub(p,a))<tol);return edges.every(e=>e.every(v=>visited.has(v)))&&!!vertex&&equal(vertex,a);
    }
    return false;
  }
  if(!config.components.filter(c=>reachable.has(c.id)).every(c=>seedContainsConnected(c.seed)))return null;
  if(!config.rules.filter(r=>reachable.has(r.from)).every(r=>equal(applyAffine(r,a),a)))return null;
  const initial=config.initial??config.components.map(c=>({type:c.id}));const p=applyAffine(initial[0],a);
  if(!initial.every(i=>equal(applyAffine(i,a),p)))return null;
  function exactOriginSeed(seed){
    if(seed.matrix||seed.translation)return false;
    if((seed.type??'circle')==='circle'){const c=seed.center??[0,0,0],r=seed.radius??1,n=seed.normal??[0,0,1],axis=c.findIndex(v=>v!==0);return axis>=0&&Math.abs(c[axis])===r&&c.every((v,k)=>k===axis||v===0)&&n[axis]===0;}
    const points=seed.vertices??seed.points;return !!points&&points.some(p=>p.every(v=>v===0));
  }
  const origin=a.every(v=>v===0),translationsZero=config.rules.filter(r=>reachable.has(r.from)).every(r=>(r.translation??[0,0,0]).every(v=>v===0));
  const rootTranslation=initial[0].translation??[0,0,0],rootTranslationsEqual=initial.every(i=>(i.translation??[0,0,0]).every((v,k)=>v===rootTranslation[k]));
  const exactAlgebraicOriginIdentities=origin&&translationsZero&&rootTranslationsEqual&&config.components.filter(c=>reachable.has(c.id)).every(c=>exactOriginSeed(c.seed));
  return {anchor:a,worldAnchor:p,exactFloatingIdentities:exact,exactAlgebraicOriginIdentities};
}

/** Analysis of the infinite set equation, separated from finite rendering statistics. */
export function analyzeConfig(config){
  const errors=validateConfig(config),warnings=[];if(errors.length)return {valid:false,errors,warnings};
  const mode=config.constructionMode??config.mode??'replacement';
  const ids=config.components.map(c=>c.id),reachable=new Set((config.initial??config.components.map(c=>({type:c.id}))).map(i=>i.type));
  let changed=true;while(changed){changed=false;for(const r of config.rules)if(reachable.has(r.from)&&!reachable.has(r.to)){reachable.add(r.to);changed=true;}}
  const maps=config.rules.map((r,i)=>{const m=r.matrix??IDENTITY,sv=singularValues(m),similarity=Math.abs(sv[0]-sv[2])<1e-9*Math.max(1,sv[0]);return {id:r.id??`r${i}`,from:r.from,to:r.to,norm:sv[0],normUpperBound:normUpperBound(m),minSingularValue:sv[2],determinant:determinant(m),similarity,scale:similarity?sv[0]:null,contractive:normUpperBound(m)<1};});
  const active=maps.filter(r=>reachable.has(r.from)),q=Math.max(0,...active.map(m=>m.norm)),qUpper=Math.max(0,...active.map(m=>m.normUpperBound)),contractive=active.every(m=>m.contractive),allSimilarities=active.every(m=>m.similarity&&m.scale>0),allInvertible=active.every(m=>m.minSingularValue>1e-12)&&(config.initial??[]).every(i=>singularValues(i.matrix??IDENTITY)[2]>1e-12);
  const deadEnds=[...reachable].filter(id=>!config.rules.some(r=>r.from===id));
  if(deadEnds.length&&mode==='replacement')warnings.push(`Types with no outgoing maps have empty replacement descendants: ${deadEnds.join(', ')}.`);
  if(!contractive)warnings.push('The Euclidean contraction certificate failed. This does not prove divergence: another norm or grouped iterates might contract.');
  if(!allInvertible)warnings.push('At least one map is singular or near singular; embeddings and linking need not survive it.');
  if(q<1&&!contractive)warnings.push('Computed singular values are below one, but the conservative norm bound is inconclusive.');
  let seedRadius=0,finiteClosedPaths=0,seedPathCount=0,seedBoundKnown=true,nondegenerateSeeds=false;
  const rectifiableSeeds=config.components.filter(c=>reachable.has(c.id)).every(c=>seedIsRectifiable(c.seed));
  try{for(const c of config.components.filter(c=>reachable.has(c.id))){const bound=seedBound(c.seed);if(bound===null)seedBoundKnown=false;else seedRadius=Math.max(seedRadius,bound);const paths=createSeed(c.seed,32);finiteClosedPaths+=paths.filter(p=>p.closed).length;seedPathCount+=paths.length;nondegenerateSeeds ||= paths.some(p=>p.points.some(v=>norm(sub(v,p.points[0]))>1e-12));}}catch(error){errors.push(error.message);}
  const T=Math.max(0,...config.rules.filter(r=>reachable.has(r.from)).map(r=>norm(r.translation??[0,0,0])));
  const localRadius=contractive&&seedBoundKnown?Math.max(seedRadius,T/(1-qUpper)):null;
  const radius=localRadius===null?null:Math.max(...(config.initial??config.components.map(c=>({type:c.id}))).map(i=>normUpperBound(i.matrix??IDENTITY)*localRadius+norm(i.translation??[0,0,0])));
  let exponent=null,boundExponent=null,dimensionUpper=null;
  if(contractive&&active.length){
    const activeIds=ids.filter(id=>reachable.has(id)),index=new Map(activeIds.map((id,i)=>[id,i]));
    const pressure=(s,upper=false)=>{const matrix=activeIds.map(()=>activeIds.map(()=>0));for(const r of active){const ratio=upper?r.normUpperBound:(allSimilarities?r.scale:r.normUpperBound);if(ratio>0)matrix[index.get(r.from)][index.get(r.to)]+=Math.pow(ratio,s);}return upper?spectralRadiusBounds(matrix).upper:spectralRadius(matrix);};
    const root=upper=>{if(pressure(0,upper)<=1)return 0;let lo=0,hi=1;while(pressure(hi,upper)>1&&hi<2**48)hi*=2;if(pressure(hi,upper)>1)return null;for(let i=0;i<60;i++){const mid=(lo+hi)/2;if(pressure(mid,upper)>1)lo=mid;else hi=mid;}return upper?hi:(lo+hi)/2;};
    exponent=root(false);boundExponent=root(true);
    dimensionUpper=boundExponent===null?3:Math.min(3,Math.max(mode==='condensation'?1:0,boundExponent));
  }else if(contractive){exponent=0;boundExponent=0;dimensionUpper=mode==='condensation'?1:0;}
  if(!seedBoundKnown)warnings.push('A callback-defined parametric curve has no certified analytic bound; only its sampled polyline is inspected.');
  if(exponent>3&&allSimilarities)warnings.push('The similarity exponent exceeds ambient dimension 3, so the open set condition cannot hold for the active full system.');
  const anchor=mode==='condensation'&&contractive?fixedAnchorCertificate(config,reachable):null;
  const dimension={similarityExponent:allSimilarities?exponent:null,lipschitzExponent:boundExponent,upperBound:rectifiableSeeds?dimensionUpper:null,exact:null,estimate:null,status:contractive&&rectifiableSeeds?'numerically checked conditional bound':'unresolved',similarityTest:'numerical tolerance, not symbolic identity',assumptions:allSimilarities?'Equality with the homogeneous exponent requires exact similarities and the graph-directed open set condition; neither is symbolically verified. For condensation, seeds must be rectifiable and at least one nondegenerate seed must survive the initial placements (sampled inputs denote polylines).':'Only an upper bound from Lipschitz ratios; no similarity-dimension equality for anisotropic maps.',description:mode==='condensation'?'The retained set contains all finite seed images plus the homogeneous attractor. With nondegenerate rectifiable seeds and invertible initial placements its dimension is max(1, dim homogeneous attractor).':'Closed seeds in finite replacements do not imply any loop in the homogeneous attractor.'};
  if(anchor?.exactAlgebraicOriginIdentities&&nondegenerateSeeds&&allInvertible&&rectifiableSeeds){dimension.exact=1;dimension.upperBound=1;dimension.status='common-fixed-anchor dimension certificate';dimension.description='All recursive maps fix the origin exactly because their translations are zero. The homogeneous coding limit is the origin. The retained set is a countable union of rectifiable seed images and that point; a nondegenerate seed gives Hausdorff dimension exactly 1.';dimension.assumptions='Exact zero-translation/origin seed identities; contraction and nonsingularity checked numerically. Nonzero-anchor numerical coincidences do not receive this certificate.';}
  const closure={finiteClosedPaths,seedPathCount,retainedInLimit:mode==='condensation'&&contractive,status:mode==='condensation'&&contractive?'retained by defining set equation':'finite approximants only',description:mode==='condensation'?'Every retained seed image belongs to the compact invariant set. Nonsingular maps preserve embedded loops and link type within a copy.':'An affine image of a closed path is closed at every finite stage. Such paths can shrink to points or disappear from the replacement limit.'};
  let connectivity=anchor?{status:anchor.exactAlgebraicOriginIdentities?'common-anchor sufficient condition':'common-anchor numerical witness',...anchor,description:'Each connected rectifiable seed contains a common fixed anchor, and all roots share its image. Under exact identities the retained attractor is path-connected. Exact zero-translation/origin algebra is distinguished from a floating numerical witness; the contraction test uses floating arithmetic.'}:{status:'unresolved',description:'Neither seed closure nor apparent visual contacts certify connectivity or path connectivity of the infinite attractor.'};
  const scaffold=validateScaffold(config);if(scaffold?.valid&&contractive)connectivity={...scaffold,pathConnected:true};else if(scaffold&&!scaffold.valid)warnings.push(...scaffold.errors);
  return {valid:errors.length===0,errors,warnings,mode,componentCount:ids.length,mapCount:maps.length,reachableComponents:[...reachable],contractive,maxContraction:q,maxContractionUpper:qUpper,allSimilarities,allInvertible,maps,boundedness:{certified:contractive&&seedBoundKnown,certification:'numerically checked sufficient bound, not interval arithmetic',radius,localRadius,seedRadius:seedBoundKnown?seedRadius:null,translationBound:T,description:'Invariant ball bound R = max(seed radius, max translation / (1 − maximum norm bound)), then transformed by the initial placements. Contraction bounds use floating arithmetic with a conservative roundoff margin.'},dimension,closure,connectivity,symmetry:{declared:config.symmetry??'unspecified',verified:false},evidence:{contraction:'numerically checked sufficient Euclidean operator-norm test',topology:'no generic infinite-attractor topology inference',dimension:'numerically checked upper bound / equality conditional on separation'}};
}
