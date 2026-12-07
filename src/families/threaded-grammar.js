/** Retained polygonal rings whose first children pass through the parent ring.
 * This is a recursive use of a classical Hopf-link mechanism, not a novelty proof.
 * All topology evidence below is recomputed from stored vertices and affine maps.
 */
import {IDENTITY,matMul,rotation,scaleMatrix,applyAffine,norm,sub,determinant,operatorNorm} from '../engine/math.js';
import {linkingNumber,segmentDistance} from '../engine/topology.js';
import {cyclicGroup,conjugateMap} from './symmetry.js';

const TAU=2*Math.PI;
const select=(key,label,options,value,structural=false)=>({key,label,type:'select',options:options.map(([value,label])=>({value,label})),default:value,...structural?{structural:true}:{}});
const range=(key,label,min,max,step,value)=>({key,label,type:'range',min,max,step,default:value});
const controls=[
  select('symmetryMode','Symmetry',[['prefer','Prefer symmetry'],['strict','Strict symmetry'],['unrestricted','Unrestricted']],'prefer'),
  select('symmetryOrder','Children around each ring',[2,3,4,5,6,8,12].map(n=>[String(n),`${n} children`]),'5',true),
  range('childSize','Child ring size',.3,.8,.05,.65),
  select('threading','Parent-child relation',[['through','Thread through the parent'],['outside','Outside — unlinked control']],'through',true),
  select('recurrence','Recursive stages',[['single','One repeating stage'],['alternating','Two counterturned stages'],['three-stage','Three changing stages']],'single',true),
  range('lean','Meridian lean',-35,35,5,0)
];
export const definition={id:'threaded-rings',name:'Threaded scales',version:'v3',description:'Each retained ring generates smaller rings that thread through it; successive stages can change size and orientation.',controls,defaults:Object.fromEntries(controls.map(c=>[c.key,c.default])),variants:[
  {name:'Fivefold threading',parameters:{}},
  {name:'Counterturned threading',parameters:{symmetryOrder:'3',childSize:.8,recurrence:'alternating',lean:30}},
  {name:'Three-stage threading',parameters:{symmetryOrder:'6',childSize:.75,recurrence:'three-stage',lean:-25}}
]};

export const THREADING_LIMITS=Object.freeze({maxTypes:3,maxRules:36,maxRoots:24,maxSegments:96,maxCoordinate:1000000,maxParentChildPairs:36,maxSiblingPairs:198,maxTotalSegmentPairs:500000});
const warningScope='Finite stored polygonal parent-child pairs only. This does not certify global disjointness of descendants, an embedded link of the entire limit, limit Betti numbers, or historical novelty.';

function normalize(input={}){
  const out={};
  for(const c of controls){let value=input[c.key]??c.default;
    if(c.type==='select'){if(c.key==='symmetryOrder')value=String(value);if(!c.options.some(o=>o.value===value))throw new Error(`Unknown ${c.key}: ${value}`);out[c.key]=value;}
    else{value=Number(value);if(!Number.isFinite(value))throw new Error(`${c.key} must be finite`);out[c.key]=Number((c.min+Math.round((Math.max(c.min,Math.min(c.max,value))-c.min)/c.step)*c.step).toFixed(8));}
  }
  return out;
}
function polygon(n){const count=8*n;return {type:'graph',vertices:Array.from({length:count},(_,i)=>[Math.cos(TAU*i/count),Math.sin(TAU*i/count),0]),edges:[Array.from({length:count+1},(_,i)=>i%count)]};}

/** r <= .6 sin(pi/n): first-generation child balls have a strict gap.
 * For a through-ring, z=0 crossings lie on opposite sides of the convex parent
 * polygon. A lean of at most 35 degrees leaves both crossings away from its edge.
 * Exact ideal formulas explain the mechanism; verifyThreading checks actual data.
 */
