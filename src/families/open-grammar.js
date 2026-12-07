/** Experimental edge substitution. Every subdivided interval is a real seed edge
 * and receives a freshly aligned child, including when the child has another type.
 * No historical novelty or embedded-link classification is asserted.
 */
import {add,sub,mul,norm,matVec,IDENTITY} from '../engine/math.js';
import {portSimilarity} from '../engine/scaffold.js';
import {cyclicGroup,conjugateMap} from './symmetry.js';
import {packTrails} from './orbit-compiler.js';

const option=(value,label=String(value))=>({value,label});
export const definition={id:'woven-edges',name:'Woven edges',version:'v3',description:'Connected strands divide into short intervals, each carrying the next stage of the structure.',defaults:{motif:'braid',subdivisions:2,stages:3,symmetryOrder:2,openness:.55,roll:24,symmetryMode:'prefer'},controls:[
  {key:'motif',label:'Strand pattern',type:'select',structural:true,options:[option('diamond','Single loop'),option('braid','Twisting strands'),option('double-loop','Joined loop tiers')]},
  {key:'subdivisions',label:'Copies along each edge',type:'select',structural:true,options:[1,2,3].map(n=>option(n))},
  {key:'stages',label:'Different recursive stages',type:'select',structural:true,options:[1,2,3].map(n=>option(n))},
  {key:'symmetryOrder',label:'Repeated strands',type:'select',structural:true,options:[2,3,4].map(n=>option(n))},
  {key:'openness',label:'Strand width',type:'range',min:.3,max:1,step:.01},
  {key:'roll',label:'Child roll',type:'range',min:-80,max:80,step:1},
  {key:'symmetryMode',label:'Symmetry',type:'select',options:[option('prefer','Prefer symmetry'),option('strict','Strict symmetry'),option('unrestricted','Unrestricted')]}
],variants:[
  {name:'Split diamond loops',parameters:{motif:'diamond',subdivisions:2,stages:1,symmetryOrder:3,roll:30}},
  {name:'Three-stage woven strands',parameters:{motif:'braid',subdivisions:2,stages:3,symmetryOrder:2,roll:24}},
  {name:'Joined loop tiers',parameters:{motif:'double-loop',subdivisions:3,stages:2,symmetryOrder:2,roll:-35}}
]};
for(const control of definition.controls)control.default=definition.defaults[control.key];
function parameters(input){const p={...definition.defaults,...input};for(const c of definition.controls){if(c.type==='select'){const choice=c.options.find(o=>String(o.value)===String(p[c.key]));if(!choice)throw new Error(`Invalid ${c.key}`);p[c.key]=choice.value;}else if(!Number.isFinite(p[c.key])||p[c.key]<c.min||p[c.key]>c.max)throw new Error(`Invalid ${c.key}`);}return p;}
const PORTS=[[0,0,-1],[0,0,1]],polar=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];

