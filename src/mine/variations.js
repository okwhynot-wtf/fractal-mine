import {analyzeConfig,generate,validateConfig} from '../engine/index.js';
import {validateScaffold,portSimilarity} from '../engine/scaffold.js';
import {IDENTITY,determinant,matMul,rotation} from '../engine/math.js';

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
    config.grammarMutated=true;config.reference=false;config.verifiedReference=false;
    config.symmetry={label:'Not assessed after variation',verified:false,order:1};
  }
  return config;
}

export function tagsFor(config){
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
  if(validateScaffold(config)?.valid)tags.push('connected scaffold');
  if(config.constructionMode==='condensation')tags.push('retained generations');
  if(config.rules.some(r=>determinant(r.matrix??IDENTITY)<0))tags.push('reflections');
  return tags;
}

// Small numerical projection for cards. The interactive viewer remains the
// authoritative view; this drawing makes no claim about crossings or links.
export function previewDataURL(config){
  const {curves}=generate(config,{depth:1,generations:'all',samples:24,maxCurves:180,maxPoints:8000,maxNodes:2000});
  const project=p=>[(p[0]-.65*p[2]),.5*p[0]-.95*p[1]+.55*p[2]];
  const projected=curves.map(c=>({...c,points:c.points.map(project)})),all=projected.flatMap(c=>c.points);
  if(!all.length)return '';
  const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const scale=190/Math.max(maxX-minX,maxY-minY,.01),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220"><g fill="none" stroke-width="1.1" opacity=".85">${projected.map(c=>`<path stroke="${c.generation?'#9ebda9':'#e7c88c'}" d="${c.points.map((p,i)=>`${i?'L':'M'}${(150+(p[0]-cx)*scale).toFixed(2)},${(110+(p[1]-cy)*scale).toFixed(2)}`).join(' ')}${c.closed?'Z':''}"/>`).join('')}</g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
