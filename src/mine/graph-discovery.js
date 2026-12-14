import {layouts,makeGraph,layoutInfo} from '../families/hopf-geometry.js';
import {latticeCode,decodeLattice,encodeLattice,describeLinks} from '../families/loom-lattice.js';
import {graphVector,measureGraph} from '../families/hopf-metrics.js';
import {createLoom} from '../families/hopf-loom.js';

const pick=(list,rng)=>list[Math.floor(rng()*list.length)];
const between=(a,b,rng)=>a+Math.floor(rng()*(b-a+1));

// An exact comparison of embedded off-axis edge sets. Ignore end padding,
// axis reversal, quarter turns and mirrors. Deliberately coarser than the
// recipe key: handedness and child orientations are still editable later.
export function latticeKey({edges}){
  const cells=edges.filter(({a,b})=>a[1]||a[2]||b[1]||b[2]);
  const xs=cells.flatMap(e=>[e.a[0],e.b[0]]);
  const left=Math.min(...xs),right=Math.max(...xs);
  let best;
  for(const reverse of [false,true])for(const swap of [false,true])
    for(const s of [1,-1])for(const t of [1,-1]){
      // All centred transverse coordinates and the x-range fit in base 32.
      const index=([x,y,z])=>((reverse?right-x:x-left)*32+16+s*(swap?z:y))*32+16+t*(swap?y:z);
      const codes=cells.map(({a,b})=>{
        const u=index(a),v=index(b);
        return Math.min(u,v)*2048+Math.abs(u-v);
      });
      const key=codes.sort((a,b)=>a-b).join('.');
      if(best===undefined||key<best)best=key;
    }
  return best;
}

export function profileGraph(id){
  const graph=makeGraph(id);
  const m=measureGraph(graph),links=describeLinks(graph);
  const transverse=graph.edges.reduce((r,{a,b})=>Math.max(r,Math.hypot(a[1],a[2]),Math.hypot(b[1],b[2])),0);
  const signature=[m.cycles,m.junctions,m.maxDegree,m.linkedPairs,links.counts.slice().sort().join('.'),
    +links.connected,+links.disjoint,m.cuts-m.portBridges].join('/');
  const vector=[...graphVector(m),m.maxDegree/6,Math.min(1,m.junctions/16),
    +links.connected,+links.disjoint,Math.min(1,Math.max(...links.counts)/4),2*transverse/m.span];
  return {id,order:graph.order,key:latticeKey(graph),signature,vector,m,links,frames:graph.loops.length};
}
export function wiringDistance(a,b){
  let sum=0;
  for(let i=0;i<a.vector.length;i++)sum+=(a.vector[i]-b.vector[i])**2;
  return Math.sqrt(sum/a.vector.length);
}

// Construct a link instead of hoping for a crossing in a projection. In
// their line of intersection the rectangles' two intervals interleave.
// In the other two directions the plane of each cuts inside the other.
export function threadFrame(box,rng){
  const axes=[0,2,4],normal=axes.find(i=>box[i]===box[i+1]);
  const line=pick(axes.filter(i=>i!==normal),rng),through=6-line-normal;
  const n=box[normal];
  const ends=[box[line]-1,box[line+1]+1].filter(x=>Math.abs(x)<=4);
  if(Math.abs(n)===4||!ends.length)return null;
  const fixed=between(box[through]+1,box[through+1]-1,rng);
  const inside=between(box[line]+1,box[line+1]-1,rng);
  const sign=pick(ends,rng)<inside?-1:1;
  const outside=sign<0?Math.max(-4,box[line]-pick([1,1,1,2],rng)):Math.min(4,box[line+1]+pick([1,1,1,2],rng));
  const out=[];
  out[normal]=Math.max(-4,n-pick([1,1,1,2,3],rng));
  out[normal+1]=Math.min(4,n+pick([1,1,1,2,3],rng));
  out[through]=out[through+1]=fixed;
  out[line]=Math.min(outside,inside);
  out[line+1]=Math.max(outside,inside);
  return out;
}

function firstFrame(rng){
  const a=pick([1,1,2,2,3],rng),b=pick([1,1,2,2,3],rng);
  const v=pick([0,0,0,1,1,-1],rng),offset=pick([0,0,1,-1],rng);
  if(rng()<.27)return [offset,offset,-a,b,-b,a];
  return [-a,b,offset-1,offset+pick([1,1,2],rng),v,v];
}

// Grow a spanning tree of linked frames. Incidental additional links are
// kept and counted. A closing link can turn the tree into a ring or a web.
export function growFrames(rng,order,initial){
  const boxes=[initial??firstFrame(rng)];
  const length=pick(order===4?[2,2,2,3]:order===2?[2,2,3,3,4]:[2,3,3,4,4],rng);
  for(let i=1;i<length;i++){
    const next=threadFrame(pick(boxes,rng),rng);
    if(!next||boxes.some(b=>b.join()===next.join()))return null;
    boxes.push(next);
  }
  return encodeLattice(order,boxes);
}

