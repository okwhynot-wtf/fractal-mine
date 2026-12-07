/**
 * Fractal Mine's visual construction registry. Recipes are deterministic and JSON-safe.
 * This layer does not alter the original engine, discovery corpus, or its source hashes.
 *
 * createFamily(id, parameters) -> complete affine configuration; no hidden runtime state.
 * familyEntries() -> three named starting recipes per family, not historical-novelty claims.
 * familyOf(config) -> {...definition, parameters} only when a recompiled recipe has identical
 * generating geometry. A manually edited matrix cannot keep a misleading family certificate.
 *
 * Crowns, braids, cages and networks use the existing endpoint-aligned graph compiler.
 * Necklace and Sixfold presets translate supplied source formulas through reference-data.js.
 * Links retain an actual Hopf-pair seed. Alternation is a two-type condensation grammar:
 * A produces B only, B produces A only, with distinct stage geometry and no self-type shortcut.
 */
import {IDENTITY,add,sub,mul,norm,normalize,rotation,matMul,scaleMatrix} from '../engine/math.js';
import {compileScaffold} from '../engine/scaffold.js';
import {necklaceMaps,sixfoldMaps,SIXFOLD_REFERENCE} from './reference-data.js';

const TAU=2*Math.PI,rad=value=>value*Math.PI/180;
const clone=value=>structuredClone(value);
const range=(key,label,min,max,step,value)=>({key,label,type:'range',min,max,step,default:value});
const select=(key,label,options,value)=>({key,label,type:'select',options:options.map(([value,label])=>({value,label})),default:value});
const motifOptions=[['necklace','Necklace'],['crown','Crown'],['braid','Braid'],['cage','Cage'],['network','Network'],['link','Linked pair']];
const definitions=[
  {id:'necklaces',name:'Necklaces',description:'Eight smaller copies form a spatial chain around a closed loop.',controls:[range('openness','Necklace shape',.1,.9,.05,.5),range('spacing','Piece spacing',.75,1.3,.05,1),range('twist','Child twist',-75,75,5,0)]},
  {id:'crowns',name:'Crowns',description:'A raised polygonal crown replaces each of its sloping edges with another complete crown.',controls:[range('count','Crown points',4,6,1,5),range('openness','Crown height',.25,1.2,.05,.65),range('twist','Edge roll',-90,90,5,25)]},
  {id:'sculptures',name:'Sculptures',description:'Six tilted copies gather into a lobed form with openings and fine surface detail.',controls:[range('openness','Open the form',.1,.9,.05,.5),range('height','Vertical lift',.65,1.35,.05,1),range('twist','Tilt adjustment',-25,25,1,0)]},
  {id:'braids',name:'Braids',description:'Two or three spatial strands share end ports; each strand segment is replaced by the whole braided graph.',controls:[range('strands','Strands',2,3,1,2),range('weave','Turns along the braid',.25,1.75,.25,1),range('openness','Strand spread',.25,.8,.05,.5),range('twist','Child roll',-90,90,5,15)]},
  {id:'cages',name:'Cages',description:'A cube or subdivided tetrahedral frame reproduces along its own edges, creating nested skeletal chambers.',controls:[select('frame','Frame',[['cube','Cube'],['tetrahedron','Tetrahedron']],'cube'),range('openness','Frame height',.5,1.4,.1,.9),range('twist','Edge roll',-90,90,5,20)]},
  {id:'networks',name:'Networks',description:'A connected junction tree reproduces along a main spine and its spatial branches.',controls:[range('branches','Side branches',4,8,1,6),range('openness','Branch reach',.35,1.15,.1,.75),range('twist','Branch roll',-90,90,5,35)]},
  {id:'links',name:'Links',description:'Interlocking ring pairs reproduce at smaller scales, creating clusters and garlands.',controls:[range('count','Pair copies',3,8,1,4),range('openness','Pair spacing',.35,1.15,.1,.75),range('twist','Pair tilt',0,90,5,35)]},
  {id:'alternating',name:'Alternating',description:'Two different motifs exchange descendants: A produces B, then B produces A, with no same-type shortcut.',controls:[select('motifA','Stage A',motifOptions,'cage'),select('motifB','Stage B',motifOptions,'necklace'),range('count','Stage density',3,6,1,4),range('openness','Motif openness',.25,.95,.05,.6),range('twist','Stage contrast',-60,60,5,30)]}
];
export const families=definitions.map(definition=>({...definition,defaults:Object.fromEntries(definition.controls.map(control=>[control.key,control.default]))}));