export function build(input={}){
  const p=normalize(input),n=Number(p.symmetryOrder),count=p.recurrence==='single'?1:p.recurrence==='alternating'?2:3;
  const multipliers=[1,.79,.61],types=Array.from({length:count},(_,i)=>String.fromCharCode(65+i)),group=cyclicGroup(n),rules=[],stages=[];
  for(let stage=0;stage<count;stage++){
    const radius=.75*p.childSize*Math.sin(Math.PI/n)*multipliers[stage],handedness=stage%2?-1:1;
    const lean=Math.max(-35,Math.min(35,p.lean+(stage===2?15:stage===1?-10:0)))*Math.PI/180;
    // Columns are radial direction u, vertical direction v, and u×v.
    const tilt=matMul(rotation('z',lean),rotation('x',handedness*Math.PI/2));
    const center=p.threading==='through'?1:1+2.4*radius;
    const base={matrix:matMul(tilt,scaleMatrix(radius)),translation:[center,0,0]};
    for(const [j,g]of group.entries())rules.push({id:`${types[stage]}-${types[(stage+1)%count]}-${j+1}`,from:types[stage],to:types[(stage+1)%count],...conjugateMap(base,g)});
    stages.push({type:types[stage],next:types[(stage+1)%count],radius,handedness,leanDegrees:lean*180/Math.PI,children:n});
  }
  if(p.symmetryMode==='unrestricted'){
    const radius=stages[0].radius;rules[0].translation[1]+=.21*radius;rules[0].translation[2]+=.11*radius;
  }
  return {constructionMode:'condensation',components:types.map(id=>({id,seed:polygon(n)})),rules,initial:[{type:types[0],matrix:[...IDENTITY],translation:[0,0,0]}],
    ...p.symmetryMode==='unrestricted'?{}:{symmetryAction:{kind:'cyclic',group}},stages,
    construction:{mechanism:'parent-child-threading',threading:p.threading,recurrence:p.recurrence,parameters:p,seed:'One closed regular polygon in each stage',rule:'Complete cyclic conjugacy orbits of contracted radial/vertical meridians',scaleBound:'r_i = .75 childSize sin(pi/n) × [1,.79,.61]_i; hence r_i <= .6 sin(pi/n) < 1',persistence:'The condensation equation retains each seed at every finite address. All stored maps are invertible similarities.',topologyStatus:'Requires independent finite-polygon checks; no global limit-topology certificate'},
    notes:[
      'Through mode uses the familiar Hopf-link mechanism between a parent ring and each child. Repeating that relation across addresses is a construction choice, not evidence of mathematical novelty.',
      'The seed contains one loop, not a preassembled linked pair. Parent-child linking is a relationship between different recursion generations.',
      p.threading==='outside'?'Outside mode is an explicit unlinked control: each child lies in a ball separated from the parent ring’s unit ball.':'Each meridian crosses the parent disk once inside and once outside its boundary; independent polygonal crossing counts check the stored coordinates.',
      count>1?'Stage-dependent contraction ratios and orientations give genuinely different equations in a directed cycle; stage labels alone are not the distinction.':'A single typed equation repeats the threading rule.',
      p.symmetryMode==='unrestricted'?'One child placement is displaced from its cyclic orbit; no recursive symmetry is asserted.':'The regular polygon and complete conjugacy orbit support the stated cyclic action; the independent symmetry validator must check it.',
      warningScope
    ]};
}

function loopOf(seed,maxSegments,tolerance,maxCoordinate){
  if(seed?.type!=='graph'||seed.matrix||seed.translation||!Array.isArray(seed.vertices)||seed.vertices.length>maxSegments||!Array.isArray(seed.edges)||seed.edges.length!==1)throw new Error('Threading evidence requires one explicitly closed polygonal graph path per type within the segment budget.');
  const path=seed.edges[0];
  if(!Array.isArray(path)||path.length<5||path.length-1>maxSegments||path[0]!==path.at(-1)||!path.every(i=>Number.isInteger(i)&&i>=0&&i<seed.vertices.length))throw new Error('Each seed must have one closed polygonal path of 4–96 segments.');
  if(!seed.vertices.every(p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=maxCoordinate)))throw new Error('Seed coordinates must be finite 3D points within the coordinate budget.');
  const points=path.map(i=>[...seed.vertices[i]]);
  for(let i=1;i<points.length;i++)if(norm(sub(points[i],points[i-1]))<=tolerance)throw new Error('A seed polygon has a degenerate edge.');
  return {points,closed:true};
}
function ball(curve){const points=curve.points.slice(0,-1),center=[0,1,2].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length);return {center,radius:Math.max(...points.map(p=>norm(sub(p,center))))};}
const ballGap=(a,b)=>norm(sub(a.center,b.center))-a.radius-b.radius;
function finiteMinimum(curveA,curveB){let minimum=Infinity;for(let i=1;i<curveA.points.length;i++)for(let j=1;j<curveB.points.length;j++)minimum=Math.min(minimum,segmentDistance(curveA.points[i-1],curveA.points[i],curveB.points[j-1],curveB.points[j]).distance);return minimum;}

/** Recompute local evidence from actual seeds, typed matrices and translations.
 * No design/construction/symmetry label or cached evidence is trusted.
 * Work limits are hard caps; incomplete or unreliable evidence never verifies.
 */
