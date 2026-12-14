import study from './loom-picks.json' with {type:'json'};
import {createLoom,loomFacts,patterns} from './hopf-loom.js';

import {gridParameters} from './loom-grid.js';
export {study};

// Trial numbers follow the source grid. Mix the browsing order so the first
// page samples different layouts even before any filters have been chosen.
let rows,byTrial;
export function sweepRows(){
  if(!rows){
    const skipped=new Set(study.omitted);
    rows=Array.from(gridParameters(),(p,i)=>({...p,trial:i+1})).filter(p=>!skipped.has(p.trial));
    byTrial=new Map(rows.map(p=>[p.trial,p]));
    const key=n=>Math.imul(n,0x9e3779b1)>>>0;
    rows.sort((a,b)=>key(a.trial)-key(b.trial));
  }
  return rows;
}
export function trialEntry(number){
  sweepRows();
  const p=byTrial.get(number);
  if(!p)return null;
  const config=createLoom(p);
  const tags=[patterns.find(x=>x.value===p.pattern).label,'Spine +'+p.extension,
    p.alternate==='none'?'One layout':'Return '+p.returnRoll+'°','Hopf Loom','linked loops'];
  return {id:config.id,config,name:config.name,tags,trial:number};
}
export function equalDimensionEntries(){
  const controls=sweepRows().filter(p=>p.alternate==='none'&&p.pattern==='uniform'&&!p.extension&&!p.roll)
    .sort((a,b)=>a.trial-b.trial);
  return controls.map(({trial})=>trialEntry(trial)).filter(e=>e.config.rules.length===28).map(e=>{
    const {portBridges,liveEdges}=loomFacts(e.config).stages[0].metrics;
    return {...e,tags:[portBridges+' bottlenecks',liveEdges+' live edges','D 1.6025',...e.tags]};
  });
}

export function loomEntries(){
  return study.picks.map(({parameters,nearest},i)=>{
    const config=createLoom(parameters),facts=loomFacts(config);
    const tag=facts.order>1?'C'+facts.order+' symmetry':'Free layout';
    const pairing=facts.stages.length===2;
    const pattern=patterns.find(p=>p.value===parameters.pattern).label;
    const name=pairing?facts.stages.map(s=>s.name).join(' → '):config.name;
    const tags=[tag,pairing?'Alternating':pattern,pairing?parameters.roll+'° / '+parameters.returnRoll+'°':'D '+facts.dimension.toFixed(3),
      'Hopf Loom','linked loops',...facts.stages.map(s=>s.name),...(facts.stages.some(s=>s.metrics.brunnianWitness)?['Brunnian triple']:[])];
    return {id:config.id,name,config,tags,description:facts.stages.map(s=>s.description).join(' '),nearest,studyIndex:i};
  });
}
