/** A camera route through each actual child map, including intermediate types. */
import {fractionalSimilarity,resolveReturnCycle} from '../film/recursion.js';
import {IDENTITY,compose,applyAffine,matVec,sub,mul,dot,norm,normalize,cross} from '../engine/math.js';

const identity=()=>({matrix:[...IDENTITY],translation:[0,0,0]});

export function createStagePath(config,route){
  const cycle=resolveReturnCycle(config,route);
  const rules=cycle.ruleIndices.map(i=>config.rules[i]);
  const labels=Array.isArray(config.stages)?config.stages:[];
  const stages=rules.map(rule=>({type:rule.from,label:labels.find(s=>s?.type===rule.from)?.label??config.components.find(c=>c.id===rule.from)?.label??rule.from}));
  const prefixes=[identity()];
  for(const rule of rules)prefixes.push(compose(prefixes.at(-1),rule));
  return {cycle,rules,stages,prefixes};
}

/** At every integer generation this is exactly the corresponding address map. */
export function stageTransform(path,generation){
  if(!Number.isFinite(generation)||generation<0)throw new Error('Generation must be finite and nonnegative');
  const length=path.rules.length,whole=Math.floor(generation),index=whole%length,cycles=Math.floor(whole/length),fraction=generation-whole;
  let transform=identity();
  for(let i=0;i<cycles;i++)transform=compose(transform,path.cycle.transform);
  transform=compose(transform,path.prefixes[index]);
  // Ease the individual handover; stops at each exact child framing rather than cutting corners.
  if(fraction>0)transform=compose(transform,fractionalSimilarity(path.rules[index],fraction*fraction*(3-2*fraction)));
  const scale=Math.hypot(...transform.matrix)/Math.sqrt(3);
  return {...transform,scale,generation,stageIndex:index,stage:path.stages[index],nextStage:path.stages[(index+1)%length],stageProgress:fraction};
}

export function stageCamera(camera,path,generation,initial=identity()){
  const local=stageTransform(path,generation),world=compose(initial,local),position=applyAffine(world,camera.position),target=applyAffine(world,camera.target),forward=normalize(sub(target,position));
  const transported=matVec(world.matrix,camera.up??[0,1,0]),projected=sub(transported,mul(forward,dot(transported,forward)));
  if(norm(projected)<1e-14*norm(transported))throw new Error('Camera up is parallel to its view direction');
  const up=normalize(projected);
  return {position,target,up,right:normalize(cross(forward,up)),forward,scale:local.scale,stage:local.stage,nextStage:local.nextStage,stageIndex:local.stageIndex,stageProgress:local.stageProgress,generation};
}
