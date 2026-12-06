/**
 * Reusable cinematic recursion helpers; this file does not change the engine or catalogue.
 *
 * const cycles = enumerateReturnCycles(config, {type: 'scaffold', maxLength: 3});
 * const cycle = cycles[0]; // shortest first; inspect fixedPoint/angle before artistic selection
 * const geometry = generateAdaptive(config, {cycle, cycleDepths: 5, localDepth: 2});
 * const pose = transformCamera(baseCamera, {cycle, progress: 1.25, initial: config.initial[0]});
 *
 * Maps use row-major matrices, parent-after-child composition, and plain array vectors.
 * Fractional powers use the principal proper rotation (angle in [0, pi]). They do not
 * invent an interpolation for reflection, shear, or unequal singular values.
 *
 * A phase of 1 maps the complete camera frame through one return similarity. Thus the
 * endpoint camera has exactly the same relative view of that child as the starting
 * camera has of its parent. This is the geometric self-similar seam condition; it is
 * NOT a promise of identical rendered pixels when sibling context, finite truncation,
 * lighting, tube radii, or condensation seeds are visible across the seam.
 *
 * Adaptive replacement emits a prefix-free forest cut, not overlapping depth layers.
 * Atomic expansion never discards siblings: a budget failure leaves the parent coarse.
 * Condensation instead emits every expanded/leaf node's seed once. Depth and budget
 * statistics describe the finite approximation; neither mode asserts limit topology.
 */
import {Matrix4, Quaternion} from 'three';
import {IDENTITY, add, sub, mul, norm, dot, cross, normalize, matVec, matMul, transpose, determinant, rotation, scaleMatrix, compose, applyAffine} from '../engine/math.js';
import {createSeed} from '../engine/seeds.js';
import {validateConfig} from '../engine/generate.js';

const identity=()=>({matrix:[...IDENTITY],translation:[0,0,0]});
const isVector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const ruleName=(rule,index)=>rule.id??`r${index}`;
const affine=value=>value?.transform??value;
function checkedConfig(config){const errors=validateConfig(config);if(errors.length)throw new Error(errors.join('; '));return config;}
function placements(config){return config.initial??config.components.map(component=>({type:component.id}));}
function integer(value,fallback,name,min,max){const v=value??fallback;if(!Number.isInteger(v)||v<min||v>max)throw new Error(`${name} must be an integer from ${min} to ${max}`);return v;}

function solve3(matrix,vector){
  const rows=[0,1,2].map(i=>[...matrix.slice(i*3,i*3+3),vector[i]]);
  for(let k=0;k<3;k++){
    let pivot=k;for(let i=k+1;i<3;i++)if(Math.abs(rows[i][k])>Math.abs(rows[pivot][k]))pivot=i;
    if(Math.abs(rows[pivot][k])<1e-15)throw new Error('Similarity fixed point is numerically ill-conditioned');
    [rows[k],rows[pivot]]=[rows[pivot],rows[k]];const divisor=rows[k][k];for(let j=k;j<4;j++)rows[k][j]/=divisor;
    for(let i=0;i<3;i++)if(i!==k){const factor=rows[i][k];for(let j=k;j<4;j++)rows[i][j]-=factor*rows[k][j];}
  }
  return rows.map(row=>row[3]);
}

/** Validate a positive proper contracting similarity, returning a serializable descriptor. */
export function analyzeSimilarity(input,{tolerance=1e-9}={}){
  const transform=affine(input),errors=[];
  const matrix=transform?.matrix??IDENTITY,translation=transform?.translation??[0,0,0];
  if(!Array.isArray(matrix)||matrix.length!==9||!matrix.every(Number.isFinite)||!isVector(translation))return {valid:false,errors:['Expected a finite row-major affine matrix and a three-vector translation']};
  const scale=Math.hypot(...matrix)/Math.sqrt(3),det=determinant(matrix);
  if(!(scale>0&&scale<1))errors.push('The cycle must have a positive scale strictly smaller than one');
  if(!(det>0))errors.push('The cycle must preserve orientation; reflections and singular maps have no supported fractional rotation');
  const R=scale>0?matrix.map(v=>v/scale):[...IDENTITY],gram=matMul(transpose(R),R);
  const orthogonalityError=Math.max(...gram.map((v,i)=>Math.abs(v-IDENTITY[i])));
  if(orthogonalityError>tolerance||Math.abs(determinant(R)-1)>tolerance*4)errors.push('The cycle is not a uniform proper similarity (shear or anisotropy detected)');
  if(errors.length)return {valid:false,errors,scale,determinant:det,orthogonalityError};
  try{
    const rotation4=new Matrix4().set(R[0],R[1],R[2],0,R[3],R[4],R[5],0,R[6],R[7],R[8],0,0,0,0,1);
    const q=new Quaternion().setFromRotationMatrix(rotation4).normalize();if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);
    const sine=Math.hypot(q.x,q.y,q.z),angle=2*Math.atan2(sine,Math.max(0,q.w)),axis=sine>1e-14?[q.x/sine,q.y/sine,q.z/sine]:[0,0,1];
    const fixedPoint=solve3(matrix.map((v,i)=>IDENTITY[i]-v),translation);
    if(!fixedPoint.every(Number.isFinite))throw new Error('Similarity fixed point is not finite');
    return {valid:true,errors:[],transform:{matrix:[...matrix],translation:[...translation]},scale,determinant:det,rotation:R,quaternion:[q.x,q.y,q.z,q.w],axis,angle:angle<1e-14?0:angle,fixedPoint,orthogonalityError,tolerance,evidence:'floating validation of a proper uniform contraction'};
  }catch(error){return {valid:false,errors:[error.message],scale,determinant:det,orthogonalityError};}
}