function parametersFor(family,input){
  const out={};for(const control of family.controls){const supplied=input[control.key]??control.default;
    if(control.type==='select'){if(!control.options.some(option=>option.value===supplied))throw new Error(`Unknown ${control.key}: ${supplied}`);out[control.key]=supplied;}
    else{const number=Number(supplied);if(!Number.isFinite(number))throw new Error(`${control.key} must be finite`);const clamped=Math.max(control.min,Math.min(control.max,number)),snapped=control.min+Math.round((clamped-control.min)/control.step)*control.step;out[control.key]=Number(Math.max(control.min,Math.min(control.max,snapped)).toFixed(8));}
  }return out;
}
function stable(value){if(Array.isArray(value))return '['+value.map(stable).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}';return JSON.stringify(value);}
function recipeHash(value){let hash=2166136261;for(const character of stable(value)){hash^=character.charCodeAt(0);hash=Math.imul(hash,16777619);}return (hash>>>0).toString(16).padStart(8,'0');}
function geometryKey(config){return stable({mode:config.constructionMode??config.mode??'replacement',components:config.components.map(c=>({id:c.id,seed:c.seed})),rules:config.rules.map(r=>({from:r.from,to:r.to,matrix:r.matrix??IDENTITY,translation:r.translation??[0,0,0]})),initial:(config.initial??config.components.map(c=>({type:c.id}))).map(r=>({type:r.type,matrix:r.matrix??IDENTITY,translation:r.translation??[0,0,0]}))});}

function farthestPorts(vertices){let ports=[0,1],distance=0;for(let i=0;i<vertices.length;i++)for(let j=i+1;j<vertices.length;j++){const d=norm(sub(vertices[i],vertices[j]));if(d>distance){ports=[i,j];distance=d;}}return ports;}
function compactCycle(seed){if(seed.type!=='graph')return seed;const n=seed.vertices.length;if(seed.edges.length===n&&seed.edges.every((e,i)=>e.length===2&&e[0]===i&&e[1]===(i+1)%n))return {...seed,edges:[Array.from({length:n+1},(_,i)=>i%n)]};return seed;}
function oneType(seed,maps,mode='replacement'){return {constructionMode:mode,components:[{id:'A',label:'Motif',seed}],rules:maps.map((m,i)=>({id:m.id??`copy-${i}`,from:'A',to:'A',matrix:[...m.matrix],translation:[...(m.translation??[0,0,0])]})),initial:[{type:'A'}]};}
function graphRecipe(vertices,edges,twist,notes){return compileScaffold({vertices,edges,ports:farthestPorts(vertices),roll:rad(twist),depth:2,notes});}
function withoutSourceTheorem(provenance,changed){const p=clone(provenance);if(changed){delete p.idealFormulaProperties;p.caveats=[...(p.caveats??[]),'This family recipe changes the source maps. Source contact, separation, dimension and symmetry conclusions are not carried over.'];}return p;}

