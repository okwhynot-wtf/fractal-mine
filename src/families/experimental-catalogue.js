/** New construction mechanisms. Earlier family compilers keep their original definitions. */
import {IDENTITY} from '../engine/math.js';
import {analyzeConfig} from '../engine/index.js';
import {verifyFamilySymmetry} from './symmetry.js';
import * as woven from './open-grammar.js';
import * as polyhedral from './polyhedral-grammar.js';
import * as threaded from './threaded-grammar.js';

const modules=[woven,polyhedral,threaded];
const clone=structuredClone;
export const CONSTRUCTION_VERSION='v3';
export const constructionFamilies=modules.map(module=>({...module.definition,version:CONSTRUCTION_VERSION,defaults:module.definition.defaults??Object.fromEntries(module.definition.controls.map(control=>[control.key,control.default]))}));
function stable(value){if(Array.isArray(value))return '['+value.map(stable).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}';return JSON.stringify(value);}
function hash(value){let result=2166136261;for(const c of stable(value)){result^=c.charCodeAt(0);result=Math.imul(result,16777619);}return (result>>>0).toString(16).padStart(8,'0');}
function geometry(config){return stable({mode:config.constructionMode??'replacement',components:config.components.map(component=>({id:component.id,seed:component.seed})),rules:config.rules.map(rule=>({from:rule.from,to:rule.to,matrix:rule.matrix??IDENTITY,translation:rule.translation??[0,0,0]})),initial:(config.initial??config.components.map(component=>({type:component.id}))).map(root=>({type:root.type,matrix:root.matrix??IDENTITY,translation:root.translation??[0,0,0]}))});}
function normalize(family,input){
  const parameters={};
  for(const control of family.controls){let value=input[control.key]??family.defaults[control.key];
    if(control.type==='select'){
      const option=control.options.find(option=>String(option.value)===String(value));
      if(!option)throw new Error(`Unknown ${control.label}: ${value}`);value=option.value;
    }else{
      value=Number(value);if(!Number.isFinite(value))throw new Error(`${control.label} must be finite.`);
      const bounded=Math.max(control.min,Math.min(control.max,value));value=Number(Math.max(control.min,Math.min(control.max,control.min+Math.round((bounded-control.min)/control.step)*control.step)).toFixed(8));
    }
    parameters[control.key]=value;
  }
  return parameters;
}

function compile(id,input,verify){
  const index=constructionFamilies.findIndex(family=>family.id===id);if(index<0)throw new Error(`Unknown construction mechanism: ${id}`);
  const family=constructionFamilies[index],parameters=normalize(family,input),built=modules[index].build(parameters);
  const config={...built,id:`FAMILY-V3-${id.toUpperCase()}-${hash(parameters)}`,name:family.name,family:id,depth:2,parameters:clone(parameters),design:{schema:'fractal-family-v3',familyId:id,parameters:clone(parameters)},presentation:{kind:'tubes',depth:2,generations:built.constructionMode==='condensation'?'all':'last',palette:built.components.length>1?'component':'generation',thickness:id==='threaded-rings'?.018:.018,view:'iso',...built.presentation},novelty:{classification:'Exploratory recursive construction mechanism',confidence:'unassessed',historicalNovelty:false},provenance:{kind:'construction-rule compiler v3',formulaMatched:false,sourceRelationship:'Endpoint graph replacements, polyhedral attachment orbits and recursively threaded rings extend the search vocabulary. These are explorations of established mathematical ingredients, not certified new fractals.'}};
  const outgoingMaximum=Math.max(...config.components.map(component=>config.rules.filter(rule=>rule.from===component.id).length));
  config.depth=config.presentation.depth=id==='threaded-rings'||id==='woven-edges'&&outgoingMaximum<=12||id==='polyhedral-ports'&&outgoingMaximum<=4?3:2;
  if(id==='woven-edges')config.presentation.material='wireframe';
  if(verify){
    const analysis=analyzeConfig(config);if(!analysis.valid||!analysis.contractive)throw new Error(`Construction ${id} failed its contraction check.`);
    const symmetry=verifyFamilySymmetry(config);
    if(parameters.symmetryMode!=='unrestricted'&&!symmetry.valid)throw new Error(`Construction ${id} failed symmetry validation: ${symmetry.errors.join('; ')}`);
    config.symmetry={label:symmetry.valid?(built.symmetry?.label??`${symmetry.order} checked rotational actions`):'Unrestricted placement',order:symmetry.valid?symmetry.order:1,verified:symmetry.valid,status:symmetry.status};
  }
  return config;
}

export function createConstruction(id,input={},options={}){if(options.version&&options.version!==CONSTRUCTION_VERSION)throw new Error(`Unsupported construction version: ${options.version}`);return compile(id,input,true);}
export function constructionOf(config){
  try{
    if(config?.design?.schema!=='fractal-family-v3')return null;
    const family=constructionFamilies.find(family=>family.id===config.design.familyId);if(!family)return null;
    const rebuilt=compile(family.id,config.design.parameters,false);
    if(stable(rebuilt.design.parameters)!==stable(config.design.parameters)||geometry(rebuilt)!==geometry(config))return null;
    return {...family,parameters:clone(rebuilt.design.parameters)};
  }catch{return null;}
}
export function constructionEntries(){
  return constructionFamilies.flatMap(family=>(family.variants??[]).map((variant,index)=>{
    const config=createConstruction(family.id,variant.parameters??{}),id=`FAMILY-V3-${family.id.toUpperCase()}-${String(index+1).padStart(2,'0')}`;
    config.id=id;config.name=variant.name;
    return {id,name:variant.name,config,description:variant.description??family.description,tags:[family.name,'new construction rules',config.constructionMode,...(config.components.length===3?['three-stage recursion']:[]),...(family.id==='polyhedral-ports'?['polyhedral symmetry']:[]),...(family.id==='threaded-rings'?['threaded generations']:[])]};
  }));
}
