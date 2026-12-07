/** Numerical equation normalization, independent of display paths and metadata.
 * Equality here is sufficient congruence of normalized finite equations at 1e-9,
 * not a complete test for equality of attractors or ambient isotopy.
 */
import {createSeed,validateConfig,IDENTITY,matVec,matMul,transpose,add,sub,mul,dot,cross,norm,normalize,applyAffine} from '../engine/index.js';
export const COEFFICIENT_TOLERANCE=1e-9;
export const quantize=x=>{const v=Math.round(x/COEFFICIENT_TOLERANCE)*COEFFICIENT_TOLERANCE;return Math.abs(v)<COEFFICIENT_TOLERANCE/2?0:Number(v.toFixed(9));};
export const stable=v=>JSON.stringify(v);
const pointKey=p=>stable(p.map(quantize));
const compare=(a,b)=>stable(a).localeCompare(stable(b));
const matrixColumns=(u,v,w)=>[u[0],v[0],w[0],u[1],v[1],w[1],u[2],v[2],w[2]];
const average=points=>points.length?[0,1,2].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length):[0,0,0];
// A sampled polygon alone cannot identify an analytic curve: high Fourier modes
// can vanish at every sample. Keep a conservative recipe guard for smooth seeds.
// This may miss equivalences between different parameterizations, but never
// merges them merely because the selected samples happen to coincide.
function smoothRecipeGuard(seed){
  const type=seed.type??'circle';
  if(['graph','polygon','sampled','polyline'].includes(type))return null;
  if(type==='group'){const guards=seed.seeds.map(smoothRecipeGuard).filter(Boolean).sort(compare);return guards.length?{type,guards,matrix:seed.matrix??null,translation:seed.translation??null}:null;}
  if(typeof seed.curve==='function')throw new Error('Mining equality requires serializable parametric coefficients or sampled points; function closures cannot be compared safely');
  const keys={circle:['radius','center','normal'],ellipse:['radii','center','normal'],spline:['points','closed'],'torus-knot':['p','q','majorRadius','R','minorRadius','r','center','normal'],torusKnot:['p','q','majorRadius','R','minorRadius','r','center','normal'],'hopf-link':['radius','center','normal'],hopfLink:['radius','center','normal'],parametric:['x','y','z','offset','closed']}[type]??[];
  const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])])):value;
  return sorted(Object.fromEntries([['type',type],...[...keys,'matrix','translation'].filter(k=>seed[k]!==undefined).map(k=>[k,seed[k]])]));
}

/** Endpoints/segments are canonical geometric data, independent of path grouping. */
export function seedSegments(seed,samples=24,maxSegments=2048){
  const paths=createSeed(seed,samples),segments=new Map();
  for(const path of paths)for(let i=1;i<path.points.length;i++){
    let a=[...path.points[i-1]],b=[...path.points[i]];if(norm(sub(a,b))<=COEFFICIENT_TOLERANCE)continue;
    if(pointKey(a)>pointKey(b))[a,b]=[b,a];segments.set(stable([a.map(quantize),b.map(quantize)]),[a,b]);
    if(segments.size>maxSegments)throw new Error(`Seed segment budget exceeded (${maxSegments})`);
  }
  return [...segments.values()].sort(compare);
}
function seedCenter(segments){let length=0,total=[0,0,0];for(const[a,b]of segments){const l=norm(sub(a,b));length+=l;total=add(total,mul(add(a,b),l/2));}return length?mul(total,1/length):[0,0,0];}
function solve(matrix,rhs){
  const n=rhs.length,a=matrix.map((row,i)=>[...row,rhs[i]]);
  for(let k=0;k<n;k++){
    let pivot=k;for(let i=k+1;i<n;i++)if(Math.abs(a[i][k])>Math.abs(a[pivot][k]))pivot=i;
    if(Math.abs(a[pivot][k])<1e-13)return null;[a[k],a[pivot]]=[a[pivot],a[k]];
    const divisor=a[k][k];for(let j=k;j<=n;j++)a[k][j]/=divisor;
    for(let i=0;i<n;i++)if(i!==k){const factor=a[i][k];for(let j=k;j<=n;j++)a[i][j]-=factor*a[k][j];}
  }
  return a.map(row=>row[n]);
}
export function typeCenters(types,rules,mode){
  const n=types.length,index=new Map(types.map((t,i)=>[t.id,i])),a=Array.from({length:3*n},(_,i)=>Array.from({length:3*n},(_,j)=>i===j?1:0)),b=Array(3*n).fill(0);let complete=true;
  for(const [i,type]of types.entries()){
    const outgoing=rules.filter(r=>r.from===type.id),denominator=outgoing.length+(mode==='condensation'?1:0);
    if(!denominator){complete=false;continue;}
    const seed=mode==='condensation'?seedCenter(type.segments):[0,0,0];for(let k=0;k<3;k++)b[3*i+k]=seed[k]/denominator;
    for(const r of outgoing){const j=index.get(r.to);for(let k=0;k<3;k++){b[3*i+k]+=r.translation[k]/denominator;for(let l=0;l<3;l++)a[3*i+k][3*j+l]-=r.matrix[3*k+l]/denominator;}}
  }
  const solution=solve(a,b);return {valid:complete&&!!solution,centers:new Map(types.map((t,i)=>[t.id,solution?solution.slice(3*i,3*i+3):[0,0,0]]))};
}

