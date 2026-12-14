/** Deterministic grid and a farthest-first selection from unlike layout pairs.
 * Run with node scripts/loom-study.mjs. The browser compiles these same recipes. */
import {writeFile} from 'node:fs/promises';
import {createLoom,layouts,loomKey,patterns,loomFacts} from '../src/families/hopf-loom.js';
import {loomDescriptor,loomDistance,LOOM_EVALUATOR} from '../src/mine/hopf-search.js';
import {verifyFamilySymmetry} from '../src/families/symmetry.js';
import {analyzeConfig} from '../src/engine/analysis.js';

import {gridRolls as rolls,gridParameters} from '../src/families/loom-grid.js';
const visited=new Set(),pool=[],omitted=[];
const report={evaluator:LOOM_EVALUATOR,attempted:0,singles:0,alternating:0,duplicates:0,retained:0,
  layouts:layouts.length,rolls,patterns:patterns.map(p=>p.value),commonSymmetry:{},dimension:[Infinity,0]};
function inspect(p){
  const c=createLoom(p),key=loomKey(c);
  report.attempted++;
  if(visited.has(key)){report.duplicates++;omitted.push(report.attempted);return;}
  visited.add(key);
  const f=loomFacts(c);
  if(!f || c.rules.length>192 || !f.stages.every(s=>s.metrics.linkedPairs>0))throw Error(c.id);
  report.retained++;report[f.stages.length===2?'alternating':'singles']++;
  report.commonSymmetry[f.order]=(report.commonSymmetry[f.order]??0)+1;
  report.dimension[0]=Math.min(report.dimension[0],f.dimension);
  report.dimension[1]=Math.max(report.dimension[1],f.dimension);
  if(f.stages.length===2&&p.extension===0&&p.roll!==0)
    pool.push({parameters:c.design.parameters,metrics:{loom:loomDescriptor(c)},nearest:Infinity});
}
for(const params of gridParameters())inspect(params);

// Include one example for each graph and both unrolled controls.
const controls=[
  {layout:'fourfold',roll:70},{layout:'triaxial',roll:30,pattern:'counter'},
  {layout:'chain',roll:22.5,pattern:'helix'},{layout:'crown',roll:15,pattern:'weave'},
  {layout:'lantern',roll:45},{layout:'cascade',roll:30,pattern:'counter'},
  {layout:'twin',roll:60,pattern:'helix'},{layout:'simple',roll:0},
  {layout:'fourfold',roll:0},{layout:'tall',roll:45,pattern:'weave'},
  {layout:'uneven',roll:70,extension:16},{layout:'offset-left',roll:15},{layout:'offset-right',roll:15}
];
const chosen=[],seenA=new Set(),seenB=new Set();
function admit(p,nearest=null){
  const c=createLoom(p),f=loomFacts(c);
  if(!visited.has(loomKey(c))||!analyzeConfig(c).contractive||(f.order>1&&!verifyFamilySymmetry(c).valid))throw Error(c.id);
  const current={metrics:{loom:loomDescriptor(c)}};
  chosen.push({parameters:c.design.parameters,nearest});
  for(const other of pool)other.nearest=Math.min(other.nearest,loomDistance(current,other));
}
controls.forEach(p=>admit(p));
while(chosen.length<20){
  const eligible=pool.filter(({parameters:p})=>!seenA.has(p.layout)&&!seenB.has(p.alternate));
  const best=eligible.reduce((a,b)=>b.nearest>a.nearest+1e-12?b:a);
  seenA.add(best.parameters.layout);seenB.add(best.parameters.alternate);
  admit(best.parameters,Number(best.nearest.toFixed(6)));
}
report.picks=chosen;
await writeFile(new URL('../src/families/loom-picks.json',import.meta.url),JSON.stringify({...report,omitted},null,2)+'\n');
console.log(report);
console.table(chosen.slice(controls.length).map(({parameters:p,nearest})=>({...p,nearest})));
