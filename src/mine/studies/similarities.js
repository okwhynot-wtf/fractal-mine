export const I=[1,0,0,0,1,0,0,0,1],C=[.5,0,0],O=[0,0,0];
export const frames=[I,[0,-1,0,1,0,0,0,0,1],[0,0,-1,0,1,0,1,0,0]];
export const map=(t,r,Q=I,edge=-1,group=0)=>({t,r,Q,edge,group});
export function apply({t,r,Q},[x,y,z]){
  return t.map((a,i)=>a+r*(Q[3*i]*x+Q[3*i+1]*y+Q[3*i+2]*z));
}
export function compose(outer,inner){
  const a=outer.Q,b=inner.Q;
  const Q=a.map((_,k)=>{
    const i=k-k%3,j=k%3;
    return a[i]*b[j]+a[i+1]*b[j+3]+a[i+2]*b[j+6];
  });
  return map(apply(outer,inner.t),outer.r*inner.r,Q,outer.edge,inner.group);
}
