import selection from './loom-selection.json' with {type:'json'};
import {latticeCode} from './loom-lattice.js';
import {layoutInfo} from './hopf-geometry.js';
import {createLoom,loomFacts} from './hopf-loom.js';

export const graphReport=selection.report;
export function graphEntry({trial,layout}){
  const config=createLoom({layout,roll:70}),facts=loomFacts(config);
  const {metrics:m}=facts.stages[0],info=layoutInfo(layout);
  return {id:config.id,name:info.name,config,graphTrial:trial,description:info.description,
    tags:[facts.order>1?'C'+facts.order+' symmetry':'Free layout',
      m.linkedPairs===1?'1 linked pair':m.linkedPairs+' linked pairs',
      m.cycles+' cycles',info.kind,info.disjoint?'Separate frames':'Shared vertices','Lattice graphs','linked loops']};
}
export const graphPicks=()=>selection.picks.map(graphEntry);

export function parseGraphIndex(text){
  const rows=text.trim().split(/\r?\n/).map(line=>{
    const [trial,layout,edges,span,cycles,frames,pairs,separate,kind,score]=line.split(',');
    if(!latticeCode(layout)||!Number.isSafeInteger(+trial)||!Number.isFinite(+score))throw Error('Invalid graph index');
    return {trial:+trial,layout,edges:+edges,span:+span,cycles:+cycles,frames:+frames,pairs:+pairs,
      disjoint:separate==='1',kind,order:Number(layout[2]),distance:+score/1e6};
  });
  if(rows.length!==graphReport.kept)throw Error('Incomplete graph index');
  return rows;
}
export function matchingGraphs(rows,{order,kind,contact,maps,sort}){
  const result=rows.filter(g=>(!order||g.order===Number(order))&&(!kind||g.kind===kind)&&
    (!contact||g.disjoint===(contact==='separate'))&&(!maps||(
      maps==='small'?g.edges<=36:maps==='sixty'?g.edges===60&&g.span===8:
      maps==='over'?g.edges>g.span**2:maps==='simple'?g.edges===28&&g.span===8:g.edges<=Number(maps))));
  const rank={small:g=>-g.edges,links:g=>g.pairs,cycles:g=>g.cycles,dimension:g=>Math.log(g.edges)/Math.log(g.span),
    distance:g=>g.distance,trial:g=>-g.trial}[sort]??(g=>(Math.imul(0x9e3779b1,g.trial)>>>0));
  return result.sort((a,b)=>rank(b)-rank(a)||a.trial-b.trial);
}
