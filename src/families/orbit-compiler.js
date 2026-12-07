/** Complete cyclic orbits of polygonal motifs with shared axial ports.
 * f(A)=U,f(B)=V; conjugating by G preserves this because GA=A and GB=B.
 * Alternation uses identical ordered source ports for both genuinely different seeds.
 * Stored coefficients evaluate these ideal identities in ordinary floating arithmetic.
 */
import {IDENTITY,add,sub,mul,norm,matVec,rotation,matMul,scaleMatrix} from '../engine/math.js';
import {portSimilarity} from '../engine/scaffold.js';
import {cyclicGroup,conjugateMap} from './symmetry.js';
const TAU=2*Math.PI,rad=d=>d*Math.PI/180;
const PORTS=[[0,0,-1],[0,0,1]];
const polar=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
const mapNear=(a,b)=>Math.max(...a.matrix.map((v,i)=>Math.abs(v-b.matrix[i])),norm(sub(a.translation,b.translation)))<1e-12;

/** Pack every undirected edge exactly once; no smoothing or extra connector segments. */
export function packTrails(vertexCount,edges){
  const adj=Array.from({length:vertexCount+1},()=>[]),aug=edges.map(e=>[...e]),ghost=vertexCount;
  for(const [i,[a,b]] of aug.entries()){adj[a].push(i);adj[b].push(i);}
  const odd=adj.slice(0,vertexCount).flatMap((a,i)=>a.length%2?[i]:[]);
  for(const v of odd){const i=aug.length;aug.push([ghost,v]);adj[ghost].push(i);adj[v].push(i);}
  const used=new Set(),paths=[];
  while(used.size<aug.length){let start=odd.length&&adj[ghost].some(i=>!used.has(i))?ghost:adj.findIndex(a=>a.some(i=>!used.has(i)));const stack=[start],circuit=[];
    while(stack.length){const v=stack.at(-1);while(adj[v].length&&used.has(adj[v].at(-1)))adj[v].pop();if(!adj[v].length)circuit.push(stack.pop());else{const i=adj[v].pop();used.add(i);const [a,b]=aug[i];stack.push(a===v?b:a);}}
    let path=[];for(const v of circuit.reverse()){if(v===ghost){if(path.length>1)paths.push(path);path=[];}else path.push(v);}if(path.length>1)paths.push(path);
  }
  return paths;
}

function geometry(order,roll){
  const group=cyclicGroup(order),vertices=PORTS.map(p=>[...p]),edges=[],rules=[],explicitPaths=[];
  const vertex=p=>{const found=vertices.findIndex(v=>norm(sub(v,p))<1e-11);if(found>=0)return found;vertices.push(p);return vertices.length-1;};
  function orbit(U,V,{child=true,twist=roll}={}){
    const base=portSimilarity(PORTS[0],PORTS[1],U,V,twist);
    if(child&&!(base.scale>0&&base.scale<.98))throw new Error(`Motif edge fails contraction: ${base.scale}`);
    const orbitMaps=[];
    for(const g of group){const map=conjugateMap(base,g);if(orbitMaps.some(m=>mapNear(m,map)))continue;orbitMaps.push(map);const a=vertex(matVec(g.matrix,U)),b=vertex(matVec(g.matrix,V));edges.push([a,b]);if(child)rules.push({...map,targetVertices:[a,b]});}
  }
  function closedOrbit(points){for(const g of group){const path=points.map(p=>vertex(matVec(g.matrix,p)));path.push(path[0]);explicitPaths.push(path);}}
  function ring(r,z,phase=0){const step=TAU/order;if(order===2){orbit(polar(r,phase,z),polar(r,phase+step/2,z));orbit(polar(r,phase+step/2,z),polar(r,phase+step,z));}else orbit(polar(r,phase,z),polar(r,phase+step,z));}
  function finish(){const paths=packTrails(vertices.length,edges);return {seed:{type:'graph',vertices,edges:[...paths,...explicitPaths]},ports:[0,1],rules,group};}
  return {orbit,closedOrbit,ring,finish};
}

