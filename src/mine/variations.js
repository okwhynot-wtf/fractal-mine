import {analyzeConfig,validateConfig} from '../engine/index.js';
import {validateScaffold,portSimilarity} from '../engine/scaffold.js';
import {IDENTITY,determinant,matMul,rotation,applyAffine} from '../engine/math.js';
import {invalidateSourceClaims} from './provenance.js';
import {sampleAttractor} from './sculpture.js';
import {completePreview} from './complete-preview.js';
import {verifyFamilySymmetry,verifyPortConnections} from '../families/symmetry.js';
import {loomModel} from './loom-preview.js';
import {layoutInfo} from '../families/hopf-geometry.js';
import {latticeCode} from '../families/loom-lattice.js';
import {loomFacts} from '../families/hopf-loom.js';

export function varyConfig(source,{twist=0,scale=1,spacing=1}={}){
  if(![twist,scale,spacing].every(Number.isFinite)||scale<=0||spacing<0)throw new Error('Variation values must be finite and scales positive.');
  const errors=validateConfig(source);if(errors.length)throw new Error(errors.join('; '));
  const config=structuredClone(source),scaffold=validateScaffold(source);
  // Neutral controls are an exact reset, including optional identity-map fields.
  if(twist===0&&scale===1&&spacing===1)return config;
  if(scaffold?.valid){
    const {vertices}=config.components[0].seed,[a,b]=config.scaffold.ports;
    const edges=source.components[0].seed.edges.flatMap(path=>path.slice(1).map((end,j)=>[path[j],end]));
    config.scaffold.rolls=[];
    config.rules=config.rules.map((rule,i)=>{
      // Derive endpoints from the validated graph, not untrusted display metadata.
      const [u,v]=edges[i];
      const roll=(source.scaffold.rolls[i]??0)+twist;
      const {matrix,translation}=portSimilarity(vertices[a],vertices[b],vertices[u],vertices[v],roll);
      config.scaffold.rolls[i]=roll;
      return {...rule,matrix,translation,roll,scaffoldEdge:[u,v]};
    });
  }else{
    const analysis=analyzeConfig(source);
    if(!analysis.valid)throw new Error(analysis.errors.join('; '));
    config.rules=config.rules.map((rule,i)=>{
      const ratio=Math.min(scale,.92/Math.max(analysis.maps[i].norm,1e-12));
      return {...rule,matrix:matMul(rotation('z',twist),rule.matrix??IDENTITY).map(x=>x*ratio),translation:(rule.translation??[0,0,0]).map(x=>x*spacing)};
    });
    if(config.scaffold)config.scaffoldConstraintsBroken=true;
    config.exactScaffold=false;
  }
  if(twist!==0||scale!==1||spacing!==1){
    invalidateSourceClaims(config);
    if(config.design){config.designInvalidated={familyId:config.design.familyId,reason:'Affine rules changed outside family controls'};delete config.design;}
    config.grammarMutated=true;config.reference=false;config.verifiedReference=false;
    config.symmetry={label:'Not assessed after variation',verified:false,order:1};
  }
  return config;
}

export function tagsFor(config){
  const loom=loomFacts(config);
  if(loom){
    const tags=['Hopf Loom',...new Set(loom.stages.map(s=>s.name)),'linked loops','loops','spatial graphs'];
    const generated=loom.stages.find(s=>latticeCode(s.id));
    if(generated){
      const details=layoutInfo(generated.id);
      tags.unshift(details.kind,generated.metrics.linkedPairs===1?'1 linked pair':generated.metrics.linkedPairs+' linked pairs',generated.metrics.cycles+' cycles');
      tags.push('Lattice graphs',details.disjoint?'Separate frames':'Shared vertices');
    }
    if(loom.stages.length===2)tags.push('Alternating','mutual recursion');
    if(loom.stages.some(s=>s.metrics.brunnianWitness))tags.push('Brunnian triple');
    if(loom.order>1)tags.push('rotational symmetry','C'+loom.order+' symmetry');
    return tags;
  }
  const kinds=seed=>seed.type==='group'?seed.seeds.flatMap(kinds):[seed.type??'circle'];
  const types=new Set(config.components.flatMap(c=>kinds(c.seed)));
  const tags=[];
  if(types.has('graph'))tags.push('spatial graphs');
  if(types.has('hopf-link')||types.has('hopfLink'))tags.push('linked seeds');
  if(types.has('torus-knot')||types.has('torusKnot'))tags.push('knotted seeds');
  if([...types].some(t=>['circle','ellipse','polygon','spline'].includes(t)))tags.push('loops');
  const ids=config.components.map(c=>c.id),reach=ids.map(id=>ids.map(other=>id===other||config.rules.some(r=>r.from===id&&r.to===other)));
  for(let k=0;k<ids.length;k++)for(let i=0;i<ids.length;i++)for(let j=0;j<ids.length;j++)reach[i][j]||=reach[i][k]&&reach[k][j];
  if(ids.some((_,i)=>ids.some((__,j)=>i!==j&&reach[i][j]&&reach[j][i])))tags.push('mutual recursion');
  if(validateScaffold(config)?.valid||verifyPortConnections(config).valid)tags.push('connected scaffold');
  if(verifyFamilySymmetry(config).valid&&config.symmetryAction.group.every(g=>determinant(g.matrix)>0))tags.push('rotational symmetry');
  if(config.constructionMode==='condensation')tags.push('retained generations');
  if(config.rules.some(r=>determinant(r.matrix??IDENTITY)<0))tags.push('reflections');
  return tags;
}

