// Run with node scripts/check-loom-graphs.mjs after rebuilding the index.
// Compare the shipped data with the generator and verify the marked pairs
// using direct intersections with spanning disks rather than box ordering.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {parseGraphIndex,graphPicks} from '../src/families/loom-atlas.js';
import {createLoom,loomFacts} from '../src/families/hopf-loom.js';
import {makeGraph} from '../src/families/hopf-geometry.js';
import {describeLinks,disjointFrames} from '../src/families/loom-lattice.js';
import {verifyFamilySymmetry} from '../src/families/symmetry.js';
import {graphArchive,latticeKey,profileGraph,wiringDistance} from '../src/mine/graph-discovery.js';
import {mine} from '../src/mine/search.js';

function intersection(A,B){
  const axes=[0,1,2],coords=axes.map(k=>A.map(p=>p[k]));
  const normal=coords.findIndex(xs=>new Set(xs).size===1),h=A[0][normal];
  let net=0;
  for(let i=1;i<B.length;i++){
    const a=B[i-1],b=B[i];
    if((a[normal]-h)*(b[normal]-h)<0&&axes.every(k=>k===normal||
      Math.min(...coords[k])<a[k]&&a[k]<Math.max(...coords[k])))net+=Math.sign(b[normal]-a[normal]);
  }
  return Math.abs(net);
}
async function validate(){
  const rows=parseGraphIndex(await readFile(new URL('../public/research/loom-index.csv',import.meta.url),'utf8'));
  const keys=graphArchive().keys;
  let pairs=0,rotations=0;
  for(const row of rows){
    const {layout,order,edges,span,cycles,frames,kind,disjoint}=row;
    const g=makeGraph(layout),config=createLoom({layout,roll:70}),facts=loomFacts(config);
    const key=latticeKey(g);
    assert.ok(!keys.has(key));keys.add(key);
    assert.equal(facts.order,order);
    assert.equal(facts.maps,edges);
    assert.equal(facts.zoom,span);
    assert.equal(facts.stages[0].metrics.cycles,cycles);
    assert.equal(g.loops.length,frames);
    assert.equal(g.pairs.length,row.pairs);
    const info=describeLinks(g);
    assert.equal(info.kind,kind);assert.equal(info.disjoint,disjoint);
    assert.equal(makeGraph(layout,span+16).edges.length,edges+16);
    if(order>1){assert.ok(verifyFamilySymmetry(config).valid);rotations++;}
    for(const [i,j] of g.pairs){
      const A=g.loops[i],B=g.loops[j];
      assert.ok(disjointFrames([A,B]));
      assert.equal(intersection(A,B),1);
      assert.equal(intersection(B,A),1);pairs++;
    }
  }
  console.log({verified:rows.length,rotations,pairs});
}

function benchmark(){
  // Report all accepted graphs rather than cherry-picking the recommendations.
  const table=[];
  for(const seed of [104729,104730,104731,104732])for(const selection of ['random','novelty']){
    const result=mine({parents:graphPicks(),seed,selection,ruleMode:'graphs',rounds:3,population:12,symmetryMode:'prefer'});
    const batch=result.discoveries.map(e=>profileGraph(e.config.parameters.layout));
    const mean=fn=>Number((batch.reduce((s,g)=>s+fn(g),0)/batch.length).toFixed(5));
    table.push({seed,selection,kept:batch.length,scored:result.metadata.graphSearch.scored,
      distinctProfiles:new Set(batch.map(g=>g.signature)).size,
      nearest:mean(a=>Math.min(...batch.filter(b=>b!==a).map(b=>wiringDistance(a,b)))),
      maps:mean(g=>g.m.edges)});
  }
  console.table(table);
}
if(!process.argv.includes('--benchmark'))await validate();
else benchmark();
