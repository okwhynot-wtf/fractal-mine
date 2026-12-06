import {add,mul,frame,applyAffine,IDENTITY} from './math.js';
const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function checkPoints(points,min=2){if(!Array.isArray(points)||points.length<min||!points.every(point))throw new Error(`Expected at least ${min} finite 3D points`);}
const same=(a,b)=>a.every((x,i)=>x===b[i]);
function close(points,closed){const out=points.map(p=>[...p]);if(closed&&!same(out[0],out.at(-1)))out.push([...out[0]]);return out;}
function sampled(fn,n,closed=true){const points=Array.from({length:n+(closed?0:1)},(_,i)=>fn(i/n));checkPoints(points);return close(points,closed);}
function orient(p,seed){const {u,v,n}=frame(seed.normal??[0,0,1]);return add(seed.center??[0,0,0],add(add(mul(u,p[0]),mul(v,p[1])),mul(n,p[2])));}
const finitePositive=(v,fallback,label)=>{const x=v??fallback;if(!Number.isFinite(x)||x<=0)throw new Error(`${label} must be positive`);return x;};

/** Return polylines; a closed path repeats its first vertex exactly at the end. */
export function createSeed(seed={type:'circle'},samples=64){
  if(!seed||typeof seed!=='object')throw new Error('A seed must be an object');
  const n=Math.max(8,Math.min(2048,Math.round(samples))),type=seed.type??'circle';let paths;
  if(type==='circle'||type==='ellipse'){
    const radii=type==='circle'?[seed.radius??1,seed.radius??1]:(seed.radii??[1,0.65]);
    const a=finitePositive(radii[0],1,'First radius'),b=finitePositive(radii[1],1,'Second radius');
    paths=[{points:sampled(t=>orient([a*Math.cos(2*Math.PI*t),b*Math.sin(2*Math.PI*t),0],seed),n),closed:true,label:type}];
  }else if(type==='polygon'){
    let vertices=seed.vertices;
    if(!vertices){const sides=Math.max(3,Math.min(120,Math.round(seed.sides??5))),r=finitePositive(seed.radius,1,'Radius');vertices=Array.from({length:sides},(_,i)=>orient([r*Math.cos(2*Math.PI*i/sides),r*Math.sin(2*Math.PI*i/sides),0],seed));}
    checkPoints(vertices,3);paths=[{points:close(vertices,true),closed:true,label:'polygon'}];
  }else if(type==='sampled'||type==='polyline'){
    checkPoints(seed.points);paths=[{points:close(seed.points,seed.closed!==false),closed:seed.closed!==false,label:seed.label??type}];
  }else if(type==='spline'){
    const p=seed.points;checkPoints(p,3);const closed=seed.closed!==false,segments=closed?p.length:p.length-1;
    const get=i=>p[closed?(i+p.length)%p.length:Math.max(0,Math.min(p.length-1,i))];
    paths=[{points:sampled(t=>{const u=t*segments,i=Math.min(segments-1,Math.floor(u)),f=u-i,p0=get(i-1),p1=get(i),p2=get(i+1),p3=get(i+2);return [0,1,2].map(k=>0.5*((2*p1[k])+(-p0[k]+p2[k])*f+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*f*f+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*f*f*f));},n,closed),closed,label:'Catmull–Rom spline'}];
  }else if(type==='torus-knot'||type==='torusKnot'){
    const p=seed.p??2,q=seed.q??3,R=finitePositive(seed.majorRadius??seed.R,1,'Major radius'),r=finitePositive(seed.minorRadius??seed.r,0.35,'Minor radius');
    if(!Number.isInteger(p)||!Number.isInteger(q)||p===0||q===0)throw new Error('Torus winding numbers p and q must be nonzero integers');
    const gcd=(a,b)=>b?gcd(b,a%b):a,knot=Math.abs(gcd(Math.abs(p),Math.abs(q)))===1&&R>r;
    paths=[{points:sampled(t=>{const a=2*Math.PI*t;return orient([(R+r*Math.cos(q*a))*Math.cos(p*a),(R+r*Math.cos(q*a))*Math.sin(p*a),r*Math.sin(q*a)],seed);},n),closed:true,label:knot?`torus knot (${p},${q})`:`torus curve (${p},${q}); embedding not certified`}];
  }else if(type==='hopf-link'||type==='hopfLink'){
    const r=finitePositive(seed.radius,1,'Radius');paths=[{points:sampled(t=>orient([r*Math.cos(2*Math.PI*t),r*Math.sin(2*Math.PI*t),0],seed),n),closed:true,label:'Hopf A'},{points:sampled(t=>orient([r+r*Math.cos(2*Math.PI*t),0,r*Math.sin(2*Math.PI*t)],seed),n),closed:true,label:'Hopf B'}];
  }else if(type==='graph'){
    checkPoints(seed.vertices);if(!Array.isArray(seed.edges)||!seed.edges.length)throw new Error('Graph needs edges');
    paths=seed.edges.map((e,i)=>{if(!Array.isArray(e)||e.length<2||!e.every(j=>Number.isInteger(j)&&j>=0&&j<seed.vertices.length))throw new Error('Graph edge references an invalid vertex');const ps=e.map(j=>seed.vertices[j]);return {points:close(ps,e[0]===e.at(-1)),closed:e[0]===e.at(-1),label:`edge ${i}`,vertexIds:e};});
  }else if(type==='group'){
    if(!Array.isArray(seed.seeds)||!seed.seeds.length)throw new Error('Group seed needs seeds');paths=seed.seeds.flatMap((s,i)=>createSeed(s,n).map(p=>({...p,label:`${i}:${p.label}`})));
  }else if(type==='parametric'){
    const fn=seed.curve??(t=>['x','y','z'].map(k=>(seed[k]??[]).reduce((s,c)=>s+(c.cos??0)*Math.cos(2*Math.PI*(c.frequency??1)*t)+(c.sin??0)*Math.sin(2*Math.PI*(c.frequency??1)*t),0)+(seed.offset?.[['x','y','z'].indexOf(k)]??0)));
    if(typeof fn!=='function')throw new Error('Parametric curve must be a function or Fourier coefficient arrays');paths=[{points:sampled(fn,n,seed.closed!==false),closed:seed.closed!==false,label:'parametric'}];
  }else throw new Error(`Unknown seed type: ${type}`);
  if(seed.matrix||seed.translation){const map={matrix:seed.matrix??IDENTITY,translation:seed.translation??[0,0,0]};paths=paths.map(p=>({...p,points:p.points.map(v=>applyAffine(map,v))}));}
  for(const p of paths)checkPoints(p.points);
  return paths;
}