// Small numerical projection for cards. The interactive viewer remains the
// authoritative view; this drawing makes no claim about crossings or links.
export function previewDataURL(config){
  const model=loomModel(config);
  if(model)return loomCard(model);
  if(config.presentation?.kind==='sculpture')return sculpturePreview(config);
  const {curves}=completePreview(config,{depth:1,generations:'all',samples:24,maxCurves:600,maxPoints:16000,maxNodes:2000});
  const project=p=>[(p[0]-.65*p[2]),.5*p[0]-.95*p[1]+.55*p[2]];
  const projected=curves.map(c=>({...c,points:c.points.map(project)})),all=projected.flatMap(c=>c.points);
  if(!all.length)return '';
  const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const scale=190/Math.max(maxX-minX,maxY-minY,.01),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220"><g fill="none" stroke-width="1.1" opacity=".85">${projected.map(c=>`<path stroke="${c.generation?'#9ebda9':'#e7c88c'}" d="${c.points.map((p,i)=>`${i?'L':'M'}${(150+(p[0]-cx)*scale).toFixed(2)},${(110+(p[1]-cy)*scale).toFixed(2)}`).join(' ')}${c.closed?'Z':''}"/>`).join('')}</g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

// All depth-two segments from the recipe, with cool transverse edges and a
// quieter spine. Batch by hue and depth so even 90² edges need only 24 paths.
function loomCard({stages}){
  const first=stages[0],child=stages.at(-1);
  const xy=[],groups=[];
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  const c=Math.cos(-.56),s=Math.sin(-.56),u=Math.sin(.61),v=Math.cos(.61);
  for(const [i,map] of first.rules.entries()){
    const [a,b]=first.edges[i];
    const group=!a[1]&&!a[2]&&!b[1]&&!b[2]?0:a[0]!==b[0]?1:2;
    for(const edge of child.edges){
      groups.push(group);
      for(const p of edge){
        const [x,y,z]=applyAffine(map,p),X=x*c-y*s,Y=(x*s+y*c)*u-z*v,Z=(x*s+y*c)*v+z*u;
        xy.push(X,Y,Z);
        x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);z0=Math.min(z0,Z);z1=Math.max(z1,Z);
      }
    }
  }
  const scale=Math.min(2640/(x1-x0),1870/(y1-y0)),cx=(x1+x0)/2,cy=(y1+y0)/2;
  const paths=Array(24).fill('');
  for(let i=0;i<groups.length;i++){
    const j=i*6;
    const band=Math.min(7,Math.floor(4*(xy[j+2]+xy[j+5]-2*z0)/(z1-z0)));
    const x=k=>Math.round(1500+(xy[k]-cx)*scale),y=k=>Math.round(1100+(xy[k+1]-cy)*scale);
    paths[3*band+groups[i]]+='M'+x(j)+','+y(j)+'L'+x(j+3)+','+y(j+3);
  }
  const colours=['#b2bdac','#f4c67c','#8bdbce'],width=Math.min(14,8.6*Math.sqrt(3000/groups.length));
  const art=paths.map((d,i)=>d?'<path d="'+d+'" opacity="'+((.48+.074*Math.floor(i/3))*(i%3===0?.72:1)).toFixed(2)+'" stroke="'+colours[i%3]+'"/>':'').join('');
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3000 2200"><g fill="none" stroke-linecap="round" stroke-width="'+width.toFixed(1)+'">'+art+'</g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

// A small projection of actual finite-word samples for sculptural cards.
// It deliberately shows the distribution, rather than claiming an exact boundary.
function sculpturePreview(config){
  const sample=sampleAttractor(config,{depth:4,maxPoints:1800});
  const points=sample.points.map(p=>({x:p[0]-.65*p[2],y:.5*p[0]-.95*p[1]+.55*p[2],z:.4*p[0]+.6*p[1]+.8*p[2]}));
  const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y)),minZ=Math.min(...points.map(p=>p.z)),maxZ=Math.max(...points.map(p=>p.z));
  const scale=185/Math.max(maxX-minX,maxY-minY,.01),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220"><g>${points.sort((a,b)=>a.z-b.z).map(p=>{const light=36+34*(p.z-minZ)/Math.max(maxZ-minZ,.001);return `<circle cx="${(150+(p.x-cx)*scale).toFixed(2)}" cy="${(110+(p.y-cy)*scale).toFixed(2)}" r="2.4" fill="hsl(34 42% ${light.toFixed(1)}%)"/>`;}).join('')}</g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
