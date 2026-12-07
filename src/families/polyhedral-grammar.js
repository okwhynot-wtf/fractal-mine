/** Retained, rotated polygonal chambers with non-axial attachment sites.
 * These are condensation equations, not a claim to a new topological fractal.
 */
import {IDENTITY,add,sub,mul,norm,normalize,matVec,matMul,determinant,rotation,scaleMatrix} from '../engine/math.js';
import {packTrails} from './orbit-compiler.js';
export {verifyPolyhedralAttachments} from './attachment-witness.js';
const option=(value,label=String(value))=>({value,label});
export const definition={id:'polyhedral-ports',name:'Polyhedral chambers',version:'v3',description:'Rotated chambers grow from vertices, edge centres or faces of a connected spatial frame.',defaults:{solid:'tetrahedral',attachment:'vertex',chamber:'frame',scale:.28,roll:35,symmetryMode:'prefer'},controls:[
  {key:'solid',label:'Spatial arrangement',type:'select',structural:true,options:[option('tetrahedral','Tetrahedral · 12 rotations'),option('octahedral','Octahedral · 24 rotations')]},
  {key:'attachment',label:'Child attachment sites',type:'select',structural:true,options:[option('vertex','Vertices'),option('edge','Edge centres'),option('face','Face centres')]},
  {key:'chamber',label:'Chamber frame',type:'select',structural:true,options:[option('frame','One frame'),option('nested','Nested connected frames')]},
  {key:'scale',label:'Child size',type:'range',min:.18,max:.42,step:.01},
  {key:'roll',label:'Radial child rotation',type:'range',min:-75,max:75,step:1},
  {key:'symmetryMode',label:'Symmetry',type:'select',options:[option('prefer','Prefer symmetry'),option('strict','Strict symmetry'),option('unrestricted','Unrestricted')]}
],variants:[
  {name:'Tetrahedral vertex chambers',parameters:{solid:'tetrahedral',attachment:'vertex',chamber:'frame',scale:.28,roll:35}},
  {name:'Octahedral edge chambers',parameters:{solid:'octahedral',attachment:'edge',chamber:'frame',scale:.24,roll:-28}},
  {name:'Nested face chambers',parameters:{solid:'octahedral',attachment:'face',chamber:'nested',scale:.32,roll:48}}
]};
for(const control of definition.controls)control.default=definition.defaults[control.key];
function parameters(input){const p={...definition.defaults,...input};for(const c of definition.controls){if(c.type==='select'){const choice=c.options.find(o=>String(o.value)===String(p[c.key]));if(!choice)throw new Error(`Invalid ${c.key}`);p[c.key]=choice.value;}else if(!Number.isFinite(p[c.key])||p[c.key]<c.min||p[c.key]>c.max)throw new Error(`Invalid ${c.key}`);}return p;}
const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
export function polyhedralGroup(solid='tetrahedral'){
  if(!['tetrahedral','octahedral'].includes(solid))throw new Error('Unknown polyhedral group');
  const tetra=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]],group=[];
  for(const permutation of permutations)for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1]){
    const matrix=Array(9).fill(0);[a,b,c].forEach((sign,i)=>matrix[3*i+permutation[i]]=sign);
    if(determinant(matrix)!==1)continue;
    if(solid==='tetrahedral'&&!tetra.every(v=>tetra.some(w=>norm(sub(matVec(matrix,v),w))<1e-12)))continue;
    group.push({matrix});
  }
  return group;
}

