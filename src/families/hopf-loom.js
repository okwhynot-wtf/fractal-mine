/** Hopf Loom. The maps encode the generator and the level-zero drawing is
 * the port interval, so level 1 is the graph. Both stages use a common cone. */
import {matMul,rotation} from '../engine/math.js';
import {latticeCode} from './loom-lattice.js';
import selection from './loom-selection.json' with {type:'json'};
import {makeGraph,layouts,layoutInfo} from './hopf-geometry.js';
import {measureGraph} from './hopf-metrics.js';

export {layouts};
export const LOOM_ID='hopf-loom', LOOM_VERSION='fractal-family-v4';
// The original twelve are frozen for v4 replay and the numbered sweep.
const options=layouts.map(({id:value,name:label})=>({value,label}))
  .concat(selection.picks.map(({layout:value,name:label})=>({value,label})));
export const patterns=[
  {value:'uniform',label:'Same turn everywhere'},
  {value:'counter',label:'Spine against loops'},
  {value:'helix',label:'Turn along the spine'},
  {value:'weave',label:'Over and under'},
];
const controls=[
  {key:'layout',label:'Loop layout',type:'select',options,default:'fourfold'},
  {key:'roll',label:'Child roll',type:'range',min:-180,max:180,step:.5,default:70},
  {key:'pattern',label:'Roll pattern',type:'select',options:patterns,default:'uniform'},
  {key:'extension',label:'Extend spine',type:'range',min:0,max:16,step:2,default:0},
  {key:'alternate',label:'Alternate with',type:'select',options:[{value:'none',label:'Repeat first layout'},...options],default:'none'},
  {key:'returnRoll',label:'Return roll',type:'range',min:-180,max:180,step:.5,default:15},
];
export const loomFamily={
  id:LOOM_ID,version:'v4',name:'Hopf Loom',
  description:'Linked loops hide inside every strand. Turn the copies, lengthen the spine or alternate two layouts.',
  controls,defaults:Object.fromEntries(controls.map(c=>[c.key,c.default]))
};
const choice=layoutInfo;
const mod=(x,n)=>((x%n)+n)%n;
const pretty=p=>choice(p.layout).name+(p.alternate==='none'?'':' → '+choice(p.alternate).name);
const data=new Map();
function stage(id,extension){
  const key=id+'/'+extension;
  if(!data.has(key)){
    const layout=choice(id),span=layout.minSpan+extension;
    const graph=makeGraph(id,span);
    if(graph.beta!==.9||graph.order!==layout.order||graph.edges.length>96||!graph.pairs.length)throw new Error('Invalid Hopf Loom layout');
    if(data.size>=300)data.delete(data.keys().next().value);
    data.set(key,{layout,span,graph,metrics:measureGraph(graph)});
  }
  return data.get(key);
}

function normalize(input){
  const params={};
  for(const c of controls){
    let value=input[c.key]??c.default;
    if(c.type==='select'){
      if((c.key==='layout'||c.key==='alternate')&&latticeCode(value))choice(value);
      else if(!c.options.some(o=>o.value===value))throw new Error('Unknown '+c.label+' option');
    }else{
      value=Number(value);
      if(!Number.isFinite(value))throw new Error(c.label+' must be finite');
      value=Math.max(c.min,Math.min(c.max,Math.round(value/c.step)*c.step));
    }
    params[c.key]=value;
  }
  if(params.alternate==='none')params.returnRoll=loomFamily.defaults.returnRoll;
  return params;
}

// Each pattern is constant on every rotation orbit. Apply it BEFORE Q.
function rollAt(edge,index,span,pattern,roll){
  if(pattern==='counter')return index<span?roll:-roll;
  if(pattern==='helix')return (1+Math.min(edge.a[0],edge.b[0]))*roll;
  if(pattern==='weave')return edge.orbit%2?-roll:roll;
  return roll;
}
function compile(input){
  const p=normalize(input);
  const steps=[stage(p.layout,p.extension)];
  if(p.alternate!=='none')steps.push(stage(p.alternate,p.extension));
  const order=Math.min(...steps.map(s=>s.graph.order));
  const stages=steps.map(({layout},i)=>({type:i?'B':'A',label:layout.name}));
  const components=stages.map(({type:id,label})=>({id,label,ports:[0,1],seed:{type:'graph',vertices:[[0,0,0],[1,0,0]],edges:[[0,1]]}}));
  const angles=[];
  const rules=steps.flatMap(({span,graph},i)=>{
    const from=stages[i].type,to=stages[(i+1)%steps.length].type;
    const turns=graph.edges.map((e,j)=>rollAt(e,j,span,p.pattern,i?p.returnRoll:p.roll));
    angles.push(turns);
    return graph.edges.map(({a,Q},j)=>{
      const R=rotation('x',mod(turns[j],360)*Math.PI/180);
      return {id:from+'-'+j,from,to,matrix:matMul(Q,R).map(v=>v/span),translation:a.map(v=>v/span)};
    });
  });
  const config={
    id:['LOOM',p.layout,p.roll,p.pattern,p.extension,p.alternate,p.returnRoll].join('-'),
    family:LOOM_ID,name:pretty(p)+' · '+p.roll+'°',parameters:{...p},design:{schema:LOOM_VERSION,familyId:LOOM_ID,parameters:p},
    constructionMode:'replacement',depth:2,components,initial:[{type:'A'}],rules,stages,
    presentation:{kind:'tubes',depth:2,material:'solid',palette:'uniform',view:'iso',generations:'last',thickness:.025},
    ...(order>1?{symmetryAction:{group:Array.from({length:order},(_,i)=>({matrix:rotation('x',2*Math.PI*i/order)}))}}:{}),
    symmetry:{label:order>1?'C'+order+' around the spine':'Free arrangement',order,status:'generator action'},
    provenance:{kind:'Hopf Loom',sourceRelationship:'Based on Hopf Loom v0.1.0 and the axis-grid construction. Round spindle extension with continuous child rolls.'},
    notes:['Each unit edge receives the full next layout, with its endpoints fixed. Roll is applied before the directed placement.','The link witnesses describe ideal curves. Tube thickness is illustrative.']
  };
  return {config,steps,angles,order};
}
export function createLoom(input={}){return compile(input).config;}