/** T_s(x)=p+r^s R^s(x-p), with the fixed principal rotation branch. */
export function fractionalSimilarity(input,progress){
  if(!Number.isFinite(progress))throw new Error('Similarity progress must be finite');
  const info=analyzeSimilarity(input);if(!info.valid)throw new Error(info.errors.join('; '));
  const scale=Math.pow(info.scale,progress);if(!(scale>0&&Number.isFinite(scale)))throw new Error('Fractional similarity scale underflowed or overflowed');
  const matrix=matMul(rotation(info.axis,info.angle*progress),scaleMatrix(scale)),translation=sub(info.fixedPoint,matVec(matrix,info.fixedPoint));
  return {matrix,translation,scale,fixedPoint:[...info.fixedPoint],progress};
}

/** Resolve a typed cycle against the current rules; stale cycle metadata is not trusted. */
export function resolveReturnCycle(config,cycle){
  checkedConfig(config);if(!cycle)throw new Error('A selected return cycle is required');
  let indices=cycle.ruleIndices;
  if(!indices&&cycle.ruleIds)indices=cycle.ruleIds.map(id=>config.rules.findIndex((r,i)=>ruleName(r,i)===id));
  if(!Array.isArray(indices)||!indices.length||!indices.every(i=>Number.isInteger(i)&&i>=0&&i<config.rules.length))throw new Error('The cycle must reference existing rule indices or IDs');
  const type=cycle.type??cycle.fromType??config.rules[indices[0]].from;let current=type,transform=identity();
  for(const index of indices){const rule=config.rules[index];if(rule.from!==current)throw new Error(`Cycle type mismatch: expected a rule from ${current}`);transform=compose(transform,rule);current=rule.to;}
  if(current!==type)throw new Error(`Rule address is not a return cycle: ${type} ends at ${current}`);
  const info=analyzeSimilarity(transform);if(!info.valid)throw new Error(info.errors.join('; '));
  return {id:`${type}:${indices.map(i=>ruleName(config.rules[i],i)).join('/')}`,type,fromType:type,returnType:type,length:indices.length,ruleIndices:[...indices],ruleIds:indices.map(i=>ruleName(config.rules[i],i)),initialIndices:placements(config).flatMap((p,i)=>p.type===type?[i]:[]),...info};
}

/**
 * Breadth-first, shortest-first return cycles. With no type, search every initial type.
 * firstReturnOnly excludes paths which revisit the chosen type before their last edge.
 * Each member edge must itself be a proper uniform contraction, as must the composite.
 * The returned array has a non-enumerable .stats object reporting search budget limits.
 */
export function enumerateReturnCycles(config,{type,maxLength=3,maxCycles=256,maxWalks=50000,firstReturnOnly=false,primitiveOnly=true}={}){
  checkedConfig(config);maxLength=integer(maxLength,3,'maxLength',1,12);maxCycles=integer(maxCycles,256,'maxCycles',1,10000);maxWalks=integer(maxWalks,50000,'maxWalks',1,1000000);
  const types=type?[type]:[...new Set(placements(config).map(p=>p.type))];if(!types.every(t=>config.components.some(c=>c.id===t)))throw new Error('Unknown cycle source type');
  const validRules=config.rules.map(rule=>analyzeSimilarity(rule).valid),outgoing=new Map(config.components.map(c=>[c.id,[]]));config.rules.forEach((r,i)=>{if(validRules[i])outgoing.get(r.from).push(i);});
  const cycles=[];let frontier=types.map(t=>({type:t,current:t,indices:[]})),walks=0,truncated=false;
  function isPower(indices){for(let length=1;length<=indices.length/2;length++)if(indices.length%length===0&&indices.every((v,i)=>v===indices[i%length]))return true;return false;}
  outer:for(let length=1;length<=maxLength;length++){
    const next=[];
    for(const path of frontier)for(const index of outgoing.get(path.current)??[]){
      if(++walks>maxWalks){truncated=true;break outer;}
      const indices=[...path.indices,index],current=config.rules[index].to,returned=current===path.type;
      if(returned&&(!primitiveOnly||!isPower(indices))){cycles.push(resolveReturnCycle(config,{type:path.type,ruleIndices:indices}));if(cycles.length>=maxCycles){truncated=true;break outer;}}
      if(length<maxLength&&!(returned&&firstReturnOnly))next.push({type:path.type,current,indices});
    }
    frontier=next;if(!frontier.length)break;
  }
  Object.defineProperty(cycles,'stats',{value:{walks:Math.min(walks,maxWalks),truncated,maxLength,maxCycles,maxWalks,excludedRules:validRules.filter(v=>!v).length,sourceTypes:types},enumerable:false});
  return cycles;
}