function chamberGraph(p){
  const outer=p.solid==='tetrahedral'?[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(normalize):[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  let distance=Infinity;for(let i=0;i<outer.length;i++)for(let j=i+1;j<outer.length;j++)distance=Math.min(distance,norm(sub(outer[i],outer[j])));
  const baseEdges=[];for(let i=0;i<outer.length;i++)for(let j=i+1;j<outer.length;j++)if(Math.abs(norm(sub(outer[i],outer[j]))-distance)<1e-10)baseEdges.push([i,j]);
  const adjacent=(a,b)=>baseEdges.some(e=>e.includes(a)&&e.includes(b)),faces=[];
  for(let a=0;a<outer.length;a++)for(let b=a+1;b<outer.length;b++)for(let c=b+1;c<outer.length;c++)if(adjacent(a,b)&&adjacent(a,c)&&adjacent(b,c))faces.push([a,b,c]);
  const vertices=[[0,0,0],...outer],edges=[],sites=[],seen=new Set();
  const vertex=p=>{const found=vertices.findIndex(v=>norm(sub(v,p))<1e-11);if(found>=0)return found;vertices.push(p);return vertices.length-1;};
  const edge=(a,b)=>{const key=[Math.min(a,b),Math.max(a,b)].join(',');if(a!==b&&!seen.has(key)){seen.add(key);edges.push([a,b]);}};
  for(const [a,b]of baseEdges){if(p.attachment==='edge'){const middle=vertex(mul(add(outer[a],outer[b]),.5));edge(a+1,middle);edge(middle,b+1);edge(0,middle);sites.push(middle);}else edge(a+1,b+1);}
  if(p.attachment==='vertex')for(let i=1;i<=outer.length;i++){edge(0,i);sites.push(i);}
  if(p.attachment==='face')for(const face of faces){const center=vertex(mul(face.reduce((s,i)=>add(s,outer[i]),[0,0,0]),1/3));for(const i of face)edge(center,i+1);edge(0,center);sites.push(center);}
  if(p.chamber==='nested'){
    const inner=outer.map(v=>vertex(mul(v,.52)));for(const[a,b]of baseEdges)edge(inner[a],inner[b]);for(let i=0;i<outer.length;i++)edge(i+1,inner[i]);
  }
  return {seed:{type:'graph',vertices,edges:packTrails(vertices.length,edges)},sites};
}

export function build(input={}){
  const p=parameters(input),group=polyhedralGroup(p.solid),graph=chamberGraph(p);
  const rules=graph.sites.map((site,i)=>({id:`chamber-${i}`,from:'A',to:'A',matrix:matMul(scaleMatrix(p.scale),rotation(graph.seed.vertices[site],p.roll*Math.PI/180)),translation:[...graph.seed.vertices[site]],attachment:{childVertex:0,parentVertex:site}}));
  if(p.symmetryMode==='unrestricted'){
    rules[0].translation=add(rules[0].translation,[.061,-.037,.023]);
    for(const rule of rules)delete rule.attachment;
  }
  return {constructionMode:'condensation',components:[{id:'A',label:`${p.solid} ${p.chamber} chamber`,seed:graph.seed}],rules,initial:[{type:'A',matrix:[...IDENTITY],translation:[0,0,0]}],stages:[{type:'A',label:'Retained chamber',familyId:'polyhedral-ports',mapCount:rules.length}],
    ...(p.symmetryMode!=='unrestricted'?{symmetryAction:{kind:p.solid,order:group.length,group},connections:{construction:'single-vertex retained chamber attachments',witness:'verifyPolyhedralAttachments',proofScope:'Each child origin is an actual seed vertex and lands on a parent seed vertex. With connected retained seeds, the finite retained unions are connected. Stored identities receive numerical residual checks.'}}:{}),
    construction:{mechanism:'polyhedral-retained-chambers',parameters:p,group:p.solid==='tetrahedral'?'T12':'O24',attachment:p.attachment,attachmentSites:graph.sites.map(i=>[...graph.seed.vertices[i]]),childAnchor:[0,0,0],symmetryClaim:p.symmetryMode!=='unrestricted'?'complete proper polyhedral conjugacy action':'none'},
    presentation:{kind:'curves',depth:2,generations:'all',thickness:.017,palette:'generation'},
    notes:[`The ${p.chamber==='nested'?'two connected':'connected'} polygonal frame remains at every scale; smaller rotated frames grow at its ${p.attachment} sites.`,`The ${group.length} proper rotations preserve the ideal frame and map set when symmetry is requested. There are ${rules.length} spatial child sites, without a common two-port axis.`,p.symmetryMode==='unrestricted'?'One child is displaced from its attachment and all symmetry/attachment claims are removed.':'Each child contains its origin, which is placed on an explicit parent vertex; an independent witness checks every attachment.','Openings and overlapping lines in a finite drawing do not establish tunnels, links or the topology of the infinite set.','This combines retained graph chambers with polyhedral group orbits; it is not an attribution to the source necklace/Sixfold formulas or a historical novelty claim.']};
}