function candidateFrames(vectors,maxFrames){
  const radius=Math.max(0,...vectors.map(norm));if(radius<1e-12)return {frames:[[...IDENTITY]],fallback:true,reason:'No nonzero geometric frame vectors'};
  const outer=vectors.filter(v=>Math.abs(norm(v)-radius)<1e-7*Math.max(1,radius)),frames=[],seen=new Set();
  for(const p of outer){const u=normalize(p),projected=vectors.map(v=>sub(v,mul(u,dot(u,v)))),width=Math.max(0,...projected.map(norm));
    if(width<1e-10*Math.max(1,radius))continue;
    for(const q of projected.filter(v=>Math.abs(norm(v)-width)<1e-7*Math.max(1,width))){const v=normalize(q),w=normalize(cross(u,v));
      // Include both handednesses: congruence here allows reflected rigid frames.
      for(const sign of [1,-1]){const frame=matrixColumns(u,v,mul(w,sign)),key=stable(frame.map(quantize));if(!seen.has(key)){seen.add(key);frames.push(frame);if(frames.length>maxFrames)return {frames:[[...IDENTITY]],fallback:true,reason:'Canonical frame enumeration budget exceeded'};}}
    }
  }
  return frames.length?{frames,fallback:false}:{frames:[[...IDENTITY]],fallback:true,reason:'Collinear frame: coordinate-preserving key fallback'};
}
function rootFrame(matrix){
  const first=matVec(matrix,[1,0,0]),second=matVec(matrix,[0,1,0]);if(norm(first)<1e-12)return null;
  const u=normalize(first),perpendicular=sub(second,mul(u,dot(u,second)));if(norm(perpendicular)<1e-12)return null;
  const v=normalize(perpendicular);return matrixColumns(u,v,cross(u,v));
}

function quotient(types,rules,roots){
  const ids=types.map(t=>t.id),seedKeys=types.map(t=>stable([t.segments,t.recipeGuard])),number=keys=>{const unique=[...new Set(keys)].sort();return keys.map(k=>unique.indexOf(k));};
  let colours=number(seedKeys);
  for(let step=0;step<=ids.length;step++){
    const keys=ids.map((id,i)=>seedKeys[i]+'|'+[...new Set(rules.filter(r=>r.from===id).map(r=>stable([r.matrix,r.translation,colours[ids.indexOf(r.to)]])))].sort().join('|'));
    const next=number(keys),same=ids.every((_,i)=>ids.every((__,j)=>(colours[i]===colours[j])===(next[i]===next[j])));colours=next;if(same)break;
  }
  const classes=[...new Set(colours)].sort((a,b)=>a-b).map(c=>ids.filter((_,i)=>colours[i]===c)),mapping=new Map(classes.flatMap((group,i)=>group.map(id=>[id,i])));
  const components=classes.map(group=>{const type=types.find(t=>t.id===group[0]);return {segments:type.segments,recipeGuard:type.recipeGuard};}),normalizedRules=[];
  for(const [i,group]of classes.entries()){const unique=new Map();for(const r of rules.filter(r=>r.from===group[0])){const value=[i,mapping.get(r.to),r.matrix,r.translation];unique.set(stable(value),value);}normalizedRules.push(...unique.values());}
  const normalizedRoots=[...new Map(roots.map(r=>{const value=[mapping.get(r.type),r.matrix,r.translation];return [stable(value),value];})).values()].sort(compare);
  normalizedRules.sort(compare);
  return {components,rules:normalizedRules,roots:normalizedRoots,classes,originalTypeCount:types.length,quotientTypeCount:classes.length,mergedTypeCount:types.length-classes.length};
}