// Enumerate a small, fixed comparison region in addition to seeded growth.
// Each XY frame is paired with a perpendicular XZ frame. In doubled copies
// off the axis this can yield four disjoint frames in a closed link cycle.
export function* crossedFrames(){
  for(const order of [1,2,4])for(const a of [-3,-2,-1])for(const b of [0,1,2]){
    if(b-a<2)continue;
    for(let c=a+1;c<b;c++)for(let d=b+1;d<=3;d++){
      for(const h of [1,2])for(const w of [1,2])for(let y=0;y<h;y++)for(let z=0;z<w;z++)
        yield encodeLattice(order,[[a,b,-h,h,z,z],[c,d,y,y,-w,w]]);
    }
  }
}

export function candidate(id){
  if(!id)return null;
  try{return profileGraph(id);}
  catch(error){
    // Exceeding the geometric budget is a normal outcome. All other errors
    // indicate a broken construction and must surface during a campaign.
    if(error.message==='Lattice recipe exceeds the 80-edge base limit')return null;
    throw error;
  }
}

export function graphArchive(layoutIds=[]){
  const refs=[],keys=new Set(),profiles=new Set();
  function remember(g){
    if(keys.has(g.key))return;
    refs.push(g);keys.add(g.key);profiles.add(g.signature);
  }
  for(const id of new Set([...layouts.map(l=>l.id),...layoutIds]))remember(profileGraph(id));
  return {refs,keys,profiles,remember};
}

export function compareToArchive(g,archive){
  let distance=Infinity,nearest=null;
  for(const ref of archive.refs){
    const d=wiringDistance(g,ref);
    if(d<distance){distance=d;nearest=ref.id;}
  }
  return {distance,nearest,newProfile:!archive.profiles.has(g.signature)};
}

// A local tournament supplements the outer archive-based parent selection.
// Hold rotation fixed so a different roll alone can never win a graph slot.
export function createGraphSearch(records){
  const prior=records.flatMap(r=>r.metrics?.loom?.stages.map(s=>s.id)??[]);
  const archive=graphArchive(prior);
  const stats={proposals:0,tooLarge:0,repeated:0,invalidGrowth:0,scored:0};
  function propose(parent,rng,id,mode,selection='novelty'){
    const p=parent.config.design.parameters;
    const guided=mode==='strict'||(mode==='prefer'&&rng()<.9);
    const order=pick(guided?[2,4]:[1,1,1,2,4],rng);
    const inherited=latticeCode(p.layout)?decodeLattice(p.layout).boxes:null;
    let best=null;
    const tried=new Set();
    for(let i=0,scored=0;i<64&&scored<5;i++){
      stats.proposals++;
      const initial=inherited&&i<10&&rng()<.65?pick(inherited,rng):null;
      const proposal=growFrames(rng,order,initial);
      if(!proposal){stats.invalidGrowth++;continue;}
      const g=candidate(proposal);
      if(!g){stats.tooLarge++;continue;}
      if(archive.keys.has(g.key)||tried.has(g.key)){stats.repeated++;continue;}
      tried.add(g.key);scored++;stats.scored++;
      const match=compareToArchive(g,archive);
      // A small parsimony penalty breaks near ties in favour of shorter rules.
      const score=match.distance+(match.newProfile ? .045 : 0)-g.m.edges*.00055;
      // The random control keeps the first fresh draw at the same budget.
      if(!best||(selection!=='random'&&score>best.score+1e-12))best={g,match,score,initial};
    }
    if(!best)throw Error('Could not find a fresh layout within the graph search budget');
    const {g,match,initial}=best;
    const config=createLoom({layout:g.id,roll:p.roll,pattern:p.pattern});
    config.id=id;
    const changes=Object.keys(p).filter(k=>p[k]!==config.parameters[k]).map(key=>({key,before:p[key],after:config.parameters[key],structural:true}));
    const graphSearch={order,nearest:match.nearest,distance:match.distance,newProfile:match.newProfile,
      frames:g.frames,kind:g.links.kind,disjoint:g.links.disjoint,inheritedFrame:initial??null};
    config.lastMutation={parent:parent.id,operations:['grow-lattice'],familyId:config.family,familyVersion:'v4',changes,graphSearch};
    return {config,kind:'grow-lattice',branch:guided?'symmetry-preserving':mode==='prefer'?'deliberate-unrestricted':'unrestricted',
      remember:()=>archive.remember(g)};
  }
  return {propose,stats};
}
