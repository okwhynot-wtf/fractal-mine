import {lobeModel} from './lobes.js';

// Use one sample per address when feasible. For larger levels, stratify
// by *outer* address prefix, keeping every sector equally represented.
const copper=[[.94,.4,.105],[.2,.4,.365],[.12,.26,.32],[.026,.46,.41],[.22,.33,.39],[.6,.32,.15]];
export function lobeCloud(p,budget=345600,lighting=true){
  const model=lobeModel(p),{maps,n,r,h}=model;
  const sectors=p.part==='single'?1:p.part==='adjacent'?2:n;
  const total=sectors*n**(p.depth-1);
  const count=Math.min(total,Math.floor(budget/sectors)*sectors);
  const positions=new Float32Array(count*3),colors=new Float32Array(count*3);
  let random=3201;
  const next=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<count;i++){
    let address=total===count?i:Math.floor((i+next())*total/count);
    let x=0,y=0,z=0,k=0;
    for(let j=0;j<p.depth;j++){
      k=address%n;address=Math.floor(address/n);
      const {t,Q}=maps[k];
      const a=t[0]+r*(Q[0]*x+Q[1]*y+Q[2]*z);
      const b=t[1]+r*(Q[3]*x+Q[4]*y+Q[5]*z);
      z=t[2]+r*(Q[6]*x+Q[7]*y+Q[8]*z);
      x=a;y=b;
    }
    const j=i*3,ink=copper[Math.floor(6*k/n)];
    positions[j]=x;positions[j+1]=y;positions[j+2]=z;
    colors[j]=ink[0];colors[j+1]=ink[1];colors[j+2]=ink[2];
  }
  if(!lighting)return {positions,colors,model,count,total};
  // Estimate local relief from the density of nearby samples. This affects
  // light only. Every vertex stays at its actual finite address centre.
  const extent=Math.hypot(1,h)/(1-r);
  const normals=new Float32Array(positions.length);
  for(const size of [28,84])accumulate(positions,normals,size,extent);
  for(let i=0;i<positions.length;i+=3){
    const mag=Math.hypot(normals[i],normals[i+1],normals[i+2]);
    if(mag<1e-7)normals[i+2]=1;
    else for(let j=0;j<3;j++)normals[i+j]/=mag;
  }
  return {positions,colors,normals,model,count,total};
}

function accumulate(positions,normals,size,extent){
  const stride=size*size,scale=(size-5)/(2*extent),mid=(size-1)*.5;
  const sum=new Float32Array(size**3),temp=new Float32Array(sum.length);
  const cells=new Int32Array(positions.length/3);
  for(let i=0;i<positions.length;i+=3){
    const cell=Math.round(positions[i]*scale+mid)+size*Math.round(positions[i+1]*scale+mid)+stride*Math.round(positions[i+2]*scale+mid);
    cells[i/3]=cell;sum[cell]++;
  }
  for(const d of [1,size,stride]){
    for(let i=d;i<sum.length-d;i++)temp[i]=(sum[i-d]+2*sum[i]+sum[i+d])*.25;
    for(let i=d;i<sum.length-d;i++)sum[i]=(temp[i-d]+2*temp[i]+temp[i+d])*.25;
  }
  for(let i=0;i<positions.length;i+=3){
    const cell=cells[i/3],w=1/(sum[cell]+.025);
    normals[i]+=(sum[cell-1]-sum[cell+1])*w;
    normals[i+1]+=(sum[cell-size]-sum[cell+size])*w;
    normals[i+2]+=(sum[cell-stride]-sum[cell+stride])*w;
  }
}