export function canonicalModel(config,{samples=24,maxSeedSegments=2048,maxFrames=48}={}){
  const errors=validateConfig(config);if(errors.length)throw new Error(errors.join('; '));
  if(config.components.length>32||config.rules.length>512||(config.initial?.length??0)>128)throw new Error('Descriptor grammar budget exceeded');
  const mode=config.constructionMode??config.mode??'replacement',roots=(config.initial??config.components.map(c=>({type:c.id}))).map(r=>({type:r.type,matrix:r.matrix??[...IDENTITY],translation:r.translation??[0,0,0]}));
  const reachable=new Set(roots.map(r=>r.type));for(let i=0;i<config.components.length;i++)for(const r of config.rules)if(reachable.has(r.from))reachable.add(r.to);
  const types=config.components.filter(c=>reachable.has(c.id)).map(c=>({id:c.id,segments:mode==='condensation'?seedSegments(c.seed,samples,maxSeedSegments):[],recipeGuard:mode==='condensation'?smoothRecipeGuard(c.seed):null}));
  const rules=[...new Map(config.rules.filter(r=>reachable.has(r.from)).map(r=>{const value={from:r.from,to:r.to,matrix:r.matrix??[...IDENTITY],translation:r.translation??[0,0,0]};return [stable(value),value];})).values()];
  const centerResult=typeCenters(types,rules,mode),centers=centerResult.centers,origin=average([...centers.values()]),vectors=[];
  for(const c of types){vectors.push(sub(centers.get(c.id),origin));for(const s of c.segments)for(const p of s)vectors.push(sub(p,origin));}
  for(const r of rules)vectors.push(sub(applyAffine(r,centers.get(r.to)),origin));
  const frames=candidateFrames(vectors,maxFrames),worldOrigin=average(roots.map(r=>applyAffine(r,centers.get(r.type))));let best=null,bestModel=null;
  for(const frame of frames.frames){const inverse=transpose(frame),normalTypes=types.map(t=>({id:t.id,recipeGuard:t.recipeGuard,segments:t.segments.map(s=>s.map(p=>matVec(inverse,sub(p,origin)).map(quantize)).sort(compare)).sort(compare)}));
    const normalRules=rules.map(r=>({from:r.from,to:r.to,matrix:matMul(matMul(inverse,r.matrix),frame).map(quantize),translation:matVec(inverse,sub(applyAffine(r,origin),origin)).map(quantize)}));
    const worldFrames=roots.map(r=>rootFrame(matMul(r.matrix,frame))).filter(Boolean);if(!worldFrames.length)worldFrames.push([...IDENTITY]);
    for(const worldFrame of worldFrames){const worldInverse=transpose(worldFrame),normalRoots=roots.map(r=>({type:r.type,matrix:matMul(matMul(worldInverse,r.matrix),frame).map(quantize),translation:matVec(worldInverse,sub(applyAffine(r,origin),worldOrigin)).map(quantize)}));
      const model=quotient(normalTypes,normalRules,normalRoots),key=stable([mode,model.components,model.rules,model.roots]);if(best===null||key<best){best=key;bestModel=model;}
    }
  }
  return {mode,key:`equations-v2:${best}`,model:bestModel,centersValid:centerResult.valid,normalization:{tolerance:COEFFICIENT_TOLERANCE,frameFallback:frames.fallback,reason:frames.reason??null,smoothRecipeGuard:types.some(t=>t.recipeGuard!==null),scope:'Sufficient numerical equation congruence under rigid frames and type bisimulation; not complete geometric equivalence. Singular/collinear/frame-budget cases conservatively retain coordinate dependence. Smooth seeds additionally retain their analytic recipe, so sampling aliases cannot establish equality; different parameterizations may remain distinct.'}};
}