export function verifyThreading(config,options={}){
  const limits={...THREADING_LIMITS,...options},tolerance=options.tolerance??1e-8;
  const result={version:'threading-evidence-v1',valid:false,verified:false,threaded:false,classification:'inconclusive',scope:warningScope,arithmetic:'Floating-point segment-distance and multiple-projection crossing checks; not exact or interval arithmetic.',tolerance,pairs:[],stages:[],coverage:{parentChildPairsTotal:0,parentChildPairsChecked:0,parentChildPairsReliable:0,parentChildComplete:false,seedSimplicityComplete:false,segmentPairWork:0,budgetExhausted:false},siblingClearance:{pairsTotal:0,pairsChecked:0,complete:false,allDisjoint:false,minimumLowerBound:null},limits:Object.fromEntries(Object.keys(THREADING_LIMITS).map(k=>[k,limits[k]])),errors:[],warnings:[warningScope]};
  try{
    if(!(Number.isFinite(tolerance)&&tolerance>=1e-12&&tolerance<=1e-5))throw new Error('Threading tolerance must be between 1e-12 and 1e-5.');
    for(const [key,max]of Object.entries(THREADING_LIMITS))if(!Number.isInteger(limits[key])||limits[key]<0||limits[key]>max)throw new Error(`Invalid bounded threading option: ${key}`);
    if((config?.constructionMode??config?.mode)!=='condensation')throw new Error('Parent-child retained-loop evidence requires condensation mode.');
    if(!Array.isArray(config.components)||!config.components.length||config.components.length>limits.maxTypes||!Array.isArray(config.rules)||!config.rules.length||config.rules.length>limits.maxRules)throw new Error('Type or rule count exceeds the threading evidence budget.');
    const loops=new Map(config.components.map(c=>[c.id,loopOf(c.seed,limits.maxSegments,tolerance,limits.maxCoordinate)]));
    if(loops.size!==config.components.length)throw new Error('Duplicate component types.');
    const reserve=cost=>{if(result.coverage.segmentPairWork+cost>limits.maxTotalSegmentPairs){result.coverage.budgetExhausted=true;return false;}result.coverage.segmentPairWork+=cost;return true;};
    for(const [type,curve]of loops){const n=curve.points.length-1,cost=n*(n-3)/2;if(!reserve(cost))throw new Error('Seed simplicity check exceeded its segment-pair budget.');
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(j!==i+1&&!(i===0&&j===n-1)&&segmentDistance(curve.points[i],curve.points[i+1],curve.points[j],curve.points[j+1]).distance<=tolerance)throw new Error(`Seed ${type} is not a disjoint simple polygon at the stated tolerance.`);
    }
    result.coverage.seedSimplicityComplete=true;
    for(const rule of config.rules){if(!loops.has(rule.from)||!loops.has(rule.to))throw new Error('A rule refers to an unknown seed type.');
      const matrix=rule.matrix??IDENTITY,translation=rule.translation??[0,0,0];
      if(!Array.isArray(matrix)||matrix.length!==9||!matrix.every(Number.isFinite)||!Array.isArray(translation)||translation.length!==3||!translation.every(v=>Number.isFinite(v)&&Math.abs(v)<=limits.maxCoordinate))throw new Error('A rule has invalid affine coefficients or exceeds the coordinate budget.');
      if(!(operatorNorm(matrix)<1)||Math.abs(determinant(matrix))<1e-12)throw new Error('Threading inheritance requires every checked map to be contractive and invertible.');
    }
    const roots=config.initial??config.components.map(c=>({type:c.id}));
    if(!Array.isArray(roots)||!roots.length||roots.length>limits.maxRoots)throw new Error('Initial placements exceed the threading evidence budget.');
    for(const root of roots){const matrix=root.matrix??IDENTITY,translation=root.translation??[0,0,0];
      if(!loops.has(root.type)||!Array.isArray(matrix)||matrix.length!==9||!matrix.every(v=>Number.isFinite(v)&&Math.abs(v)<=limits.maxCoordinate)||!Array.isArray(translation)||translation.length!==3||!translation.every(v=>Number.isFinite(v)&&Math.abs(v)<=limits.maxCoordinate)||Math.abs(determinant(matrix))<1e-12)throw new Error('Initial placements must be bounded, finite and invertible to retain local loop evidence.');
    }
    if(config.components.some(c=>!config.rules.some(r=>r.from===c.id)))throw new Error('Every retained type must have an outgoing recursive rule.');
    result.valid=true;result.coverage.parentChildPairsTotal=config.rules.length;
    const children=new Map(config.components.map(c=>[c.id,[]]));
    for(const rule of config.rules){
      const parent=loops.get(rule.from),child={points:loops.get(rule.to).points.map(p=>applyAffine(rule,p)),closed:true};children.get(rule.from).push({rule,curve:child,ball:ball(child)});
      if(result.pairs.length>=limits.maxParentChildPairs){result.coverage.budgetExhausted=true;continue;}
      const cost=(parent.points.length-1)*(child.points.length-1);if(!reserve(cost))continue;
      const resolution=Math.max(tolerance,64*Number.EPSILON*Math.max(1,...child.points.flat().map(Math.abs)));
      const resolved=child.points.slice(1).every((point,i)=>norm(sub(point,child.points[i]))>resolution);
      const evidence=resolved?linkingNumber(parent,child,{tolerance,maxSegmentPairs:cost}):{value:null,reliable:false,minDistance:null,reason:'Transformed child edges are unresolved at the stated tolerance'},separation=ballGap(ball(parent),ball(child));
      const clearance=evidence.minDistance??evidence.minDistanceLowerBound??(separation>0?separation:null),disjoint=Number.isFinite(clearance)&&clearance>tolerance;
      result.pairs.push({ruleId:rule.id??null,from:rule.from,to:rule.to,linkNumber:evidence.value,reliable:evidence.reliable,disjoint,clearanceLowerBound:clearance,clearanceMethod:evidence.minDistance!==null&&evidence.minDistance!==undefined?'all polygon-segment pairs':evidence.minDistanceLowerBound!==undefined?'separating coordinate plane':'disjoint enclosing balls',boundingBallSeparation:separation,projectionValues:evidence.projectionValues??[],reason:evidence.reason,scope:'One retained parent seed and one immediate child seed in local coordinates'});
    }
    Object.assign(result.coverage,{parentChildPairsChecked:result.pairs.length,parentChildPairsReliable:result.pairs.filter(p=>p.reliable&&p.disjoint).length,parentChildComplete:result.pairs.length===config.rules.length&&result.pairs.every(p=>p.reliable&&p.disjoint)});
    const sibling=result.siblingClearance;let allDisjoint=true,minimum=Infinity;
    for(const siblings of children.values()){
      sibling.pairsTotal+=siblings.length*(siblings.length-1)/2;
      for(let i=0;i<siblings.length;i++)for(let j=i+1;j<siblings.length;j++){
        if(sibling.pairsChecked>=limits.maxSiblingPairs){result.coverage.budgetExhausted=true;continue;}
        const a=siblings[i],b=siblings[j];let gap=ballGap(a.ball,b.ball);
        if(gap<=tolerance){const cost=(a.curve.points.length-1)*(b.curve.points.length-1);if(!reserve(cost))continue;gap=finiteMinimum(a.curve,b.curve);}
        sibling.pairsChecked++;minimum=Math.min(minimum,gap);allDisjoint&&=gap>tolerance;
      }
    }
    Object.assign(sibling,{complete:sibling.pairsChecked===sibling.pairsTotal,allDisjoint:sibling.pairsChecked===sibling.pairsTotal&&allDisjoint,minimumLowerBound:Number.isFinite(minimum)?minimum:null,scope:'Immediate siblings generated by each type, before any descendants are added. Enclosing-ball gaps or complete polygon-segment distances.'});
    result.stages=config.components.map(({id})=>{const pairs=result.pairs.filter(p=>p.from===id);return {type:id,ruleCount:config.rules.filter(r=>r.from===id).length,checked:pairs.length,linked:pairs.filter(p=>p.reliable&&Math.abs(p.linkNumber)===1).length,zero:pairs.filter(p=>p.reliable&&p.linkNumber===0).length,orientationSigns:[...new Set(pairs.filter(p=>p.reliable).map(p=>p.linkNumber))]};});
    result.verified=result.coverage.parentChildComplete;result.threaded=result.verified&&result.pairs.every(p=>Math.abs(p.linkNumber)===1);
    result.classification=!result.verified?'inconclusive':result.threaded?'threaded':result.pairs.every(p=>p.linkNumber===0)?result.pairs.every(p=>p.boundingBallSeparation>tolerance)?'separated-unlinked':'zero-pairwise-linking':'mixed';
    if(result.coverage.budgetExhausted)result.warnings.push('Some requested checks exceeded explicit work limits. Inspect parent-child and sibling coverage separately.');
    if(result.threaded)result.warnings.push('These local pairs repeat under invertible finite address maps. This conditional affine invariance does not certify separation from other branches.');
  }catch(error){result.errors.push(error.message);result.verified=false;result.threaded=false;result.classification='inconclusive';}
  return result;
}
