import {matMul,rotation} from '../../engine/math.js';
import {patterns} from './catalogue.js';

import {I,C,O,frames,map,compose} from './similarities.js';
export {apply,compose} from './similarities.js';
export function wheel(n,r){
  const rim=Array.from({length:n},(_,i)=>[.5,r*Math.cos(2*Math.PI*i/n),r*Math.sin(2*Math.PI*i/n)]);
  const maps=[map(O,.5),map(C,.5)];
  for(let i=0;i<2*n;i++){
    const a=i<n?C:rim[i-n],b=i<n?rim[i]:rim[(i+1)%n];
    const dy=b[1]-a[1],dz=b[2]-a[2],s=Math.hypot(dy,dz),y=dy/s,z=dz/s;
    // Columns are d, the spine axis, and d cross the spine axis.
    maps.push(map(a,n===6?r:s,[0,1,0,y,0,z,z,0,-y],i));
  }
  return maps;
}

export function loom(m){
  const edges=[],center=[m/2,0,0];
  function line(a,b,group){
    const axis=a.findIndex((x,i)=>x!==b[i]);
    if(a[axis]>b[axis])[a,b]=[b,a];
    for(let x=a[axis];x<b[axis];x++){
      const start=[...a];start[axis]=x;
      edges.push({start,axis,group});
    }
  }
  line(O,[m,0,0],0);
  line(center,[m/2,0,1],1);
  let ring=[[-2,-1,0],[2,-1,0],[2,1,0],[-2,1,0]];
  for(let j=0;j<3;j++){
    const points=ring.map(p=>p.map((x,i)=>x+center[i]));
    points.forEach((p,i)=>line(p,points[(i+1)%4],j+2));
    ring=ring.map(([x,y,z])=>[z,x,y]);
  }
  edges.sort((a,b)=>a.start[0]-b.start[0]||a.start[1]-b.start[1]||a.start[2]-b.start[2]||b.axis-a.axis);
  return edges.map(({start,axis,group})=>map(start.map(x=>x/m),1/m,frames[axis],-1,group));
}
// Rotate the child frame about its own spine. Both attachment points stay fixed.
function rolled(rows,degrees,include){
  if(!degrees)return rows;
  const R=rotation([1,0,0],degrees*Math.PI/180);
  return rows.map(m=>include(m)?{...m,Q:matMul(m.Q,R)}:m);
}
export function mapsFor({kind,params}){
  if(kind==='borromean')return rolled(loom(params.span),params.roll,m=>m.group>=2);
  if(kind==='compass')return rolled(wheel(params.spokes,params.radius/1000),params.roll,m=>m.edge>=0);
  const {edges}=patterns[params.pattern-1],inner=loom(10);
  return rolled(wheel(6,5/21),params.roll,m=>edges.includes(m.edge)).flatMap(m=>edges.includes(m.edge)?inner.map(sub=>compose(m,sub)):[m]);
}
function include(m,kind,p){
  if(p.part==='all')return true;
  const {edge,group}=m;
  if(kind==='compass')return p.part==='axis'?edge<0:p.part==='rim'?edge>=p.spokes:edge>=0&&edge<p.spokes;
  if(p.part==='single')return edge===patterns[p.pattern-1].edges[0];
  if(p.part==='rings')return group>=2;
  if(p.part==='frame')return group<2;
  if(p.part==='pair')return group===2||group===3;
  return group===['','','gold','teal','purple'].indexOf(p.part);
}
const palette=[[.46,.65,.79],[1,.94,.74],[1,.65,.24],[.2,.94,.85],[.75,.57,1]];
function colour(m,kind,p){
  if(kind==='compass')return m.edge<0?[.63,.73,.76]:m.edge<p.spokes?palette[2]:palette[3];
  return palette[m.group];
}
export function laceLines(data){
  const {kind,params:p}=data,maps=mapsFor(data),outer=maps.filter(m=>include(m,kind,p));
  const segments=outer.length*maps.length**(p.depth-1);
  const positions=new Float32Array(6*segments),colors=new Float32Array(6*segments);
  let offset=0;
  function add(m,depth,rgb){
    if(depth>1){
      for(const child of maps){
        const ink=rgb===palette[0]&&child.group>=2?palette[child.group]:rgb;
        add(compose(m,child),depth-1,ink);
      }
    }else{
      for(let k=0;k<3;k++){
        positions[offset+k]=m.t[k]-C[k];
        positions[offset+k+3]=positions[offset+k]+m.r*m.Q[3*k];
        colors[offset+k]=colors[offset+k+3]=rgb[k];
      }
      offset+=6;
    }
  }
  for(const m of outer)add(m,p.depth,colour(m,kind,p));
  // The film uses the 31st map in the rim configuration, a gold edge.
  const route=kind==='compass'?maps[2]:kind==='sixfold'?maps[2+patterns[p.pattern-1].edges[0]+22]:maps.find(m=>m.group===2);
  return {positions,colors,segments,route,maps};
}
