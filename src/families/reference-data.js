/** Browser translations of the user's archived formulas. No archive code is executed.
 * Matrices are row-major. Doubles are rendering approximations, not certificates.
 */
import {IDENTITY,add,mul,cross,compose,determinant} from '../engine/math.js';

export const SIXFOLD_REFERENCE=Object.freeze({scale:0.4761783861615476695,halfAngleTangent:0.2676240856235760042,height:Math.SQRT1_2});
const WORD=[0,1,1,5,3,5,1,3];
const finite=(x,label)=>{if(!Number.isFinite(x))throw new Error(`${label} must be finite`);return x;};
const graph=vertices=>({type:'graph',vertices:vertices.map(v=>[...v]),edges:vertices.map((_,i)=>[i,(i+1)%vertices.length])});

function sixMaps(r,u,h){
  const c=(1-u*u)/(1+u*u),s=2*u/(1+u*u),maps=[];
  for(let k=0;k<3;k++){
    const phi=k*Math.PI/3,x=-Math.sin(phi),y=Math.cos(phi),sign=k%2?-1:1,w=1-c,ss=sign*s;
    const matrix=[c+x*x*w,x*y*w,y*ss,x*y*w,c+y*y*w,-x*ss,-y*ss,x*ss,c].map(v=>r*v);
    maps.push({id:`six-${k}`,matrix,translation:[Math.cos(phi),Math.sin(phi),sign*h],scale:r,ratio:r});
  }
  // Preserve the source's exact algebraic identities in floating point too.
  for(let k=0;k<3;k++)maps.push({...maps[k],id:`six-${k+3}`,matrix:[...maps[k].matrix],translation:mul(maps[k].translation,-1)});
  return maps;
}

function fixedPoint(map){
  const system=IDENTITY.map((x,i)=>x-map.matrix[i]),den=determinant(system);
  if(Math.abs(den)<1e-14)throw new Error('The contact word has a singular fixed-point system');
  return [0,1,2].map(column=>determinant(system.map((x,i)=>i%3===column?map.translation[Math.floor(i/3)]:x))/den);
}

/** Source equations defining the certified family; this evaluation is numerical. */
export function sixfoldContactResidual(scale,halfAngleTangent,height=Math.SQRT1_2){
  [scale,halfAngleTangent,height].forEach(x=>finite(x,'Contact parameter'));
  const maps=sixMaps(scale,halfAngleTangent,height);
  const word=WORD.reduce((acc,k)=>compose(acc,maps[k]),{matrix:[...IDENTITY],translation:[0,0,0]});
  const point=fixedPoint(word);
  return [-point[0]/2+Math.sqrt(3)*point[1]/2,point[2]];
}

/** Bounded Newton solve of the source contact equations, never an interval proof. */
export function sixfoldHeightParameters(height=Math.SQRT1_2){
  finite(height,'Height');
  if(height<0.7070||height>0.7072)throw new Error('Contact continuation is restricted to the source height interval [0.7070, 0.7072]');
  let r=SIXFOLD_REFERENCE.scale,u=SIXFOLD_REFERENCE.halfAngleTangent,iterations=0;
  for(;iterations<12;iterations++){
    const f=sixfoldContactResidual(r,u,height);if(Math.hypot(...f)<2e-14)break;
    const eps=1e-6,frp=sixfoldContactResidual(r+eps,u,height),frm=sixfoldContactResidual(r-eps,u,height),fup=sixfoldContactResidual(r,u+eps,height),fum=sixfoldContactResidual(r,u-eps,height);
    const a=(frp[0]-frm[0])/(2*eps),b=(fup[0]-fum[0])/(2*eps),c=(frp[1]-frm[1])/(2*eps),d=(fup[1]-fum[1])/(2*eps),den=a*d-b*c;
    if(Math.abs(den)<1e-12)throw new Error('Contact continuation Jacobian is singular');
    r-=(d*f[0]-b*f[1])/den;u-=(-c*f[0]+a*f[1])/den;
    if(Math.abs(r-SIXFOLD_REFERENCE.scale)>.001||Math.abs(u-SIXFOLD_REFERENCE.halfAngleTangent)>.001)throw new Error('Contact continuation left the source parameter box');
  }
  const residual=sixfoldContactResidual(r,u,height);
  if(Math.hypot(...residual)>1e-11)throw new Error('Contact continuation did not converge');
  return {scale:r,halfAngleTangent:u,height,tiltRadians:2*Math.atan(u),residual,iterations,status:'numerical root of source equations; not an interval certificate'};
}