function necklace(p){
  const source=necklaceMaps({parameter:(p.openness-.5)*.5}),changed=p.spacing!==1||p.twist!==0;
  const maps=source.maps.map(map=>({...map,matrix:p.twist===0?[...map.matrix]:matMul(rotation(normalize(map.translation),rad(p.twist)),map.matrix),translation:mul(map.translation,p.spacing)}));
  return {...oneType(compactCycle(source.seed),maps),provenance:{kind:changed?'source-inspired variation':'supplied source formula',formulaMatched:!changed,...withoutSourceTheorem(source.provenance,changed)},sourceParameters:source.parameters,notes:[changed?'Exploratory spacing or twist variation of the supplied eight-map necklace. Contacts and limit topology require new checks.':'The supplied eight-map radical necklace formula, evaluated with floating coefficients. Its source theorem concerns the ideal formula, not an interval-certified browser computation.']};
}
function crown(p){
  const vertices=[];for(let i=0;i<p.count;i++){const a=TAU*i/p.count,b=a+Math.PI/p.count;vertices.push([Math.cos(a),Math.sin(a),-.25*p.openness],[.82*Math.cos(b),.82*Math.sin(b),.75*p.openness]);}
  const path=Array.from({length:vertices.length+1},(_,i)=>i%vertices.length);
  return graphRecipe(vertices,[path],p.twist,['A raised, closed crown scaffold with exact endpoint-aligned replacement formulas.','The compiler supplies a connected-attractor argument for the ideal construction. Individual seed cycles and apparent voids are not automatically limit-topology invariants.']);
}
function sculpture(p){
  const original=p.openness===.5&&p.height===1&&p.twist===0;
  const source=sixfoldMaps({scale:SIXFOLD_REFERENCE.scale+(.5-p.openness)*.13,halfAngleTangent:p.twist===0?SIXFOLD_REFERENCE.halfAngleTangent:Math.tan(Math.atan(SIXFOLD_REFERENCE.halfAngleTangent)+rad(p.twist)/2),height:SIXFOLD_REFERENCE.height*p.height});
  return {...oneType(compactCycle(source.seed),source.maps),provenance:{kind:original?'supplied Sixfold coefficients':'Sixfold-inspired parameter variation',formulaMatched:original,...withoutSourceTheorem(source.provenance,!original)},sourceParameters:source.parameters,notes:[original?'Sixfold source coefficients are preserved at this central preset; browser decimals do not replace the archived contact certificate.':'A visual parameter variation around the Sixfold map arrangement. The source contact certificate is not transferred to these altered coefficients.','Surface rendering is a finite visualization of the IFS distribution, not a proven boundary or exact topological model.']};
}
function braid(p){
  const vertices=[[-1,0,0],[1,0,0]],edges=[],segments=p.strands===2?6:4;
  for(let k=0;k<p.strands;k++){const path=[0];for(let i=1;i<segments;i++){const t=i/segments,a=TAU*k/p.strands+TAU*p.weave*(t-.5),r=p.openness*Math.sin(Math.PI*t);path.push(vertices.length);vertices.push([-1+2*t,r*Math.cos(a),r*Math.sin(a)]);}path.push(1);edges.push(path);}
  return graphRecipe(vertices,edges,p.twist,['Spatial strands share their two end ports; each straight segment receives the complete strand graph.','This is a braided geometric motif. No particular knot type, isotopy class or protected linking is asserted.']);
}
function cage(p){
  let vertices,edges;
  if(p.frame==='tetrahedron'){
    vertices=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(([x,y,z])=>[x,y,z*p.openness]);edges=[];
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const midpoint=vertices.length;vertices.push(mul(add(vertices[i],vertices[j]),.5));edges.push([i,midpoint,j]);}
  }else{
    vertices=Array.from({length:8},(_,i)=>[(i&1)?1:-1,(i&2)?1:-1,((i&4)?1:-1)*p.openness]);edges=[];
    for(let i=0;i<8;i++)for(const bit of [1,2,4])if((i^bit)>i)edges.push([i,i^bit]);
  }
  return graphRecipe(vertices,edges,p.twist,[`A ${p.frame==='cube'?'cube frame':'subdivided tetrahedral frame'} is used as the connected replacement graph.`,'Nested chambers in the finite drawing are visual features; complement topology and limit Betti numbers are not certified.']);
}
function network(p){
  const vertices=[[-1,0,0],[-.5,0,0],[0,0,0],[.5,0,0],[1,0,0]],edges=[[0,1,2,3,4]],branches=[[1,[0,1,0]],[1,[0,-1,0]],[3,[0,0,1]],[3,[0,0,-1]],[2,[0,Math.SQRT1_2,Math.SQRT1_2]],[2,[0,-Math.SQRT1_2,-Math.SQRT1_2]],[1,[0,-Math.SQRT1_2,Math.SQRT1_2]],[3,[0,Math.SQRT1_2,-Math.SQRT1_2]]];
  for(let i=0;i<p.branches;i++){const [junction,direction]=branches[i],end=vertices.length;vertices.push(add(vertices[junction],mul(direction,p.openness)));edges.push([junction,end]);}
  return graphRecipe(vertices,edges,p.twist,['A branching tree scaffold has junctions and open ends rather than a collection of disconnected rings.','Port-aligned graph replacement certifies ideal connectedness; overlap may introduce behavior absent from the seed tree.']);
}
function link(p){
  const seed={type:'hopf-link',radius:.7,center:[-.35,0,0]},maps=[];
  for(let i=0;i<p.count;i++){const a=TAU*i/p.count,R=.65+.5*p.openness,tilt=rad(p.twist)*(i%2?1:-1),orient=matMul(rotation('z',a+Math.PI/2),rotation('x',tilt));maps.push({id:`pair-${i}`,matrix:matMul(orient,scaleMatrix(.3)),translation:[R*Math.cos(a),R*Math.sin(a),.22*Math.sin(2*a)]});}
  return {...oneType(seed,maps,'condensation'),notes:['The seed contains two disjoint circles forming a Hopf link. Every nonsingular retained copy contains an affine image of that pair.','Other copies can meet or overlap; global linkedness, complement topology and protected linking between recursion levels remain unclassified.']};
}
const builders={necklaces:necklace,crowns:crown,sculptures:sculpture,braids:braid,cages:cage,networks:network,links:link};
const motifFamily={necklace:'necklaces',crown:'crowns',braid:'braids',cage:'cages',network:'networks',link:'links'};
function stageMotif(motif,p,stage){
  const id=motifFamily[motif],family=families.find(f=>f.id===id),shift=stage===1?.15:0;
  const raw={...family.defaults,openness:p.openness+shift,twist:stage===1?-p.twist-15:p.twist};
  if(id==='necklaces'){raw.spacing=stage===1?1.15:1;raw.openness=Math.min(.9,p.openness+shift);}
  if(id==='crowns')raw.count=stage===1?6:4;
  if(id==='braids'){raw.strands=stage===1?3:2;raw.weave=stage===1?1.5:.75;}
  if(id==='cages')raw.frame=stage===1?'tetrahedron':'cube';
  if(id==='networks')raw.branches=stage===1?8:5;
  if(id==='links'){raw.count=stage===1?6:4;raw.twist=Math.abs(raw.twist);}
  const parameters=parametersFor(family,raw),built=builders[id](parameters);
  // The B-link motif also changes actual circle radius; two link stages cannot be relabelled copies.
  if(stage===1&&id==='links')built.components[0].seed={type:'hopf-link',radius:.58,center:[-.29,0,0]};
  return {familyId:id,parameters,seed:clone(built.components[0].seed),rules:built.rules};
}
function takeDistributed(rules,count){const n=Math.min(count,rules.length);return Array.from({length:n},(_,i)=>rules[Math.floor(i*rules.length/n)]);}
function alternating(p){
  const a=stageMotif(p.motifA,p,0),b=stageMotif(p.motifB,p,1),motifName=value=>motifOptions.find(([id])=>id===value)[1],rules=[];
  for(const [stage,from,to,count] of [[a,'A','B',p.count],[b,'B','A',p.count+1]])for(const [i,source] of takeDistributed(stage.rules,count).entries())rules.push({id:`${from}-${to}-${i}`,from,to,matrix:[...source.matrix],translation:[...source.translation]});
  return {constructionMode:'condensation',components:[{id:'A',label:`A · ${motifName(p.motifA)}`,seed:a.seed},{id:'B',label:`B · ${motifName(p.motifB)}`,seed:b.seed}],rules,initial:[{type:'A'}],stages:[{type:'A',label:`Stage A · ${motifName(p.motifA)}`,familyId:a.familyId,parameters:a.parameters,mapCount:rules.filter(r=>r.from==='A').length},{type:'B',label:`Stage B · ${motifName(p.motifB)}`,familyId:b.familyId,parameters:b.parameters,mapCount:rules.filter(r=>r.from==='B').length}],notes:[`A ${motifName(p.motifA).toLowerCase()} motif produces ${motifName(p.motifB).toLowerCase()} motifs; those produce the first motif again. All edges cross between A and B.`,`Stage A has ${rules.filter(r=>r.from==='A').length} placements; stage B has ${rules.filter(r=>r.from==='B').length}. Stage variants differ in actual geometry and placement, including when the same motif category is selected twice.`,'Condensation keeps both stage seeds at their addresses. Single-family contact or connectivity certificates are not transferred to this mixed grammar.']};
}