/** Apply the return similarity in local coordinates, then the selected root placement. */
export function transformCamera(camera,{cycle,progress=0,initial=identity()}={}){
  if(!camera||![camera.position,camera.target,camera.up??[0,1,0]].every(isVector))throw new Error('Camera requires finite position, target and up vectors');
  const local=fractionalSimilarity(cycle,progress),world=compose(initial,local),position=applyAffine(world,camera.position),target=applyAffine(world,camera.target),forward=normalize(sub(target,position));
  const transported=matVec(world.matrix,camera.up??[0,1,0]),projected=sub(transported,mul(forward,dot(transported,forward)));
  if(norm(projected)<1e-14*norm(transported))throw new Error('Camera up direction is parallel to its viewing direction after transformation');
  const up=normalize(projected),right=normalize(cross(forward,up));
  return {position,target,up,right,forward,distance:norm(sub(target,position)),scale:local.scale,progress};
}

/**
 * Refine a periodic typed address without exponentially expanding the whole scene.
 * localDepth=2 gives two complete local levels around EVERY attained spine prefix.
 * Other roots use contextDepth (default localDepth), preserving their placement/type.
 * A failed budget expansion is atomic: its coarse leaf is retained, never half replaced.
 */
export function generateAdaptive(config,options={}){
  checkedConfig(config);const cycle=resolveReturnCycle(config,options.cycle),roots=placements(config);
  const initialIndex=options.initialIndex??cycle.initialIndices[0];
  if(!Number.isInteger(initialIndex)||initialIndex<0||initialIndex>=roots.length||roots[initialIndex].type!==cycle.type)throw new Error('Selected initial placement must have the return cycle source type');
  const cycleDepths=integer(options.cycleDepths,5,'cycleDepths',0,32),localDepth=integer(options.localDepth,2,'localDepth',0,5),contextDepth=integer(options.contextDepth,localDepth,'contextDepth',0,5),samples=integer(options.samples,48,'samples',8,2048);
  const limits={leaves:integer(options.maxLeaves,15000,'maxLeaves',1,200000),curves:integer(options.maxCurves,20000,'maxCurves',1,200000),segments:integer(options.maxSegments,180000,'maxSegments',1,2000000),nodes:integer(options.maxNodes,40000,'maxNodes',1,500000)};
  const mode=options.mode??config.constructionMode??config.mode??'replacement';if(!['replacement','condensation'].includes(mode))throw new Error('Adaptive mode must be replacement or condensation');
  const seeds=new Map(config.components.map(c=>[c.id,createSeed(c.seed,samples)]));
  const costs=new Map([...seeds].map(([type,paths])=>[type,{curves:paths.length,segments:paths.reduce((s,p)=>s+Math.max(0,p.points.length-1),0),points:paths.reduce((s,p)=>s+p.points.length,0)}]));
  const outgoing=new Map(config.components.map(c=>[c.id,[]]));config.rules.forEach((r,i)=>outgoing.get(r.from).push(i));
  const nodes=[],leaves=new Map();
  function node(type,transform,root,indices,parent=null){const n={type,transform,root,ruleIndices:indices,address:`${root}${indices.map(i=>`/${encodeURIComponent(ruleName(config.rules[i],i))}`).join('')}`,generation:indices.length,parent,expanded:false,children:[]};nodes.push(n);leaves.set(n.address,n);return n;}
  const rootNodes=roots.map((p,i)=>node(p.type,{matrix:[...(p.matrix??IDENTITY)],translation:[...(p.translation??[0,0,0])]},i,[]));
  let totals={curves:0,segments:0,points:0};for(const root of rootNodes)for(const key of ['curves','segments','points'])totals[key]+=costs.get(root.type)[key];
  if(rootNodes.length>limits.leaves||rootNodes.length>limits.nodes||totals.curves>limits.curves||totals.segments>limits.segments)throw new Error('Geometry budgets cannot hold every initial seed; increase them rather than omit initial context');
  let expandedCount=0,rejectedExpansions=0,deadEndExpansions=0;const budgetReasons=new Set();
  function expand(parent){
    if(parent.expanded)return parent.children;
    const indices=outgoing.get(parent.type),parentCost=costs.get(parent.type),next={...totals};
    if(mode==='replacement')for(const key of ['curves','segments','points'])next[key]-=parentCost[key];
    for(const index of indices)for(const key of ['curves','segments','points'])next[key]+=costs.get(config.rules[index].to)[key];
    const reasons=[];if(leaves.size-1+indices.length>limits.leaves)reasons.push('leaf budget');if(nodes.length+indices.length>limits.nodes)reasons.push('node budget');if(next.curves>limits.curves)reasons.push('curve budget');if(next.segments>limits.segments)reasons.push('segment budget');
    if(reasons.length){rejectedExpansions++;reasons.forEach(r=>budgetReasons.add(r));return null;}
    parent.expanded=true;leaves.delete(parent.address);expandedCount++;if(!indices.length)deadEndExpansions++;
    parent.children=indices.map(index=>node(config.rules[index].to,compose(parent.transform,config.rules[index]),parent.root,[...parent.ruleIndices,index],parent));totals=next;return parent.children;
  }
  const periodic=Array.from({length:cycle.length*cycleDepths},(_,i)=>cycle.ruleIndices[i%cycle.length]),spineNodes=[rootNodes[initialIndex]],contextTasks=[];
  let current=rootNodes[initialIndex],attainedSpineDepth=0;
  for(const index of periodic){
    const children=expand(current);if(!children)break;
    const selected=children.find(n=>n.ruleIndices.at(-1)===index);if(!selected)throw new Error('Typed periodic address is not a child of its current node');
    for(const sibling of children)if(sibling!==selected)contextTasks.push({node:sibling,remaining:Math.max(0,localDepth-1)});
    current=selected;spineNodes.push(current);attainedSpineDepth++;
  }
  // Deep local context first; when budgets bind, preserve coarse background instead of holes.
  contextTasks.reverse();contextTasks.unshift({node:current,remaining:localDepth});
  for(const root of rootNodes)if(root.root!==initialIndex)contextTasks.push({node:root,remaining:contextDepth});
  for(const task of contextTasks){
    const queue=[task];for(let i=0;i<queue.length;i++){const {node:parent,remaining}=queue[i];if(remaining<=0)continue;const children=expand(parent);if(children)for(const child of children)queue.push({node:child,remaining:remaining-1});}
  }
  const emitted=mode==='condensation'?nodes:[...leaves.values()],curves=[];
  for(const n of emitted)for(const [pathIndex,path] of seeds.get(n.type).entries()){
    const points=path.points.map(p=>applyAffine(n.transform,p));if(!points.every(p=>p.every(Number.isFinite)))throw new Error('Adaptive transformed geometry overflowed');
    curves.push({...path,points,generation:n.generation,component:n.type,address:n.address,pathIndex,root:n.root,worldScale:Math.hypot(...n.transform.matrix)/Math.sqrt(3),adaptiveLeaf:!n.expanded});
  }
  const record=n=>({type:n.type,root:n.root,address:n.address,ruleIndices:[...n.ruleIndices],generation:n.generation,transform:n.transform});
  return {curves,leaves:[...leaves.values()].map(record),spine:{cycle,initialIndex,requestedRuleIndices:periodic,attainedRuleIndices:periodic.slice(0,attainedSpineDepth),nodes:spineNodes.map(record)},stats:{generator:'adaptive-periodic-v1',mode,samples,initialIndex,rootCount:rootNodes.length,cycleLength:cycle.length,requestedCycleDepths:cycleDepths,requestedSpineDepth:periodic.length,attainedSpineDepth,attainedCycleDepths:attainedSpineDepth/cycle.length,localDepth,contextDepth,leafCount:leaves.size,nodeCount:nodes.length,expandedCount,deadEndExpansions,curveCount:curves.length,pointCount:totals.points,segmentCount:totals.segments,maxGeneration:nodes.reduce((maximum,n)=>Math.max(maximum,n.generation),0),budgetLimited:rejectedExpansions>0,truncated:attainedSpineDepth!==periodic.length||rejectedExpansions>0,rejectedExpansions,budgetReasons:[...budgetReasons],completePlannedRefinement:attainedSpineDepth===periodic.length&&rejectedExpansions===0,limits,coverage:mode==='replacement'?'prefix-free forest cut; every expanded parent replaced by all its children':'each expanded and leaf seed retained once; no address duplicates'}};
}