export function sixfoldMaps(options={}){
  const h=finite(options.height??SIXFOLD_REFERENCE.height,'Height');
  if(options.fitContact&&(options.scale!==undefined||options.halfAngleTangent!==undefined))throw new Error('fitContact chooses scale and tilt together; omit their overrides');
  const fitted=options.fitContact?sixfoldHeightParameters(h):null;
  const r=finite(fitted?.scale??options.scale??SIXFOLD_REFERENCE.scale,'Scale'),u=finite(fitted?.halfAngleTangent??options.halfAngleTangent??SIXFOLD_REFERENCE.halfAngleTangent,'Half-angle tangent');
  if(!(r>0&&r<1))throw new Error('Scale must lie strictly between zero and one');
  const maps=sixMaps(r,u,h),vertices=maps.map(m=>m.translation);
  return {maps,seed:graph(vertices),ports:[[...vertices[0]],[...vertices[3]]],parameters:{scale:r,ratio:r,halfAngleTangent:u,height:h,tiltRadians:2*Math.atan(u),contactResidual:sixfoldContactResidual(r,u,h),contactFit:fitted?.status??'not fitted'},provenance:{
    sourcePath:'fractal_handover/fractal_research_07/geometry.py',sourceHash:'128a2969fe0f18469d87eb336a3e93518a0a97dc6f22f3d46435f740076b555c',
    parameterSource:'positive_contact_certificate.json',equationSource:'certify_witness.py: periodic_dual / residual_dual',
    formula:'f_k(x)=r R_{(-sin(phi_k),cos(phi_k),0)}((-1)^k*2 atan(u)) x + (cos(phi_k),sin(phi_k),(-1)^k*h), phi_k=k*pi/3',
    contactDefinition:{word:[...WORD],equations:['-p_x/2 + sqrt(3)*p_y/2 = 0','p_z = 0'],point:'p is the fixed point of the displayed word',sourceHeightInterval:[.7070,.7072]},
    caveats:['Browser coefficients are rounded doubles, not exact certified roots.','The archive contact certificate applies to r(h),u(h) solved together, not arbitrary nearby scale/tilt/height choices.','The graph seed and ports are display scaffolds, not a contact certificate.','The source does not establish an exact Hausdorff dimension, open set condition, or historical novelty.']
  }};
}

export function necklaceMaps(options={}){
  const c=finite(options.parameter??0,'Necklace parameter');
  if(!(c>-1/3&&c<1)||Math.abs(c-1/3)<1e-14)throw new Error('Necklace parameter requires -1/3 < c < 1 and c != 1/3');
  const s=Math.sqrt(1-c*c),b=(3*c-1)/4,w=(1+2*b)/(2*(1+b)*(1-b*b)),root3=Math.sqrt(3);
  const v0=[1,0,0],v1=[.5,root3/2,0],v3=[-.5,root3*c/2,root3*s/2];
  const v2=add(mul(add(v1,v3),1/(2*(1+b))),mul(cross(v1,v3),Math.sqrt(w)));
  const first=[v0,v1,v2,v3],vertices=[...first,...first.map(v=>mul(v,-1))];
  const maps=vertices.map((v,i)=>({id:`necklace-${i}`,matrix:IDENTITY.map((x,k)=>(2*v[Math.floor(k/3)]*v[k%3]-x)/3),translation:mul(v,2/3),scale:1/3,ratio:1/3}));
  return {maps,seed:graph(vertices),ports:[[...v0],mul(v0,-1)],vertices,parameters:{parameter:c,scale:1/3,ratio:1/3},provenance:{
    sourcePath:'embedding_research_2026_11_24/next_step/construction/generate_necklace.py',sourceHash:'43c79ce52f96471cae1b54aca62dd36efb7f6f94eaf07ed991e9d67b16c13443',
    theoremSource:'embedding_research_2026_11_24/next_step/construction/FAMILY_THEOREM.md',formula:'Q_i=2 v_i v_i^T-I; f_i(x)=Q_i x/3+2 v_i/3',
    idealFormulaProperties:{ratio:'1/3',boundingBall:'closed unit ball',adjacentContact:'(v_i+v_(i+1))/3',contactGraph:'eight-cycle',dimension:'log(8)/log(3), for the exact formula under its proved open set condition',guaranteedSymmetry:'central inversion'},
    caveats:['Radical formulas are translated faithfully; browser doubles are rendering approximations.','The exact formula has tangent cyclic contacts; apparent thick-envelope intersections do not certify topology.','No nontrivial proper rotational symmetry, ambient inequivalence of parameters, or historical novelty is claimed.']
  }};
}
