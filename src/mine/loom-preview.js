/** Hierarchical finite geometry for replacement of a single port interval.
 * Each batch stores one full generator and all its affine placements. Reuse
 * those same coordinates for static inspection, catalogue art and journeys.
 * Only convert to Float32 *after* shifting to the journey's fixed point. */
import {IDENTITY,compose,applyAffine} from '../engine/math.js';
import {loomOf} from '../families/hopf-loom.js';

const point=[0,0,0],tip=[1,0,0];
const interval=[[point,tip]];

// Imported labels alone don't qualify an arbitrary graph for this fast path.
export function loomModel(config){
  if(!loomOf(config))return null;
  const root=config.initial[0];
  const types=config.components.map(c=>c.id);
  const stages=types.map(type=>{
    const indices=config.rules.flatMap((rule,i)=>rule.from===type?[i]:[]);
    const rules=indices.map(i=>config.rules[i]),to=rules[0].to;
    const edges=rules.map(r=>[applyAffine(r,point),applyAffine(r,tip)]);
    return {type,to,indices,rules,edges};
  });
  return {stages,types,root};
}

function batch(edges,placements,generation,component,origin,band=0){
  const transforms=new Float32Array(16*placements.length);
  for(let i=0;i<placements.length;i++){
    const m=placements[i].matrix??IDENTITY,t=placements[i].translation??point;
    // Three.js instance matrices are stored column-major.
    transforms.set([m[0],m[3],m[6],0,m[1],m[4],m[7],0,m[2],m[5],m[8],0,t[0]-origin[0],t[1]-origin[1],t[2]-origin[2],1],i*16);
  }
  return {edges,transforms,generation,component,band,length:edges.length*placements.length};
}

function pack(model,batches,origin=point){
  const length=batches.reduce((n,b)=>n+b.length,0);
  return {kind:'loom-instances',batches,length,types:model.types,origin,frame:model.stages[0].edges};
}

/** Max complete workload is 1+96+96²+96³ segments, 1+1+96+96² placements. */
export function loomPreview(model,{depth=2,generations='last'}={}){
  if(!Number.isInteger(depth)||depth<0||depth>16)throw new Error('Recursion depth must be an integer from 0 to 16');
  if(!['all','last'].includes(generations)&&!(Array.isArray(generations)&&generations.every(n=>Number.isInteger(n)&&n>=0&&n<=depth)))throw new Error('Invalid generation selection');
  const effectiveDepth=Math.min(3,depth);
  const selected=Array.isArray(generations)?[...new Set(generations.map(n=>Math.min(effectiveDepth,n)))]:generations;
  const visible=g=>selected==='all'||(selected==='last'?g===effectiveDepth:selected.includes(g));
  const {root,stages}=model,batches=[];
  if(visible(0))batches.push(batch(interval,[root],0,root.type,point));
  let placements=[root];
  for(let g=1;g<=effectiveDepth;g++){
    const stage=stages[(g-1)%stages.length];
    if(visible(g))batches.push(batch(stage.edges,placements,g,stage.to,point));
    if(g<effectiveDepth)placements=placements.flatMap(p=>stage.rules.map(r=>compose(p,r)));
  }
  const curves=pack(model,batches);
  return {curves,preview:{requestedDepth:depth,effectiveDepth,reduced:depth!==effectiveDepth},
    stats:{depth:effectiveDepth,generations:selected,curveCount:curves.length,pointCount:2*curves.length,truncated:false,
      countsByGeneration:Object.fromEntries(batches.map(b=>[b.generation,b.length]))}};
}

// This diagnostic overlay has separate styling. Its gold intervals lie
// exactly on the spine, including when rolls vary from edge to edge.
export function bridgePreview(model,trace){
  const {levels}=trace,depth=levels.length;
  const {curves}=loomPreview(model,{depth});
  const {total,runs}=levels.at(-1);
  const edges=runs.map(([a,b])=>[[a/total,0,0],[b/total,0,0]]);
  curves.bottlenecks=true;
  curves.batches.push({...batch(edges,[model.root],depth,model.root.type,point),highlight:true});
  return curves;
}

/** At each step, replace the chosen child with its next neighbourhood.
 * The other children remain complete at the requested local detail. This
 * is the same prefix-free cut as generateAdaptive with one root and no caps. */
export function loomJourney(model,cycle,cycles,detail,origin){
  const {root,stages}=model,batches=[];
  let parent=root,expanded=0;
  const steps=cycles*cycle.length;
  for(let i=0;i<=steps;i++){
    const current=stages[i%stages.length],next=stages[(i+1)%stages.length];
    const selected=i===steps?-1:current.indices.indexOf(cycle.ruleIndices[i%cycle.length]);
    if(i<steps&&selected<0)throw new Error('Journey no longer matches the selected loom edge.');
    const siblings=current.rules.filter((_,index)=>index!==selected);
    if(detail===2)batches.push(batch(next.edges,siblings.map(r=>compose(parent,r)),i+2,next.to,origin,i));
    else batches.push(batch(current.edges.filter((_,index)=>index!==selected),[parent],i+1,current.to,origin,i));
    expanded+=1+(detail===2?siblings.length:0);
    if(selected>=0)parent=compose(parent,current.rules[selected]);
  }
  const curves=pack(model,batches,origin);
  curves.journey=true;
  return {curves,stats:{generator:'loom-periodic-v1',mode:'replacement',cycleLength:cycle.length,
    attainedSpineDepth:steps,attainedCycleDepths:cycles,localDepth:detail,expandedCount:expanded,
    nodeCount:expanded+curves.length,leafCount:curves.length,curveCount:curves.length,pointCount:curves.length*2,
    segmentCount:curves.length,maxGeneration:steps+detail,completePlannedRefinement:true,truncated:false}};
}