// Across browsers trigonometric entries can differ by a few final bits.
// Check actual equations, never treat the family label as a certificate.
const vectorEqual=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>Number.isFinite(x)&&Math.abs(x-b[i])<1e-14);
function equalRecipe(c,b){
  if(c.family!==LOOM_ID||c.constructionMode!=='replacement'||c.components.length!==b.components.length||c.rules.length!==b.rules.length)return false;
  if(c.initial?.length!==1||c.initial[0].type!=='A'||c.initial[0].matrix||c.initial[0].translation)return false;
  const p=c.design.parameters;
  if(Object.keys(p).length!==controls.length||controls.some(({key})=>p[key]!==b.design.parameters[key]))return false;
  return c.components.every(({id,seed},i)=>id===b.components[i].id&&seed.type==='graph'&&!seed.matrix&&!seed.translation&&
      JSON.stringify(seed.vertices)==='[[0,0,0],[1,0,0]]'&&JSON.stringify(seed.edges)==='[[0,1]]')&&
    c.rules.every((r,i)=>{const s=b.rules[i];return r.from===s.from&&r.to===s.to&&r.id===s.id&&vectorEqual(r.matrix,s.matrix)&&vectorEqual(r.translation,s.translation);});
}
function matched(c){
  if(c?.design?.schema!==LOOM_VERSION||c.design.familyId!==LOOM_ID)return null;
  try{const built=compile(c.design.parameters);return equalRecipe(c,built.config)?built:null;}catch{return null;}
}
export function loomOf(c){
  const built=matched(c);
  if(!built)return null;
  const extra=built.steps.map(s=>s.layout).filter(l=>!options.some(o=>o.value===l.id));
  const additions=[...new Set(extra.map(l=>l.id))].map(value=>({value,label:choice(value).name}));
  const fields=additions.length?controls.map(c=>c.key==='layout'||c.key==='alternate'
    ?{...c,options:c.options.concat(additions)}:c):controls;
  return {...loomFamily,controls:fields,parameters:built.config.design.parameters};
}
const gcd=(a,b)=>b?gcd(b,a%b):a;

/** A full A→B→A period is a homogeneous replacement by NA*NB maps of
 * ratio 1/(mA*mB). Disjoint spindle interiors persist under composition. */
export function loomFacts(c){
  const built=matched(c);
  if(!built)return null;
  const {steps,angles,order}=built;
  const maps=steps.reduce((n,s)=>n*s.graph.edges.length,1);
  const zoom=steps.reduce((n,s)=>n*s.span,1);
  const endRoll=angles.reduce((a,v)=>a+v[0],0),period=360/order;
  const returns=2*period/gcd(Math.abs(endRoll*2),period*2);
  return {order,zoom,maps,dimension:Math.log(maps)/Math.log(zoom),endRoll,returns,
    stages:steps.map(({layout,metrics,span},i)=>({id:layout.id,name:layout.name,description:layout.description,
      span,metrics:{...metrics},angles:angles[i].map(t=>mod(t,period))}))};
}

/** Equal within an edge's symmetry period means the same image set. Keep
 * reflections and unknown congruences separate. Fold an identical second
 * step only if the actual edge turns also agree. */
export function loomKey(c){
  const f=loomFacts(c);
  if(!f)return null;
  const parts=f.stages.map(s=>[s.id,s.span,s.angles]);
  if(parts.length===2&&JSON.stringify(parts[0])===JSON.stringify(parts[1]))parts.pop();
  return 'hopf-loom-v1:'+JSON.stringify(parts);
}
