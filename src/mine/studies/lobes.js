import {rotation} from '../../engine/math.js';
import {sixfoldMaps,sixfoldContactResidual,SIXFOLD_REFERENCE} from '../../families/reference-data.js';
import {apply,compose} from './similarities.js';

// Orbit of alternating upper and lower lobes. All angles in the UI are degrees.
// The free controls store scale and height as thousandths for stable URL keys.
export const lobeDefaults={mode:'original',n:6,reach:2,angle:30,scale:476,rise:707,depth:9,part:'all'};
const integer=(lo,hi)=>x=>Number.isInteger(x)&&x>=lo&&x<=hi;
export const lobeChecks={
  mode:x=>['original','trace','tips','free'].includes(x),
  n:x=>integer(4,16)(x)&&x%2===0,reach:x=>x===2||x===4,
  angle:integer(-135,135),scale:integer(160,560),rise:integer(-1200,1200),
  depth:integer(1,12),part:x=>['all','single','adjacent','contacts'].includes(x)
};
export const lobePresets=[
  ['Copper Sixfold',{}],
  ['Low vault',{mode:'trace',rise:480}],
  ['High vault',{mode:'trace',rise:1200}],
  ['Sea fan',{mode:'tips',angle:-60}],
  ['Iris',{mode:'tips',n:8,angle:72}],
  ['Crown',{mode:'tips',n:10,reach:4,angle:-67}],
  ['Lantern',{mode:'tips',n:12,angle:63}],
  ['Pinwheel',{mode:'tips',n:12,reach:4,angle:-98}],
  ['Frost',{mode:'tips',n:16,reach:4,angle:57}],
  ['High tide',{mode:'free',n:6,rise:1070,angle:55,scale:435}],
  ['Folded wings',{mode:'free',n:4,rise:425,angle:-75,scale:520}]
];
export const tiltLimit=p=>p.mode!=='tips'?135:p.n===6||p.n===10&&p.reach===4?74:p.n===8?104:120;

export function canonicalLobes(p){
  if(p.mode==='original')return {...lobeDefaults,depth:p.depth,part:p.part};
  if(p.mode==='trace'){
    if(p.rise<480||p.rise%20)throw Error('Choose a height along the six-lobe study.');
    return {...lobeDefaults,mode:'trace',rise:p.rise,depth:p.depth,part:p.part};
  }
  if(p.mode==='tips'){
    if(p.n<6||p.reach>=p.n/2||Math.abs(p.angle)>tiltLimit(p))throw Error('Outside the joining range for this wheel.');
    return {...p,scale:lobeDefaults.scale,rise:lobeDefaults.rise};
  }
  if(p.part==='contacts')throw Error('Free designs have no guaranteed contact markers.');
  return {...p,reach:2};
}
export function presetIndex(p){
  return lobePresets.findIndex(([,opts])=>{
    const a={...lobeDefaults,...opts};
    return ['mode','n','reach','angle','scale','rise'].every(k=>a[k]===p[k]);
  });
}

// Let P_j be the fixed point of map j. Require G_0(P_j) to lie on
// the horizontal bisector of sectors 0 and 1. Eliminating its radial
// and vertical coordinates gives both r and h with no numerical solve.
export function tipParameters(n,reach,alpha){
  const a=2*Math.PI*reach/n,A=Math.cos(a),B=Math.sin(a)/Math.tan(Math.PI/n);
  const c=Math.cos(alpha),s=Math.sin(alpha);
  const r=1/(B+c*(1-A)),rho=1/(1-r*c+r*r*s*s*(1-A));
  const h=r*s*rho*(A+r*c*(1-A));
  if(!(r>0&&r<1))throw Error('This tip cannot meet with a shrinking copy.');
  return {r,h,alpha};
}
// Continue the original pair of repeating addresses in short height steps.
// This is a numerical experiment outside the supplied interval proof.
export function traceParameters(h){
  let {scale:r,halfAngleTangent:u,height:start}=SIXFOLD_REFERENCE;
  const steps=Math.ceil(Math.abs(h-start)/.02);
  for(let j=1;j<=steps;j++){
    const y=start+(h-start)*j/steps;
    for(let k=0;k<10;k++){
      const [a,b]=sixfoldContactResidual(r,u,y);
      if(Math.hypot(a,b)<1e-14)break;
      const d=1e-6,dr=sixfoldContactResidual(r+d,u,y),du=sixfoldContactResidual(r,u+d,y);
      const x=dr[0]-a,z=dr[1]-b,v=du[0]-a,w=du[1]-b,det=(x*w-z*v)/d;
      r-=(w*a-v*b)/det;u-=(x*b-z*a)/det;
      if(!(r>.4&&r<.52&&u>.05&&u<1))throw Error('Outside the local contact branch.');
    }
    if(Math.hypot(...sixfoldContactResidual(r,u,y))>1e-12)throw Error('Contact calculation failed.');
  }
  return {r,h,alpha:2*Math.atan(u)};
}
export function lobeModel(p){
  const original=p.mode==='original',periodic=original||p.mode==='trace';
  const n=p.n,alpha=p.angle*Math.PI/180;
  const values=original?{r:SIXFOLD_REFERENCE.scale,h:SIXFOLD_REFERENCE.height,alpha:2*Math.atan(SIXFOLD_REFERENCE.halfAngleTangent)}:
    p.mode==='trace'?traceParameters(p.rise/1000):p.mode==='tips'?tipParameters(n,p.reach,alpha):{r:p.scale/1000,h:p.rise/1000,alpha};
  const {r,h}=values;
  const maps=original?sixfoldMaps().maps.map(m=>({t:m.translation,r,Q:m.matrix.map(x=>x/r)})):
    Array.from({length:n},(_,k)=>{
      const a=2*Math.PI*k/n,x=Math.cos(a),y=Math.sin(a),sign=k%2?-1:1;
      return {t:[x,y,h*sign],r,Q:rotation([-y,x,0],sign*values.alpha)};
    });
  // Keep the two address evaluations independent, including for the reference.
  const contacts=[];
  if(p.mode!=='free'){
    const word=periodic?[0,1,1,5,3,5,1,3]:[0,p.reach];
    const partner=word.map(k=>(1-k+n)%n);
    const address=w=>{
      const map=periodic?w.map(k=>maps[k]).reduce(compose):maps[w[1]];
      let x=[0,0,0];
      for(let i=0;i<70;i++)x=apply(map,x);
      return periodic?x:apply(maps[w[0]],x);
    };
    for(let i=0;i<n;i++){
      const shift=w=>w.map(k=>(i+k)%n);
      const left=address(shift(word)),right=address(shift(partner));
      contacts.push({left,right,branches:[i,(i+1)%n]});
    }
  }
  return {...values,n,maps,contacts};
}

export function changeLobes(p,key,value){
  if(key==='preset')return {...lobeDefaults,...lobePresets[value][1],depth:p.depth};
  let next={...p,[key]:value};
  if(key==='mode'){
    if(value==='original')return {...lobeDefaults,depth:p.depth};
    if(value==='trace')next.rise=480;
    if(value==='free'){
      const {r,h,alpha}=lobeModel(p);
      next={...next,scale:Math.round(r*1000),rise:Math.round(h*1000),angle:Math.round(alpha*180/Math.PI),part:'all'};
    }else if(p.mode==='original')next.angle=-60;
  }
  if(next.mode==='tips'){
    next.n=Math.max(6,next.n);
    if(next.n<10)next.reach=2;
    const limit=tiltLimit(next);
    next.angle=Math.max(-limit,Math.min(limit,next.angle));
  }
  return canonicalLobes(next);
}
