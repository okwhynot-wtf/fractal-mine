import {IDENTITY,compose,applyAffine} from './math.js';
import {createSeed} from './seeds.js';

const vec3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const mat3=v=>Array.isArray(v)&&v.length===9&&v.every(Number.isFinite);
export function validateConfig(config){
  const errors=[];
  if(!config||typeof config!=='object')return ['Configuration must be an object'];
  if(!Array.isArray(config.components)||!config.components.length)return ['Configuration needs at least one component'];
  const ids=new Set();
  for(const c of config.components){if(!c||typeof c.id!=='string'||!c.id)errors.push('Every component needs a nonempty string id');else if(ids.has(c.id))errors.push(`Duplicate component: ${c.id}`);else ids.add(c.id);if(!c?.seed)errors.push(`Missing seed for ${c?.id}`);}
  if(!Array.isArray(config.rules))errors.push('Configuration rules must be an array');
  const ruleIds=new Set();
  for(const [i,r] of (config.rules??[]).entries()){
    if(!r||!ids.has(r.from)||!ids.has(r.to))errors.push(`Rule ${i} references an unknown component`);
    if(r?.matrix!==undefined&&!mat3(r.matrix))errors.push(`Rule ${i} matrix must contain nine finite row-major entries`);
    if(r?.translation!==undefined&&!vec3(r.translation))errors.push(`Rule ${i} translation must contain three finite entries`);
    if(r?.id){if(ruleIds.has(r.id))errors.push(`Duplicate rule id: ${r.id}`);ruleIds.add(r.id);}
  }
  if(config.initial!==undefined&&(!Array.isArray(config.initial)||!config.initial.length))errors.push('Initial placements must be a nonempty array');
  for(const [i,r] of (config.initial??[]).entries()){
    if(!r||!ids.has(r.type))errors.push(`Initial placement ${i} references an unknown component`);
    if(r?.matrix!==undefined&&!mat3(r.matrix))errors.push(`Initial placement ${i} matrix is invalid`);
    if(r?.translation!==undefined&&!vec3(r.translation))errors.push(`Initial placement ${i} translation is invalid`);
  }
  const mode=config.constructionMode??config.mode??'replacement';if(!['replacement','condensation'].includes(mode))errors.push('constructionMode must be replacement or condensation');
  return errors;
}

/** Breadth-first affine grammar traversal. Hard budgets apply to all traversal work. */
export function generate(config,options={}){
  const errors=validateConfig(config);if(errors.length)throw new Error(errors.join('; '));
  const depth=options.depth??config.depth??3;
  if(!Number.isInteger(depth)||depth<0||depth>16)throw new Error('Recursion depth must be an integer from 0 to 16');
  const mode=config.constructionMode??config.mode??'replacement',selection=options.generations??(mode==='condensation'?'all':'last');
  if(!['all','last'].includes(selection)&&!(Array.isArray(selection)&&selection.every(v=>Number.isInteger(v)&&v>=0&&v<=depth)))throw new Error('generations must be all, last, or a list of generation indices');
  const maxCurves=Math.max(1,Math.min(200000,Math.floor(options.maxCurves??12000))),maxPoints=Math.max(2,Math.min(10000000,Math.floor(options.maxPoints??1200000))),maxNodes=Math.max(1,Math.min(1000000,Math.floor(options.maxNodes??120000)));
  if(![maxCurves,maxPoints,maxNodes].every(Number.isFinite))throw new Error('Generation budgets must be finite');
  const seedCache=new Map(config.components.map(c=>[c.id,createSeed(c.seed,options.samples??64)]));
  const rules=new Map(config.components.map(c=>[c.id,[]]));config.rules.forEach((r,i)=>rules.get(r.from).push({...r,id:r.id??`r${i}`}));
  let frontier=(config.initial??config.components.map(c=>({type:c.id}))).map((p,i)=>({...p,matrix:p.matrix??[...IDENTITY],translation:p.translation??[0,0,0],address:`${i}`,root:i}));
  const curves=[],countsByGeneration={};let pointCount=0,nodeCount=0,truncated=false,limitReason=null;
  outer:for(let generation=0;generation<=depth;generation++){
    const visible=selection==='all'||(selection==='last'?generation===depth:selection.includes(generation));
    const next=[];
    for(const node of frontier){
      if(++nodeCount>maxNodes){truncated=true;limitReason='node budget';break outer;}
      if(visible){for(const [pathIndex,path] of seedCache.get(node.type).entries()){
        if(curves.length>=maxCurves||pointCount+path.points.length>maxPoints){truncated=true;limitReason=curves.length>=maxCurves?'curve budget':'point budget';break outer;}
        const points=path.points.map(p=>applyAffine(node,p));if(!points.every(p=>p.every(Number.isFinite)))throw new Error('Transforms overflowed; reduce depth or matrix magnitudes');
        curves.push({...path,points,generation,component:node.type,address:node.address,pathIndex,root:node.root,worldScale:Math.hypot(...node.matrix)/Math.sqrt(3)});pointCount+=points.length;countsByGeneration[generation]=(countsByGeneration[generation]??0)+1;
      }}
      if(generation<depth)for(const rule of rules.get(node.type)){
        if(next.length>=maxNodes){truncated=true;limitReason='frontier budget';break;}
        next.push({...compose(node,rule),type:rule.to,address:`${node.address}/${rule.id}`,root:node.root});
      }
    }
    frontier=next;if(!frontier.length)break;
  }
  return {curves,stats:{curveCount:curves.length,pointCount,nodeCount:Math.min(nodeCount,maxNodes),depth,generations:selection,truncated,limitReason,countsByGeneration,mode}};
}