/** Compile one self-contained, current-engine-compatible family recipe. */
export function createFamily(id,input={}){
  const family=families.find(f=>f.id===id);if(!family)throw new Error(`Unknown construction family: ${id}`);
  const p=parametersFor(family,input),built=id==='alternating'?alternating(p):builders[id](p),name=id==='alternating'?`${motifOptions.find(([m])=>m===p.motifA)[1]} → ${motifOptions.find(([m])=>m===p.motifB)[1]}`:family.name;
  const config={...built,id:`FAMILY-${id.toUpperCase()}-${recipeHash(p)}`,name,family:id,depth:id==='sculptures'?5:2,parameters:clone(p),design:{schema:'fractal-family-v1',familyId:id,parameters:clone(p)},presentation:{kind:id==='sculptures'?'sculpture':'tubes',depth:id==='sculptures'?5:2,generations:built.constructionMode==='condensation'?'all':'last',material:id==='sculptures'?'copper':'gold',palette:id==='alternating'?'component':'generation',thickness:id==='networks'?.018:id==='cages'?.02:.028,view:id==='braids'?'side':'iso'},stages:built.stages??[{type:built.components[0].id,label:family.name,familyId:id}],symmetry:{label:id==='sculptures'?'Sixfold source arrangement; changed parameters need fresh symmetry analysis':id==='necklaces'?'Source central inversion when source formulas are retained':'Arrangement only; full attractor symmetry not certified',status:'not independently certified',order:id==='sculptures'?6:1},novelty:{classification:'Named visual construction family or source-formula variation',confidence:'unassessed',historicalNovelty:false},notes:Array.isArray(built.notes)?built.notes:[built.notes??family.description]};
  if(id==='necklaces'||id==='sculptures')config.novelty={classification:built.provenance.formulaMatched?'Supplied source reconstruction':'Exploratory variation of supplied source maps',confidence:built.provenance.formulaMatched?'known source recipe':'unassessed',historicalNovelty:false};
  else if(id==='alternating')config.novelty.classification='Exploratory graph-directed combination of established motifs';
  return config;
}

