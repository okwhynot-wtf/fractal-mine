// A compact layout is its geometry. No session registry or random stream is
// needed to reconstruct it. Six digits describe the low and high coordinates
// in x,y,z order with 4 added to each coordinate. v1 has 2–4 generating frames.
export const latticeCode = id => typeof id==='string' && /^g1[124]_(?:[0-8]{6}){2,4}$/.test(id);

function valid(box){
  if(!Array.isArray(box)||box.length!==6||!box.every(x=>Number.isInteger(x)&&Math.abs(x)<=4))return false;
  const d=[0,2,4].map(i=>box[i+1]-box[i]);
  return d.filter(n=>n===0).length===1&&d.filter(n=>n>=2).length===2;
}
export function encodeLattice(order,boxes){
  if(![1,2,4].includes(order)||boxes.length<2||boxes.length>4||!boxes.every(valid))throw Error('Invalid lattice frame');
  const codes=boxes.map(box=>box.map(x=>x+4).join('')).sort();
  if(new Set(codes).size!==codes.length)throw Error('Duplicate frame');
  return 'g1'+order+'_'+codes.join('');
}
export function decodeLattice(id){
  if(!latticeCode(id))throw Error('Invalid lattice recipe');
  const boxes=id.slice(4).match(/.{6}/g).map(s=>Array.from(s,c=>Number(c)-4)),order=Number(id[2]);
  if(encodeLattice(order,boxes)!==id)throw Error('Noncanonical lattice recipe');
  return {order,boxes};
}
export function corners(box){
  const p=[box[0],box[2],box[4]],q=[box[1],box[3],box[5]];
  const i=p.findIndex((x,k)=>x!==q[k]);
  const a=p.slice(),b=q.slice();
  a[i]=q[i];b[i]=p[i];
  return [p,a,q,b];
}

// Attach a frame to the axis using the closest integer boundary point.
// Break ties towards the midpoint and then by corner order. Rotations of
// the complete path are taken afterwards, including on symmetric frames.
function spoke(loop){
  let best=Infinity,anchor;
  for(const [i,a] of loop.entries()){
    const b=loop[(i+1)%4];
    const p=a.map((x,j)=>Math.max(Math.min(x,b[j]),Math.min(0,Math.max(x,b[j]))));
    const [x,y,z]=p,cost=10*(Math.abs(y)+Math.abs(z))+Math.abs(x);
    if(cost<best){best=cost;anchor=p;}
  }
  const [x,y,z]=anchor;
  return [[x,0,0],...(y?[[x,y,0]]:[]),...(z?[anchor]:[])];
}
export function latticeParts(id){
  const {order,boxes}=decodeLattice(id);
  const rectangles=boxes.map(corners);
  return {order,rectangles,connectors:rectangles.map(spoke).filter(path=>path.length>1)};
}

// Test intersections of frame boundaries, including contacts along an edge.
// All segments lie on the integer grid, so any contact has an integer witness.
export function disjointFrames(loops){
  const occupied=new Set();
  for(const loop of loops){
    for(let i=1;i<loop.length;i++){
      const a=loop[i-1],b=loop[i],k=a.findIndex((v,j)=>v!==b[j]);
      const p=a.slice(),step=Math.sign(b[k]-a[k]);
      for(;p[k]!==b[k];p[k]+=step){
        const key=p.join();
        if(occupied.has(key))return false;
        occupied.add(key);
      }
    }
  }
  return true;
}

export function describeLinks({loops,pairs}){
  const counts=loops.map(()=>0);
  for(const [a,b] of pairs){counts[a]++;counts[b]++;}
  const disjoint=disjointFrames(loops);
  const max=Math.max(...counts);
  const seen=new Set([0]);
  for(const i of seen)for(const [a,b] of pairs){
    if(i===a)seen.add(b);
    if(i===b)seen.add(a);
  }
  const connected=seen.size===loops.length;
  const kind=loops.length===2?'Linked pair':
    connected&&counts.every(n=>n===2)?'Link cycle':
    connected&&max===2?'Chain':
    connected&&max===loops.length-1&&pairs.length===max?'Hub':
    connected?'Web':max===1?'Pairs':'Clusters';
  return {kind,counts,disjoint,connected};
}