export function compileOrbitMotif(id,p,{stage=0}={}){
  const n=Number(p.symmetryOrder),roll=rad(p.twist??0),q=stage?.81:1,r=(.34+.43*p.openness)*q,phase=stage?Math.PI/(3*n):0;
  const g=geometry(n,roll),A=PORTS[0],B=PORTS[1],P=polar(r,phase,0);
  if(id==='necklaces'){
    const R=r*(p.spacing??1),mid=polar(R,phase,0);g.orbit(A,mid);g.orbit(mid,B);g.ring(R,0,phase);
  }else if(id==='crowns'){
    const lower=polar(r,phase,-.12),upper=polar(.68*r,phase+Math.PI/n,.22+.2*(p.height??.6));
    g.orbit(A,lower);g.orbit(lower,upper);g.orbit(upper,polar(r,phase+TAU/n,-.12));g.orbit(upper,B);
    // Complete cross-pole joins make all vertices even-degree, so the exact graph
    // packs into one Euler trail instead of multiplying render curves per child.
    g.orbit(A,upper);g.orbit(lower,B);
  }else if(id==='braids'){
    const steps=4,weave=(p.weave??1)+(stage?.25:0),points=[A];
    for(let k=1;k<steps;k++){const t=k/steps;points.push(polar(r*Math.sin(Math.PI*t),phase+TAU*weave*(t-.5),-1+2*t));}points.push(B);
    for(let i=1;i<points.length;i++)g.orbit(points[i-1],points[i]);
  }else if(id==='cages'){
    const h=.35*(p.height??1),bottom=polar(r,phase,-h),top=polar(r,phase+(stage?.4:0)*Math.PI/n,h);
    g.orbit(A,bottom);g.orbit(bottom,top);g.orbit(top,B);g.ring(r,-h,phase);g.ring(r,h,phase+(stage?.4:0)*Math.PI/n);
    if(p.connections==='crossed')g.orbit(bottom,polar(r,phase+TAU/n+(stage?.4:0)*Math.PI/n,h));
  }else if(id==='networks'){
    const spine=[A,[0,0,-.5],[0,0,0],[0,0,.5],B];for(let i=1;i<spine.length;i++)g.orbit(spine[i-1],spine[i]);
    const high=polar(r*1.2,phase+.28,.35),low=polar(r*1.2,phase-.28,-.35);
    g.orbit([0,0,0],P);g.orbit(P,high);g.orbit(P,low);g.orbit(high,low);g.orbit([0,0,-.5],P);
    if(p.connections==='bridged')g.ring(r,0,phase);
  }else if(id==='links'){
    g.orbit(A,P);g.orbit(P,B);const radius=(.105+.075*p.openness)*(stage?.8:1),samples=16;
    const circle1=Array.from({length:samples},(_,i)=>add(P,[radius*Math.cos(TAU*i/samples),radius*Math.sin(TAU*i/samples),0]));
    const circle2=Array.from({length:samples},(_,i)=>add(P,[radius+radius*Math.cos(TAU*i/samples),0,radius*Math.sin(TAU*i/samples)]));
    g.closedOrbit(circle1);g.closedOrbit(circle2);g.orbit(P,circle1[0],{child:false});
  }else if(id==='sculptures'){
    g.orbit(A,P);g.orbit(P,B);const built=g.finish(),scale=.54-.075*p.openness;
    const base={matrix:matMul(scaleMatrix(scale),rotation('y',rad(26+(p.twist??0)))),translation:[.88,0,.22*(p.height??1)]};
    built.rules=built.group.map(g=>conjugateMap(base,g));return {...built,portAligned:false};
  }else throw new Error(`Unknown cyclic motif: ${id}`);
  return {...g.finish(),portAligned:true};
}

export function compileSymmetricFamily(id,p){
  const motifFamily={necklace:'necklaces',crown:'crowns',braid:'braids',cage:'cages',network:'networks',link:'links'};
  const alternating=id==='alternating',stageIds=alternating?[motifFamily[p.motifA],motifFamily[p.motifB]]:[id];
  const motifs=stageIds.map((family,i)=>compileOrbitMotif(family,p,{stage:i})),types=motifs.map((_,i)=>String.fromCharCode(65+i));
  const components=motifs.map((m,i)=>({id:types[i],label:alternating?`${types[i]} · ${stageIds[i]}`:id,seed:m.seed,...(m.portAligned?{ports:m.ports}:{})}));
  const rules=motifs.flatMap((m,i)=>m.rules.map((rule,j)=>({...rule,id:`${types[i]}-${j}`,from:types[i],to:types[alternating?1-i:i]})));
  return {constructionMode:alternating||id==='links'?'condensation':'replacement',components,rules,initial:[{type:'A'}],symmetryAction:{kind:'cyclic',axis:[0,0,1],order:Number(p.symmetryOrder),group:motifs[0].group},stages:types.map((type,i)=>({type,label:alternating?`Stage ${type} · ${stageIds[i]}`:id,familyId:stageIds[i],mapCount:motifs[i].rules.length})),connections:{construction:motifs.every(m=>m.portAligned)?'complete cyclic port orbits':'complete cyclic similarity orbits',ports:PORTS,idealFormula:'Each edge orbit uses G f G^-1. All group rotations fix the ordered axial ports; port-aligned f sends the child ports to its parent edge endpoints.',proofScope:'Symmetry follows algebraically for ideal formulas. Stored matrices and seeds receive independent floating-point residual checks; this is not an interval certificate.'},notes:[`Complete C${p.symmetryOrder} orbits preserve the entire typed rule set, seed geometry and initial placement.`,alternating?'Every A rule produces B and every B rule produces A. Both stages use the same ordered ports and complete placement orbits.':'The complete motif repeats under its explicit affine rules.','Finite seed connections and visible openings do not classify the limit topology or establish historical novelty.',...(id==='links'||stageIds.includes('links')?['Polygonal Hopf pairs are retained inside the connected seed. Linking between different copies and the whole recursive set is not classified.']:[])]};
}