/** Metadata is accepted only after exact structural recompilation, not merely a family label. */
export function familyOf(config){
  try{const design=config?.design;if(design?.schema!=='fractal-family-v1')return null;const family=families.find(f=>f.id===design.familyId);if(!family||!design.parameters||typeof design.parameters!=='object')return null;const rebuilt=createFamily(family.id,design.parameters);if(stable(design.parameters)!==stable(rebuilt.design.parameters)||geometryKey(config)!==geometryKey(rebuilt))return null;return {...family,parameters:clone(rebuilt.design.parameters)};}catch{return null;}
}

const variants={
  necklaces:[['Eightfold necklace',{}],['Open necklace',{openness:.8}],['Twisted necklace',{spacing:1.2,twist:40}]],
  crowns:[['Raised crown',{}],['Low crown',{count:4,openness:.3,twist:-25}],['Six-point crown',{count:6,openness:1,twist:50}]],
  sculptures:[['Copper sixfold',{}],['Open sixfold',{openness:.85,twist:10}],['Lifted sixfold',{openness:.3,height:1.25,twist:-12}]],
  braids:[['Twinned braid',{}],['Three-strand braid',{strands:3,weave:.75,openness:.65}],['Tight weave',{weave:1.5,openness:.35,twist:-45}]],
  cages:[['Cube chamber',{}],['Tetrahedral cage',{frame:'tetrahedron',openness:1.1,twist:-30}],['Tall cage',{openness:1.4,twist:55}]],
  networks:[['Junction web',{}],['Wide network',{branches:4,openness:1.05,twist:-20}],['Branching lattice',{branches:8,openness:.55,twist:70}]],
  links:[['Hopf nursery',{}],['Link garland',{count:7,openness:1.05,twist:15}],['Upright links',{count:3,openness:.45,twist:85}]],
  alternating:[['Cage → necklace',{}],['Crown → braid',{motifA:'crown',motifB:'braid',openness:.7,twist:45}],['Network → links',{motifA:'network',motifB:'link',count:5,openness:.45,twist:-20}]]
};
export function familyEntries(){return families.flatMap(family=>variants[family.id].map(([name,parameters],index)=>{const config=createFamily(family.id,parameters),id=`FAMILY-${family.id.toUpperCase()}-${String(index+1).padStart(2,'0')}`;config.id=id;config.name=name;return {id,name,config,tags:[family.name,config.constructionMode,config.presentation.kind,...(family.id==='alternating'?['A → B → A']:[])],description:family.description};}));}
