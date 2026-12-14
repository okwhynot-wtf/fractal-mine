import {layoutInfo} from '../families/hopf-geometry.js';
import {createLoom,loomFacts,layouts,patterns} from '../families/hopf-loom.js';
import {graphFeatures,graphVector} from '../families/hopf-metrics.js';

export const LOOM_EVALUATOR='hopf-wiring-v1';
const polar=(a,k)=>[Math.cos(a*k*Math.PI/180),Math.sin(a*k*Math.PI/180)];
const average=list=>list.reduce((a,b)=>a+b,0)/list.length;

// Circular measurements respect the child's common rotation symmetry.
export const loomFeatures=[
  ...graphFeatures.map(f=>({...f,weight:f.weight*1.25})),
  {key:'alignment',label:'Alignment of successive copies',weight:1},
  {key:'turn',label:'Direction of the turn',weight:.75},
  {key:'coherence',label:'Consistency of child turns',weight:1},
  {key:'phase',label:'Step-to-step twist along the spine',weight:1},
  {key:'reach',label:'Proportion of off-axis edges',weight:1},
];
function vector({metrics,angles,span},order){
  const phases=angles.map(a=>polar(a,order));
  const x=average(phases.map(p=>p[0])),y=average(phases.map(p=>p[1]));
  const steps=angles.slice(1,span).map((a,i)=>polar(a-angles[i],order)[0]);
  return [...graphVector(metrics),(1+x)/2,(1+y)/2,Math.min(1,Math.hypot(x,y)),(1-average(steps))/2,
    1-span/metrics.edges];
}
export function loomDescriptor(config){
  const facts=loomFacts(config);
  if(!facts)return null;
  const {stages,order,dimension}=facts;
  const vectors=stages.map(s=>vector(s,order));
  return {version:LOOM_EVALUATOR,dimension,vectors,
    stages:stages.map(({id,metrics})=>({id,...metrics}))};
}

// Compare a repeated layout as A,A. A redundant presentation gets no bonus.
export function loomDistance(a,b,differences){
  const x=a?.metrics?.loom,y=b?.metrics?.loom;
  if(x?.version!==LOOM_EVALUATOR||y?.version!==LOOM_EVALUATOR)return null;
  let sum=0,total=0;
  for(let s=0;s<2;s++){
    const u=x.vectors[s]??x.vectors[0],v=y.vectors[s]??y.vectors[0];
    for(let i=0;i<loomFeatures.length;i++){
      const {key,label,weight}=loomFeatures[i];
      const delta=u[i]-v[i],w=weight*(s===0?.6:.4);
      total+=w;sum+=w*delta*delta;
      if(differences&&Math.abs(delta)>1e-8){
        const name='loom-'+key;
        const two=x.vectors.length>1||y.vectors.length>1;
        differences.push({name,label:label+(two?(s?' · second layout':' · first layout'):''),
          value:u[i],neighbourValue:v[i],difference:delta,weightedContribution:w*delta*delta});
      }
    }
  }
  if(differences)for(const d of differences)d.weightedContribution/=total;
  return Math.sqrt(sum/total);
}
const pick=(list,rng)=>list[Math.floor(rng()*list.length)];
export function mutateLoom(original,rng,id,parentId,ruleMode,symmetryMode){
  const before=original.design.parameters,p={...before};
  const exploring=ruleMode==='explore';
  const balanced=id=>id==='none'||layoutInfo(id).order>1;
  const canGuide=exploring||balanced(p.layout)&&balanced(p.alternate);
  const guide=symmetryMode==='strict'||(symmetryMode==='prefer'&&canGuide&&rng()<.9);
  const branch=guide?'symmetry-preserving':symmetryMode==='prefer'&&canGuide?'deliberate-unrestricted':'unrestricted';
  const palette=layouts.filter(l=>!guide||l.order>1);
  const other=id=>pick(palette.filter(l=>l.id!==id),rng).id;
  const turn=()=>pick([15,22.5,30,45,60,72,90,Math.round(rng()*360)/2],rng)*(rng()<.5?-1:1);
  if(exploring){
    if((guide&&!balanced(p.layout))||rng()<.43)p.layout=other(p.layout);
    if((guide&&!balanced(p.alternate))||rng()<.48){
      p.alternate=p.alternate!=='none'&&rng()<.35?'none':other(p.layout);
      p.returnRoll=turn();
    }
  }
  if(rng()<.36)p.pattern=pick(patterns.filter(x=>x.value!==p.pattern),rng).value;
  if(rng()<.4)p.extension=pick([0,0,2,4,6,8,12,16].filter(n=>n!==p.extension),rng);
  const key=p.alternate!=='none'&&rng()<.36?'returnRoll':'roll';
  p[key]=rng()<.45?turn():((p[key]+Math.round(rng()*160-80)/2+540)%360)-180;
  const config=createLoom(p);
  config.id=id;
  const after=config.design.parameters;
  const changes=Object.keys(after).filter(k=>before[k]!==after[k]).map(key=>({key,before:before[key],after:after[key],
    structural:['layout','alternate','pattern','extension'].includes(key)}));
  const kind=changes.some(c=>c.structural)?'loom-structure':'loom-roll';
  config.lastMutation={parent:parentId,operations:[kind],familyId:config.family,familyVersion:'v4',changes};
  return {config,kind,familyId:config.family,changes,branch};
}