function stageGeometry(p,stage,group){
  // Different widths, bend angles and tier heights make A/B/C genuinely distinct.
  const width=(.22+.35*p.openness)*[1,.73,1.13][stage],phase=[0,.19,-.13][stage],A=PORTS[0],B=PORTS[1];
  const strand=p.motif==='diamond'?[A,polar(width,phase,.12*stage),B]:p.motif==='braid'?[A,polar(width,phase-.45-.13*stage,-.32+.05*stage),polar(width*.83,phase+.65+.09*stage,.34),B]:[A,polar(width,phase,-.48+.04*stage),[0,0,0],polar(width*.81,phase+.5+.11*stage,.48-.03*stage),B];
  const vertices=PORTS.map(p=>[...p]),edges=[],maps=[],coarseEdges=[];
  const vertex=p=>{const found=vertices.findIndex(v=>norm(sub(v,p))<1e-11);if(found>=0)return found;vertices.push(p);return vertices.length-1;};
  for(let e=1;e<strand.length;e++){
    const U=strand[e-1],V=strand[e];
    for(let part=0;part<p.subdivisions;part++){
      const u=add(U,mul(sub(V,U),part/p.subdivisions)),v=add(U,mul(sub(V,U),(part+1)/p.subdivisions));
      const base=portSimilarity(A,B,u,v,p.roll*Math.PI/180);
      for(let g=0;g<group.length;g++){
        const action=group[g],a=vertex(matVec(action.matrix,u)),b=vertex(matVec(action.matrix,v));
        edges.push([a,b]);maps.push({...conjugateMap(base,action),targetVertices:[a,b],interval:{strand:g,edge:e-1,index:part,count:p.subdivisions}});
        if(part===0)coarseEdges.push({strand:g,edge:e-1,endpoints:[matVec(action.matrix,U),matVec(action.matrix,V)]});
      }
    }
  }
  if(p.symmetryMode==='unrestricted'){
    const moved=vertices.findIndex((v,i)=>i>1&&Math.hypot(v[0],v[1])>.01);
    vertices[moved]=add(vertices[moved],[.047,.023,-.016]);
    // Rebuild every affected interval from its actual endpoints: open mode still
    // uses well-defined joins, but carries no symmetry/connection certificate.
    for(const map of maps){const [a,b]=map.targetVertices;if(a===moved||b===moved){const aligned=portSimilarity(A,B,vertices[a],vertices[b],p.roll*Math.PI/180);map.matrix=aligned.matrix;map.translation=aligned.translation;}}
  }
  return {seed:{type:'graph',vertices,edges:packTrails(vertices.length,edges)},maps,coarseEdges};
}

export function build(input={}){
  const p=parameters(input),group=cyclicGroup(p.symmetryOrder),types=Array.from({length:p.stages},(_,i)=>String.fromCharCode(65+i)),motifs=types.map((_,i)=>stageGeometry(p,i,group));
  const components=motifs.map((m,i)=>({id:types[i],label:`Stage ${types[i]} · ${p.motif}`,ports:[0,1],seed:m.seed}));
  const rules=motifs.flatMap((m,i)=>m.maps.map((map,j)=>({...map,id:`${types[i]}-interval-${j}`,from:types[i],to:types[(i+1)%types.length]})));
  if(rules.length>160)throw new Error('Woven grammar exceeds 160 maps');
  return {constructionMode:'replacement',components,rules,initial:[{type:'A',matrix:[...IDENTITY],translation:[0,0,0]}],stages:types.map((type,i)=>({type,label:`Stage ${type} · ${p.motif}`,familyId:'woven-edges',mapCount:motifs[i].maps.length})),
    ...(p.symmetryMode!=='unrestricted'?{symmetryAction:{kind:'cyclic',axis:[0,0,1],order:group.length,group},connections:{construction:'subdivided endpoint-aligned edge replacement',ports:PORTS,proofScope:'Every stored child endpoint is checked against an actual subdivided graph edge. Ideal endpoint identities give coupled connected graph approximants; floating coefficients are not an exact certificate.'}}:{}),
    construction:{mechanism:'subdivided-edge-replacement',parameters:p,sourcePorts:PORTS,intervalCountPerEdge:p.subdivisions,stagePeriod:p.stages,coarseEdges:motifs.map((m,i)=>({type:types[i],edges:m.coarseEdges})),symmetryClaim:p.symmetryMode!=='unrestricted'?'complete cyclic conjugacy orbits':'none'},
    presentation:{kind:'curves',depth:2,generations:'last',thickness:.022,palette:'component'},
    notes:[`Each old edge is split into ${p.subdivisions} intervals. A smaller complete stage joins the two endpoints of each interval.`,types.length>1?`${types.join(' → ')} → A: every generation changes stage, with no self-stage shortcuts.`:'One connected stage replaces its own edges.','The seed is a finite connected graph. Closure of a displayed path does not by itself classify loops or linking in the infinite replacement limit.',p.symmetryMode==='unrestricted'?'One graph joint is displaced and its incident child maps are recomputed. No symmetry or connection certificate is stored.':'Rotated intervals form complete cyclic orbits; independent checks test the stored seeds, maps and initial placement.','An experimental combination of established substitution principles; no historical novelty claim.']};
}
