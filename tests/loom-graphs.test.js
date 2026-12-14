import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeGraph,layoutInfo,layouts,findLoomTriple} from '../src/families/hopf-geometry.js';
import {decodeLattice,encodeLattice,describeLinks,disjointFrames} from '../src/families/loom-lattice.js';
import {parseGraphIndex,graphPicks,graphReport,graphEntry,matchingGraphs} from '../src/families/loom-atlas.js';
import {loomFacts,createLoom} from '../src/families/hopf-loom.js';
import {familyOf,verifyFamilySymmetry} from '../src/families/catalogue.js';
import {bottleneckTrace} from '../src/families/loom-bottlenecks.js';
import {latticeKey,growFrames,candidate,crossedFrames,profileGraph} from '../src/mine/graph-discovery.js';
import {mine,GRAPH_SEARCH_VERSION} from '../src/mine/search.js';
import {seededRandom} from '../src/discovery/novelty.js';
import {createRecord,decodeShare,buildShareURL} from '../src/mine/records.js';
import {listJourneyCycles} from '../src/mine/journey.js';
import {loomModel,loomPreview} from '../src/mine/loom-preview.js';
import {linkMap} from '../src/mine/link-map.js';

const entries=graphPicks(),index=parseGraphIndex(readFileSync(new URL('../public/research/loom-index.csv',import.meta.url),'utf8'));
const clone=x=>JSON.parse(JSON.stringify(x));

test('bounded lattice encoding rejects degenerate, malformed, oversized or unlinked input',()=>{
  const a=[-2,0,-1,1,0,0],b=[-1,1,0,0,-1,1];
  const id=encodeLattice(4,[b,a]);
  assert.deepEqual(decodeLattice(id),{order:4,boxes:[a,b]});
  assert.throws(()=>encodeLattice(4,[a,a]));
  assert.throws(()=>encodeLattice(3,[a,b]));
  for(const bad of ['g14_999999999999','g11_000000000000','g11_243544354435_','g12_'+'243544'.repeat(9000),
    'g11_354435243544','g12_243544353544','g14_080844084408']){
    assert.throws(()=>createLoom({layout:bad}));
  }
  const config=createLoom({layout:id});
  config.rules[1].matrix[0]+=.01;
  assert.equal(familyOf(config),null);
  assert.equal(loomModel(config),null);
});

test('exact edge key folds reflected copies, rotation and spine padding, with different wiring retained',()=>{
  const original=makeGraph('simple');
  assert.equal(latticeKey(makeGraph('simple',20)),latticeKey(original));
  const turn=([x,y,z])=>[8-x,-z,y];
  assert.equal(latticeKey({edges:original.edges.map(({a,b})=>({b:turn(a),a:turn(b)})).reverse()}),latticeKey(original));
  assert.notEqual(latticeKey(original),latticeKey(makeGraph('tall')));
  const seen=new Set(layouts.map(l=>latticeKey(makeGraph(l.id))));
  for(const e of entries){
    const g=profileGraph(e.config.parameters.layout);
    assert.ok(!seen.has(g.key));seen.add(g.key);
  }
});

test('survey has stable trial IDs, working filters and all twelve exact picks',()=>{
  assert.equal([...crossedFrames()].length,graphReport.grid);
  assert.equal(index.length,8646);
  assert.equal(new Set(index.map(g=>g.trial)).size,index.length);
  assert.equal(new Set(index.map(g=>g.layout)).size,index.length);
  assert.equal(matchingGraphs(index,{contact:'separate'}).length,graphReport.disjoint);
  assert.equal(matchingGraphs(index,{maps:'over'}).length,10);
  assert.equal(matchingGraphs(index,{sort:'small'})[0].edges,23);
  assert.ok(matchingGraphs(index,{kind:'Link cycle',order:'2',contact:'separate'}).some(g=>g.trial===423));
  assert.equal(entries.length,12);
  for(const e of entries)assert.deepEqual(graphEntry(index.find(row=>row.trial===e.graphTrial)),e);
  const comparison=entries.filter(e=>e.config.rules.length===60);
  assert.deepEqual(comparison.map(e=>loomFacts(e.config).stages[0].metrics.cycles),[12,16,20]);
  assert.ok(comparison.every(e=>loomFacts(e.config).zoom===8&&loomFacts(e.config).order===4));
});

