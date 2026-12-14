/** Versioned visual family registry. V1 recipes are never silently migrated. */
import {LOOM_ID,LOOM_VERSION,createLoom,loomOf} from './hopf-loom.js';
import {IDENTITY} from '../engine/math.js';
import {families as legacyFamilies,createFamily as legacyCreate,familyOf as legacyOf,familyEntries as legacyEntries} from './legacy.js';
import {compileSymmetricFamily} from './orbit-compiler.js';
import {verifyFamilySymmetry,verifyPortConnections} from './symmetry.js';
import {constructionFamilies,createConstruction,constructionOf} from './experimental-catalogue.js';
export {verifyFamilySymmetry,verifyPortConnections} from './symmetry.js';
export const createLegacyFamily=legacyCreate;
export const legacyFamilyEntries=legacyEntries;
const clone=x=>structuredClone(x);
const range=(key,label,min,max,step,value)=>({key,label,type:'range',min,max,step,default:value});
const select=(key,label,options,value)=>({key,label,type:'select',options:options.map(([value,label])=>({value,label})),default:value});
const modes=()=>select('symmetryMode','Symmetry',[['prefer','Prefer symmetry'],['strict','Strict symmetry'],['unrestricted','Unrestricted']],'prefer');
const orders=n=>select('symmetryOrder','Rotational order',[2,3,4,5,6,12].map(n=>[String(n),`${n}-fold`]),String(n));
const shape=()=>range('openness','Open the form',.25,.95,.05,.6),roll=()=>range('twist','Child roll',-60,60,5,20);
const motifs=[['necklace','Necklace'],['crown','Crown'],['braid','Braid'],['cage','Cage'],['network','Network'],['link','Linked pair']];
const definitions=[
 {id:'necklaces',name:'Necklaces',description:'A closed ring and joined ribs repeat in complete rotational arrangements.',order:4,extra:[range('spacing','Ring spacing',.75,1.25,.05,1)]},
 {id:'crowns',name:'Crowns',description:'Raised crowns join at shared tips and repeat along every edge.',order:5,extra:[range('height','Crown height',.3,.9,.1,.6)]},
 {id:'sculptures',name:'Sculptures',description:'Tilted copies gather into a balanced lobed form with fine surface detail.',order:6,extra:[range('height','Vertical lift',.7,1.3,.1,1)]},
 {id:'braids',name:'Braids',description:'Rotating strands share two end points and reproduce along their complete paths.',order:3,extra:[range('weave','Strand turns',.25,1.5,.25,.75)]},
 {id:'cages',name:'Cages',description:'Polygonal chambers connect through rings, ribs and optional crossing braces.',order:4,extra:[range('height','Chamber height',.5,1.2,.1,1),select('connections','Connections',[['rings','Rings and ribs'],['crossed','Cross-braced']],'rings')]},
 {id:'networks',name:'Networks',description:'Branching junctions repeat around a shared spine, with optional ring bridges.',order:4,extra:[select('connections','Connections',[['branches','Branch junctions'],['bridged','Ring bridges']],'bridged')]},
 {id:'links',name:'Links',description:'Connected clusters of interlocking ring pairs recur in balanced arrangements.',order:3,extra:[]},
 {id:'alternating',name:'Alternating',description:'Two different motifs exchange descendants through complete matching placements.',order:4,extra:[select('motifA','Stage A',motifs,'cage'),select('motifB','Stage B',motifs,'necklace')]}
];
export const families=definitions.map(({order,extra,...f})=>{const controls=[modes(),orders(order),shape(),roll(),...extra];return {...f,version:'v2',controls,defaults:Object.fromEntries(controls.map(c=>[c.key,c.default]))};});
function parameters(f,input){const out={};for(const c of f.controls){let v=input[c.key]??c.default;if(c.type==='select'){if(c.key==='symmetryOrder')v=String(v);if(!c.options.some(o=>o.value===v))throw new Error(`Unknown ${c.key}: ${v}`);out[c.key]=v;}else{v=Number(v);if(!Number.isFinite(v))throw new Error(`${c.key} must be finite`);const snapped=c.min+Math.round((Math.max(c.min,Math.min(c.max,v))-c.min)/c.step)*c.step;out[c.key]=Number(Math.max(c.min,Math.min(c.max,snapped)).toFixed(8));}}return out;}
function stable(v){if(Array.isArray(v))return '['+v.map(stable).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';return JSON.stringify(v);}
function hash(v){let h=2166136261;for(const ch of stable(v)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');}
function geometryKey(c){return stable({mode:c.constructionMode??c.mode??'replacement',components:c.components.map(x=>({id:x.id,seed:x.seed})),rules:c.rules.map(r=>({from:r.from,to:r.to,matrix:r.matrix??IDENTITY,translation:r.translation??[0,0,0]})),initial:(c.initial??c.components.map(x=>({type:x.id}))).map(r=>({type:r.type,matrix:r.matrix??IDENTITY,translation:r.translation??[0,0,0]}))});}
/** Default v2; explicit {version:'v1'} reproduces the original compiler byte for byte. */
export function createFamily(id,input={},options={}){
 if(id===LOOM_ID&&(!options.version||options.version==='v4'))return createLoom(input);
 if(options.version==='v3'||!options.version&&constructionFamilies.some(f=>f.id===id))return createConstruction(id,input,options);
 if(options.version==='v1')return legacyCreate(id,input);if(options.version&&options.version!=='v2')throw new Error(`Unknown family version: ${options.version}`);
 return compileFamily(id,input,true);
}
function compileFamily(id,input,verify){
 const family=families.find(f=>f.id===id);if(!family)throw new Error(`Unknown construction family: ${id}`);
 const p=parameters(family,input),built=compileSymmetricFamily(id,p);
 // Unrestricted starts from the same connected motif, but deliberately breaks one map orbit.
 // The explicit rules remain contractive; endpoint and symmetry claims are cleared.
 if(p.symmetryMode==='unrestricted'){
   const map=built.rules[0];map.translation=map.translation.map((x,i)=>x+([.11,.045,-.025][i])*(.7+p.openness));
   delete map.targetVertices;delete built.symmetryAction;delete built.connections;
   built.notes=['Unrestricted variation: one child placement leaves the rotational orbit. Seed shape may remain symmetric while the recursive rule set is not.','Contraction is preserved by changing only a translation. Recursive endpoint contacts and limit topology are not certified.'];
 }
 const config={...built,id:`FAMILY-V2-${id.toUpperCase()}-${hash(p)}`,name:id==='alternating'?`${p.motifA} → ${p.motifB}`:family.name,family:id,depth:id==='sculptures'?5:2,parameters:clone(p),design:{schema:'fractal-family-v2',familyId:id,parameters:clone(p)},presentation:{kind:id==='sculptures'?'sculpture':'tubes',depth:id==='sculptures'?5:2,generations:built.constructionMode==='condensation'?'all':'last',material:id==='sculptures'?'copper':'gold',palette:id==='alternating'?'component':'generation',thickness:id==='networks'?.018:.025,view:'iso'},novelty:{classification:'Exploratory cyclic construction family',confidence:'unassessed',historicalNovelty:false},provenance:{kind:'symmetry-led family compiler v2',formulaMatched:false,sourceRelationship:'New complete-orbit constructions. Original necklace and Sixfold formulas remain available as explicitly versioned v1 recipes.'}};
 const verification=verify?verifyFamilySymmetry(config):{valid:false,order:1,status:'structural comparison only'},connections=verify?verifyPortConnections(config):null;
 if(verify&&p.symmetryMode!=='unrestricted'&&!verification.valid)throw new Error(`Compiler failed symmetry validation: ${verification.errors.join('; ')}`);
 config.symmetry={label:verification.valid?`C${verification.order} rotational symmetry`:'Unrestricted placement',order:verification.valid?verification.order:1,verified:verification.valid,status:verification.status,verification};
 if(config.connections)config.connections.verification=connections;
 return config;
}
/** Verify mathematical definition, not a mutable label. Display and lineage fields may change. */
export function familyOf(config){
 if(config?.design?.schema===LOOM_VERSION)return loomOf(config);
 if(config?.design?.schema==='fractal-family-v3')return constructionOf(config);
 try{if(config?.design?.schema==='fractal-family-v1'){const f=legacyOf(config);return f?{...f,version:'v1'}:null;}
  if(config?.design?.schema!=='fractal-family-v2')return null;const family=families.find(f=>f.id===config.design.familyId);if(!family)return null;
  const rebuilt=compileFamily(family.id,config.design.parameters,false);if(stable(config.design.parameters)!==stable(rebuilt.design.parameters)||geometryKey(config)!==geometryKey(rebuilt))return null;
  return {...family,version:'v2',parameters:clone(rebuilt.design.parameters)};
 }catch{return null;}
}
const variants={necklaces:[['Joined necklace',{}],['Open necklace',{openness:.85,spacing:1.2}],['Sixfold necklace',{symmetryOrder:'6',twist:-30}]],crowns:[['Fivefold crown',{}],['Low crown',{symmetryOrder:'4',height:.3,twist:-25}],['Six-point crown',{symmetryOrder:'6',height:.9,twist:50}]],sculptures:[['Balanced sculpture',{}],['Open sculpture',{openness:.9,twist:40}],['Fourfold sculpture',{symmetryOrder:'4',height:1.3,twist:-10}]],braids:[['Three-strand braid',{}],['Four-strand braid',{symmetryOrder:'4',weave:.5}],['Tight weave',{weave:1.5,openness:.4,twist:-45}]],cages:[['Ring chamber',{}],['Braced chamber',{connections:'crossed',height:.7,twist:-30}],['Tall cage',{height:1.2,twist:55}]],networks:[['Bridged network',{}],['Branching junctions',{connections:'branches',symmetryOrder:'3',openness:.9}],['Fivefold web',{symmetryOrder:'5',openness:.4,twist:60}]],links:[['Joined Hopf clusters',{}],['Fourfold links',{symmetryOrder:'4',openness:.9,twist:-25}],['Tilted links',{symmetryOrder:'3',openness:.3,twist:55}]],alternating:[['Cage → necklace',{}],['Crown → braid',{motifA:'crown',motifB:'braid',openness:.7,twist:45}],['Network → links',{motifA:'network',motifB:'link',symmetryOrder:'3',openness:.45,twist:-20}]]};
export function familyEntries({version='v2'}={}){if(version==='v1')return legacyEntries();if(version!=='v2')throw new Error(`Unknown family version: ${version}`);return families.flatMap(f=>variants[f.id].map(([name,p],i)=>{const config=createFamily(f.id,p),id=`FAMILY-V2-${f.id.toUpperCase()}-${String(i+1).padStart(2,'0')}`;config.id=id;config.name=name;return {id,name,config,tags:[f.name,`C${config.design.parameters.symmetryOrder}`,config.constructionMode,config.presentation.kind,...(f.id==='alternating'?['A → B → A']:[])],description:f.description};}));}
