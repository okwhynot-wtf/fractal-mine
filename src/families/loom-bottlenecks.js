import {makeGraph} from './hopf-geometry.js';

// There is a complete path on the x-axis. Only a spine edge can be required
// by every path. Remove one at a time and check for an actual detour.
export function requiredDigits({edges,span}){
  const graph=new Map();
  function connect(a,b,i){
    if(!graph.has(a))graph.set(a,[]);
    graph.get(a).push([b,i]);
  }
  edges.forEach(({a,b},i)=>{
    const u=a.join(),v=b.join();
    connect(u,v,i);connect(v,u,i);
  });
  const digits=[];
  for(let d=0;d<span;d++){
    const start=[d,0,0].join(),end=[d+1,0,0].join();
    const skip=graph.get(start).find(([v])=>v===end)[1];
    const reached=new Set([start]);
    for(const u of reached){
      for(const [v,i] of graph.get(u))if(i!==skip)reached.add(v);
      if(reached.has(end))break;
    }
    if(!reached.has(end))digits.push(d);
  }
  return digits;
}

// Successive axis maps have no reversal, so these are mixed-radix digits
// of precisely the mandatory finite edges. Group adjacent edges for display.
export function bottleneckTrace(facts,depth){
  if(!Number.isInteger(depth)||depth<1||depth>3)throw Error('Choose a visible Loom generation from 1 to 3.');
  const alphabet=facts.stages.map(s=>{
    const digits=requiredDigits(makeGraph(s.id,s.span));
    if(digits.length!==s.metrics.portBridges)throw Error('Inconsistent bridge counts');
    return digits;
  });
  const perPeriod=alphabet.reduce((n,d)=>n*d.length,1);
  let cells=[0],total=1;
  const levels=[];
  for(let i=0;i<depth;i++){
    const t=i%alphabet.length,{span}=facts.stages[t];
    cells=cells.flatMap(prefix=>alphabet[t].map(d=>prefix*span+d));
    total*=span;
    const runs=[];
    for(const x of cells){
      if(runs.at(-1)?.[1]===x)runs.at(-1)[1]++;
      else runs.push([x,x+1]);
    }
    levels.push({total,count:cells.length,runs});
  }
  return {dimension:Math.log(perPeriod)/Math.log(facts.zoom),perPeriod,levels};
}