// Independent transverse intersection count against the flat rectangular disk.
function piercing(A,B){
  const axes=[0,1,2],vals=k=>A.map(p=>p[k]);
  const n=axes.find(k=>new Set(vals(k)).size===1);
  let crossings=0;
  for(let i=1;i<B.length;i++){
    const a=B[i-1],b=B[i],h=A[0][n];
    if((a[n]-h)*(b[n]-h)<0&&axes.every(k=>k===n||Math.min(...vals(k))<a[k]&&a[k]<Math.max(...vals(k))))
      crossings+=Math.sign(b[n]-a[n]);
  }
  return Math.abs(crossings);
}
test('every reported pair has distinct boundaries and one net piercing in both directions',()=>{
  const rng=seededRandom(19331);
  const ids=new Set(entries.map(e=>e.config.parameters.layout));
  for(let i=0;i<180;i++){
    const id=growFrames(rng,[4,2,1][i%3]);
    if(candidate(id))ids.add(id);
  }
  assert.ok(ids.size>80);
  for(const id of ids){
    const g=makeGraph(id);
    assert.ok(g.pairs.length);
    assert.ok(g.edges.length<=80);
    for(const [i,j] of g.pairs){
      const a=g.loops[i],b=g.loops[j];
      assert.ok(disjointFrames([a,b]));
      assert.equal(piercing(a,b),1);
      assert.equal(piercing(b,a),1);
    }
    assert.ok(describeLinks(g).counts.every(n=>n>0));
  }
  const loop=makeGraph(entries[0].config.parameters.layout);
  assert.deepEqual(describeLinks(loop),{kind:'Link cycle',counts:[2,2,2,2],disjoint:true,connected:true});
  const svg=linkMap(4,loop.pairs);
  assert.equal(svg.match(/<circle/g).length,4);
  assert.equal(svg.match(/<path/g).length,4);
  const triple=findLoomTriple(makeGraph('triaxial'));
  assert.equal(triple.length,3);assert.ok(disjointFrames(triple));
});

test('generated layouts stay editable and verifiable, even when alternating, extended or shared',async()=>{
  for(const e of entries){
    const id=e.config.parameters.layout;
    assert.equal(verifyFamilySymmetry(e.config).valid,layoutInfo(id).order>1);
    assert.ok(listJourneyCycles(e.config).routes.length);
    const c=createLoom({layout:id,extension:16,alternate:'fourfold',roll:-42.5,pattern:'weave',returnRoll:30});
    assert.ok(familyOf(c));
    const facts=loomFacts(c),model=loomModel(c);
    assert.equal(facts.stages[0].metrics.edges,e.config.rules.length+16);
    assert.equal(loomPreview(model,{depth:2}).curves.length,facts.maps);
    assert.ok(bottleneckTrace(facts,3).dimension<=1);
    const record=await createRecord({config:c});
    const saved=await decodeShare(await buildShareURL(record,'https://example.org/'));
    assert.deepEqual(saved,record);
  }
});

test('graph mining selects fresh structures, persists choices and replays exactly',()=>{
  const initial={parents:entries,ruleMode:'graphs',rounds:2,population:5,seed:104729,symmetryMode:'strict'};
  const a=mine(initial);
  assert.equal(a.metadata.searchVersion,GRAPH_SEARCH_VERSION);
  assert.equal(a.discoveries.length,10);
  assert.ok(a.metadata.graphSearch.scored>10);
  assert.ok(a.discoveries.every(r=>r.miningSymmetry.verified));
  const keys=new Set([...entries.map(e=>e.config.parameters.layout),...layouts.map(l=>l.id)].map(id=>latticeKey(makeGraph(id))));
  const b=mine({...initial,archive:{records:a.archiveRecords},seed:104730,symmetryMode:'unrestricted'});
  assert.ok(b.discoveries.some(r=>r.config.symmetry.order===1));
  for(const d of [...a.discoveries,...b.discoveries]){
    const c=d.config,key=latticeKey(makeGraph(c.parameters.layout));
    assert.ok(!keys.has(key));keys.add(key);
    assert.ok(familyOf(c).controls[0].options.some(o=>o.value===c.parameters.layout));
    assert.ok(c.lastMutation.graphSearch.distance>=0);
    assert.equal(c.rules.length<=80,true);
    assert.equal(c.parameters.roll,70);
    assert.equal(d.metrics.generation.truncated,false);
  }
  assert.deepEqual(mine(clone(b.replayOptions)),b);
});
