/** Run with node scripts/loom-graphs.mjs. Pass --table for a local file
 * containing all retained graph descriptors for further comparisons. */
import {mkdir,writeFile} from 'node:fs/promises';
import {seededRandom} from '../src/discovery/novelty.js';
import {candidate,crossedFrames,growFrames,graphArchive,compareToArchive} from '../src/mine/graph-discovery.js';
import {createLoom} from '../src/families/hopf-loom.js';
import {verifyFamilySymmetry} from '../src/families/symmetry.js';
import selection from '../src/families/loom-selection.json' with {type:'json'};

const seed=19331,draws=18000,rng=seededRandom(seed);
const all=graphArchive(),reference=graphArchive(),rows=[];
const report={seed,draws,grid:0,attempts:0,invalidGrowth:0,tooLarge:0,repeated:0,kept:0,profiles:0,disjoint:0,orders:{1:0,2:0,4:0}};
function test(id,source){
  report.attempts++;
  if(!id){report.invalidGrowth++;return;}
  const g=candidate(id);
  if(!g){report.tooLarge++;return;}
  if(all.keys.has(g.key)){report.repeated++;return;}
  const {distance,nearest}=compareToArchive(g,reference);
  all.remember(g);
  const {key,...summary}=g;
  rows.push({...summary,trial:report.attempts,source,distance,nearest});
  report.kept++;report.orders[g.order]++;
  if(g.links.disjoint)report.disjoint++;
}
for(const id of crossedFrames()){test(id,'enumeration');report.grid++;}
for(let i=0;i<draws;i++)test(growFrames(rng,[4,2,1][i%3]),'growth');
report.profiles=new Set(rows.map(r=>r.signature)).size;
console.log(report);
if(process.argv.includes('--table')){
  await mkdir('.local',{recursive:true});
  await writeFile('.local/graph-survey.json',JSON.stringify({report,rows}));
}
// Ship the compact geometry and filter fields only. Previews and complete
// maps are generated on demand. Keep original trial numbers stable.
const index=rows.map(({trial,id,m,links,frames,distance})=>
  [trial,id,m.edges,m.span,m.cycles,frames,m.linkedPairs,+links.disjoint,links.kind,Math.round(distance*1e6)].join(',')).join('\n')+'\n';
if(process.argv.includes('--index'))await writeFile('public/research/loom-index.csv',index);
const checked=new Set();
for(const pick of selection.picks){
  const row=rows.find(r=>r.id===pick.layout);
  if(!row||row.trial!==pick.trial||checked.has(pick.layout))throw Error('Missing or duplicate selection '+pick.name);
  const cfg=createLoom(pick);
  if(row.order>1&&!verifyFamilySymmetry(cfg).valid)throw Error('Failed rotation check '+pick.name);
  checked.add(pick.layout);
  console.log(row.trial,pick.name,row.id,row.m.edges,row.links.kind,row.m.linkedPairs,row.m.cycles,row.nearest);
}
if(selection.report&&JSON.stringify(selection.report)!==JSON.stringify(report))throw Error('Survey counts changed');
