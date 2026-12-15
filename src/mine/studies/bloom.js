import {matMul,rotation} from '../../engine/math.js';
import reference from './bloom.json' with {type:'json'};

export function bend([x,y,z],{v,A,h}){
  const r=x*x+y*y+z*z;
  const d=1+2*(x*h[0]+y*h[1]+z*h[2])+r*(h[0]**2+h[1]**2+h[2]**2);
  const a=x+h[0]*r,b=y+h[1]*r,c=z+h[2]*r;
  return [
    v[0]+(A[0]*a+A[1]*b+A[2]*c)/d,
    v[1]+(A[3]*a+A[4]*b+A[5]*c)/d,
    v[2]+(A[6]*a+A[7]*b+A[8]*c)/d
  ];
}

// Same radial spin at all twelve vertices, with independently scaled bend.
export function bloomMaps({roll=0,size=100,curve=100}={}){
  if(!roll&&size===100&&curve===100)return reference;
  return reference.map(({v,A,h})=>({
    v,A:matMul(rotation(v,roll*Math.PI/180),A).map(x=>x*size/100),
    h:h.map(x=>x*curve/100)
  }));
}

// Evenly stratified addresses in base 12. An isolated lobe adds one outer map.
export function bloom(p,budget=180000){
  const {depth,part}=p,maps=bloomMaps(p);
  const total=12**depth,count=Math.min(total,budget);
  const positions=new Float32Array(count*3),colors=new Float32Array(count*3);
  let state=8801;
  for(let i=0;i<count;i++){
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    let address=Math.floor((i+state/4294967296)*total/count),point=[0,0,0];
    for(let j=0;j<depth;j++){
      point=bend(point,maps[address%12]);
      address=Math.floor(address/12);
    }
    const t=Math.max(0,Math.min(1,.5+point[0]*1.6));
    colors.set([.78-.76*t,.1+.64*t,1],i*3);
    positions.set(part?bend(point,maps[part-1]):point,i*3);
  }
  return {positions,colors,total,count};
}
