/** Small, dependency-free 3D affine algebra. Matrices are row-major. */
export const IDENTITY = Object.freeze([1,0,0,0,1,0,0,0,1]);
export const add=(a,b)=>a.map((x,i)=>x+b[i]);
export const sub=(a,b)=>a.map((x,i)=>x-b[i]);
export const mul=(a,s)=>a.map(x=>x*s);
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=a=>Math.hypot(...a);
export function normalize(a){const n=norm(a);if(!(n>0))throw new Error('A direction must be nonzero');return mul(a,1/n);}
export const matVec=(m,v)=>[dot(m.slice(0,3),v),dot(m.slice(3,6),v),dot(m.slice(6,9),v)];
export function matMul(a,b){return Array.from({length:9},(_,k)=>{const i=Math.floor(k/3),j=k%3;return a[3*i]*b[j]+a[3*i+1]*b[j+3]+a[3*i+2]*b[j+6];});}
export const transpose=m=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
export const determinant=m=>m[0]*(m[4]*m[8]-m[5]*m[7])-m[1]*(m[3]*m[8]-m[5]*m[6])+m[2]*(m[3]*m[7]-m[4]*m[6]);
export function scaleMatrix(s){const a=typeof s==='number'?[s,s,s]:s;return [a[0],0,0,0,a[1],0,0,0,a[2]];}
export function rotation(axis,angle){
  const axes={x:[1,0,0],y:[0,1,0],z:[0,0,1]};const [x,y,z]=normalize(typeof axis==='string'?axes[axis]:axis);
  const c=Math.cos(angle),s=Math.sin(angle),t=1-c;
  return [t*x*x+c,t*x*y-s*z,t*x*z+s*y,t*x*y+s*z,t*y*y+c,t*y*z-s*x,t*x*z-s*y,t*y*z+s*x,t*z*z+c];
}
export function reflection(normal){const n=normalize(normal);return IDENTITY.map((v,k)=>v-2*n[Math.floor(k/3)]*n[k%3]);}
export const applyAffine=(map,point)=>add(matVec(map.matrix??IDENTITY,point),map.translation??[0,0,0]);
/** compose(a,b) is a after b. */
export function compose(a,b){return {matrix:matMul(a.matrix??IDENTITY,b.matrix??IDENTITY),translation:applyAffine(a,b.translation??[0,0,0])};}
export function screw(axis,angle,pitch=0,scale=1){const n=normalize(axis);return {matrix:matMul(rotation(n,angle),scaleMatrix(scale)),translation:mul(n,pitch)};}
export function frame(normal=[0,0,1]){const n=normalize(normal),helper=Math.abs(n[2])<0.9?[0,0,1]:[0,1,0];const u=normalize(cross(helper,n)),v=cross(n,u);return {u,v,n};}
/** Jacobi diagonalization of A^T A: stable for arbitrary 3x3 affine maps. */
export function singularValues(m){
  const a=matMul(transpose(m),m);
  for(let step=0;step<40;step++){
    let p=0,q=1;if(Math.abs(a[2])>Math.abs(a[1]))q=2;if(Math.abs(a[5])>Math.abs(a[3*p+q])){p=1;q=2;}
    if(Math.abs(a[3*p+q])<=1e-15*Math.max(Number.MIN_VALUE,...a.map(Math.abs)))break;
    const angle=0.5*Math.atan2(2*a[3*p+q],a[3*q+q]-a[3*p+p]);const c=Math.cos(angle),s=Math.sin(angle);
    const j=[...IDENTITY];j[3*p+p]=c;j[3*q+q]=c;j[3*p+q]=s;j[3*q+p]=-s;
    const out=matMul(transpose(j),matMul(a,j));a.splice(0,9,...out);
  }
  return [a[0],a[4],a[8]].map(x=>Math.sqrt(Math.max(0,x))).sort((a,b)=>b-a);
}
export const operatorNorm=m=>singularValues(m)[0];

/** Vertex direction orbits; these are arrangements, not assertions about rule-set symmetry. */
export function symmetryDirections(kind='cyclic',order=5){
  const n=Math.max(2,Math.min(12,Math.round(order))),ring=Array.from({length:n},(_,i)=>[Math.cos(2*Math.PI*i/n),Math.sin(2*Math.PI*i/n),0]);
  if(kind==='cyclic'||kind==='rotational')return ring;
  if(kind==='dihedral')return ring.flatMap(v=>[[v[0],v[1],0.5],[v[0],v[1],-0.5]]).map(normalize);
  if(kind==='tetrahedral')return [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(normalize);
  if(kind==='octahedral')return [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  if(kind==='icosahedral'){const f=(1+Math.sqrt(5))/2,out=[];for(const a of [-1,1])for(const b of [-1,1])out.push([0,a,b*f],[a,b*f,0],[b*f,0,a]);return out.map(normalize);}
  if(kind==='asymmetric')return [[0.83,0.13,0.54],[-0.21,0.94,-0.27],[0.33,-0.73,0.61]].map(normalize);
  throw new Error(`Unknown symmetry arrangement: ${kind}`);
}

/** Tarjan components, then Perron iteration on irreducible blocks with I added to remove periodicity. */
export function spectralRadiusBounds(matrix){
  const n=matrix.length,index=Array(n).fill(-1),low=Array(n),active=new Set(),stack=[],blocks=[];let next=0;
  function visit(v){index[v]=low[v]=next++;stack.push(v);active.add(v);for(let w=0;w<n;w++)if(matrix[v][w]>0){if(index[w]<0){visit(w);low[v]=Math.min(low[v],low[w]);}else if(active.has(w))low[v]=Math.min(low[v],index[w]);}if(low[v]===index[v]){const b=[];let w;do{w=stack.pop();active.delete(w);b.push(w);}while(w!==v);blocks.push(b);}}
  for(let v=0;v<n;v++)if(index[v]<0)visit(v);
  let lowerRadius=0,upperRadius=0;
  for(const b of blocks){if(b.length===1){lowerRadius=Math.max(lowerRadius,matrix[b[0]][b[0]]);upperRadius=Math.max(upperRadius,matrix[b[0]][b[0]]);continue;}let x=b.map(()=>1),lower=0,upper=Infinity;for(let it=0;it<4096;it++){const y=b.map((i,k)=>x[k]+b.reduce((s,j,l)=>s+matrix[i][j]*x[l],0));const ratios=y.map((v,k)=>v/x[k]);lower=Math.max(0,Math.min(...ratios)-1);upper=Math.max(0,Math.max(...ratios)-1);const m=Math.max(...y);x=y.map(v=>v/m);if(upper-lower<1e-11*Math.max(1,upper))break;}lowerRadius=Math.max(lowerRadius,lower);upperRadius=Math.max(upperRadius,upper);}
  return {lower:lowerRadius,upper:upperRadius,estimate:(lowerRadius+upperRadius)/2,converged:upperRadius-lowerRadius<1e-10*Math.max(1,upperRadius)};
}
export const spectralRadius=matrix=>spectralRadiusBounds(matrix).estimate;
