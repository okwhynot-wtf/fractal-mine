import test from 'node:test';
import assert from 'node:assert/strict';
import {layouts,makeGraph} from '../src/families/hopf-geometry.js';
import {loomFacts,createLoom} from '../src/families/hopf-loom.js';
import {requiredDigits,bottleneckTrace} from '../src/families/loom-bottlenecks.js';
import {loomModel,bridgePreview} from '../src/mine/loom-preview.js';

test('deleting spine edges agrees with low-link traversal across every Loom span',()=>{
  for(const {id:layout} of layouts)for(let extension=0;extension<=16;extension+=2){
    const f=loomFacts(createLoom({layout,extension})),s=f.stages[0];
    const t=bottleneckTrace(f,2);
    assert.equal(t.perPeriod,s.metrics.portBridges);
    assert.ok(t.dimension>0&&t.dimension<1);
    for(const {runs,count,total} of t.levels){
      assert.equal(runs.reduce((a,[x,y])=>a+y-x,0),count);
      assert.ok(runs.every(([x,y],i)=>0<=x&&x<y&&y<=total&&(!i||x>runs[i-1][1])));
    }
  }
});

test('equal dimension and edge count can hide unequal sets of compulsory points',()=>{
  const simple=loomFacts(createLoom({layout:'simple',roll:0}));
  const tall=loomFacts(createLoom({layout:'tall',roll:0}));
  assert.equal(simple.maps,tall.maps);
  assert.equal(simple.dimension,tall.dimension);
  assert.deepEqual(requiredDigits(makeGraph('simple')),[0,1,6,7]);
  assert.deepEqual(requiredDigits(makeGraph('tall')),[0,1,2,5,6,7]);
  assert.deepEqual(bottleneckTrace(simple,3).levels.map(x=>x.count),[4,16,64]);
  assert.deepEqual(bottleneckTrace(tall,3).levels.map(x=>x.count),[6,36,216]);
});

test('alternation multiplies compulsory counts and the overlay keeps their exact positions',()=>{
  const c=createLoom({layout:'simple',alternate:'tall',roll:37.5,returnRoll:-5,pattern:'helix'});
  const t=bottleneckTrace(loomFacts(c),3);
  assert.equal(t.dimension,Math.log(24)/Math.log(64));
  assert.deepEqual(t.levels.map(x=>x.count),[4,24,96]);
  const curves=bridgePreview(loomModel(c),t);
  assert.equal(curves.length,28**3);
  const overlay=curves.batches.at(-1);
  assert.ok(overlay.highlight);
  const expected=[];
  for(let i=0;i<512;i++)if([0,1,6,7].includes(i>>6)&&![3,4].includes((i>>3)&7)&&[0,1,6,7].includes(i&7))expected.push(i);
  assert.deepEqual(overlay.edges.flatMap(([[a],[b]])=>Array.from({length:512*(b-a)},(_,i)=>512*a+i)),expected);
});
