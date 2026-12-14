import test from 'node:test';
import assert from 'node:assert/strict';
import { layouts, makeGraph, hasLoomTriple } from '../src/families/hopf-geometry.js';
import { IDENTITY, determinant, matMul, matVec, transpose, sub } from '../src/engine/math.js';
import { linkingNumber } from '../src/engine/topology.js';

const key = (a,b) => [String(a),String(b)].sort().join('|');
const T = [1,0,0, 0,0,-1, 0,1,0];
const step = {1:IDENTITY, 2:matMul(T,T), 4:T};
const compare = (a,b) => a[0]-b[0] || a[1]-b[1] || a[2]-b[2];
const increasing = (a,b) => compare(a,b)<0 ? [a,b] : [b,a];
const compareEdges = ([a,b],[c,d]) => compare(a,c) || compare(b,d);

function adjacency(edges) {
  const adj = new Map();
  for(const {a,b} of edges) {
    for(const [p,q] of [[a,b],[b,a]]) {
      const point = String(p);
      if(!adj.has(point)) adj.set(point,new Set());
      adj.get(point).add(String(q));
    }
  }
  return adj;
}

// Independent rational calculation via integer coordinates in units of
// 1/(2q). Return minimum squared slack with denominator (2q²)².
function checkClearance({edges, span}, p,q) {
  let min = Infinity;
  for(const {a,b} of edges.slice(span)) {
    for(const [u,v,r] of [[a,a,0],[b,b,0],[a,b,p]]) {
      const [x,y,z] = u.map((value,k) => (value+v[k])*q);
      const allowance = p*(Math.min(x, 2*q*span-x)-r) - r*q;
      const slack = allowance**2 - (y*y+z*z)*q*q;
      assert.ok(allowance>=0 && slack>=0 && Number.isSafeInteger(slack));
      min = Math.min(min,slack);
    }
  }
  return min;
}

test('Simple and Fourfold reproduce reference counts, oriented maps and clearance',()=>{
  for(const [name, edgeCount, vertices, contacts, negative] of [
    ['simple',28,26,39,0], ['fourfold',60,45,141,18]
  ]) {
    const graph = makeGraph(name), {edges,loops} = graph;
    const adj = adjacency(edges);
    assert.equal(edges.length,edgeCount);
    assert.equal(adj.size,vertices);
    assert.equal([...adj.values()].reduce((sum,v) => sum+v.size*(v.size-1)/2,0),contacts);
    assert.equal(edges.filter(({a,b}) => compare(a,b)>0).length,negative);
    assert.deepEqual(loops[0], [[2,-1,0],[6,-1,0],[6,1,0],[2,1,0],[2,-1,0]]);
    assert.deepEqual(loops[1], [[4,0,-1],[4,2,-1],[4,2,1],[4,0,1],[4,0,-1]]);
    assert.equal(checkClearance(graph,2,3),67);
  }
});

test('every span has a connected unit lattice graph and common circular envelope',()=>{
  for(const {id,minSpan,order} of layouts) {
    const original = makeGraph(id);
    for(let offset=0; offset<=8; offset++) {
      const span = minSpan+2*offset;
      const graph = makeGraph(id,span), {edges} = graph;
      assert.equal(graph.span,span);
      assert.equal(graph.order,order);
      assert.equal(graph.beta,9/10);
      assert.equal(hasLoomTriple(graph),id==='triaxial');
      assert.ok(edges.length<=96);
      assert.equal(edges.length,original.edges.length+2*offset);
      assert.equal(new Set(edges.map(({a,b}) => key(a,b))).size,edges.length);
      for(let i=0; i<span; i++) assert.deepEqual(edges[i],{a:[i,0,0],b:[i+1,0,0],Q:IDENTITY,orbit:i});
      for(let i=span; i<edges.length; i++) {
        const {a,b,Q,orbit} = edges[i], old = original.edges[i-2*offset];
        assert.ok([...a,...b,...Q].every(Number.isInteger));
        assert.deepEqual(sub(a,old.a),[offset,0,0]);
        assert.deepEqual(sub(b,old.b),[offset,0,0]);
        assert.deepEqual(Q,old.Q);
        assert.equal(orbit,old.orbit+2*offset);
        assert.deepEqual(matVec(Q,[1,0,0]),sub(b,a));
        assert.deepEqual(matMul(Q,transpose(Q)),IDENTITY);
        assert.equal(determinant(Q),1);
      }
      const adj = adjacency(edges), seen = new Set(['0,0,0']);
      for(const p of seen) for(const q of adj.get(p)) seen.add(q);
      assert.equal(seen.size,adj.size);
      assert.equal(adj.get('0,0,0').size,1);
      assert.equal(adj.get(span+',0,0').size,1);
      checkClearance(graph,9,10);
    }
  }
});

test('each orbit starts with the least edge and preserves its conjugated directed maps',()=>{
  for(const {id,order} of layouts) {
    const {edges,span} = makeGraph(id), R = step[order];
    let previous;
    for(let i=span; i<edges.length; i+=order) {
      const first = edges[i], pair = [first.a,first.b];
      assert.ok(compare(first.a,first.b)<0);
      const [x,y,z] = sub(first.b,first.a);
      assert.deepEqual(first.Q,x ? IDENTITY : y ? [0,-1,0, 1,0,0, 0,0,1] : [0,0,-1, 0,1,0, 1,0,0]);
      assert.equal(x+y+z,1);
      if(previous) assert.ok(compareEdges(previous,pair)<0);
      previous=pair;
      for(let j=0; j<order; j++) {
        const {a,b,Q,orbit} = edges[i+j], next = edges[i+(j+1)%order];
        assert.ok(compareEdges(pair,increasing(a,b))<=0);
        assert.equal(orbit,span+(i-span)/order);
        assert.deepEqual(next.a,matVec(R,a));
        assert.deepEqual(next.b,matVec(R,b));
        assert.deepEqual(next.Q,matMul(matMul(R,Q),transpose(R)));
      }
    }
  }
});

test('all designated loops survive in the lattice and independent projections confirm every pair',()=>{
  for(const {id} of layouts) {
    const {edges,loops,pairs} = makeGraph(id);
    const graph = new Set(edges.map(({a,b}) => key(a,b)));
    for(const loop of loops) {
      assert.deepEqual(loop[0],loop.at(-1));
      assert.equal(loop.length,5);
      assert.equal(new Set(loop.map(String)).size,4);
      for(let j=0;j<4;j++) {
        const [a,b]=increasing(loop[j],loop[j+1]), delta=sub(b,a);
        assert.equal(delta.filter(n=>n!==0).length,1);
        const unit=delta.map(Math.sign);
        for(let i=0; i<Math.max(...delta); i++) {
          const at=t=>a.map((x,k)=>x+unit[k]*t);
          assert.ok(graph.has(key(at(i),at(i+1))));
        }
      }
    }
    const confirmed = [];
    for(let i=0; i<loops.length; i++) for(let j=i+1; j<loops.length; j++) {
      const result=linkingNumber(loops[i],loops[j]);
      if(result.minDistance===0) continue;
      assert.ok(result.reliable);
      if(result.value!==0) {
        assert.equal(Math.abs(result.value),1);
        confirmed.push([i,j]);
      }
    }
    assert.ok(confirmed.length);
    assert.deepEqual(confirmed,pairs,id);
  }
});

test('new arrangements distinguish a chain, a star and two collars around four rails',()=>{
  const chain=makeGraph('chain'), crown=makeGraph('crown'), lantern=makeGraph('lantern');
  for(const {loops} of [chain,crown]) {
    assert.equal(loops.length,5);
    for(let i=0; i<loops.length; i++) for(let j=i+1; j<loops.length; j++)
      assert.ok(linkingNumber(loops[i],loops[j]).reliable);
  }
  assert.deepEqual(chain.pairs,[[0,1],[1,2],[2,3],[3,4]]);
  assert.deepEqual(crown.pairs,[[0,1],[0,2],[0,3],[0,4]]);
  assert.equal(lantern.pairs.length,8);
  assert.equal(lantern.loops.length,6);
  assert.equal(makeGraph('cascade').pairs.length,4);
});

test('Three planes preserves the three pairwise split rectangles and two separate Hopf witnesses',()=>{
  const {span,loops,pairs} = makeGraph('triaxial');
  const centered = loops.slice(0,3).map(loop => loop.slice(0,4).map(([x,y,z]) => [x-span/2,y,z]));
  assert.deepEqual(centered,[
    [[-3,-1,0],[3,-1,0],[3,1,0],[-3,1,0]],
    [[0,-2,-1],[0,2,-1],[0,2,1],[0,-2,1]],
    [[-1,0,-2],[1,0,-2],[1,0,2],[-1,0,2]]
  ]);
  // In cyclic order each flat disk misses the next loop. Each pair splits.
  // For the full triple, leave the first disk flat and bow the second disk
  // to x = 4 min(1, 2-|y|) (1-|z|). Its x is 4 everywhere above the first
  // disk, so these two disks are disjoint. Going up x=1 then down x=-1 the
  // third loop crosses them at z=-3/4, 0, 3/4, 0, giving the commutator
  // B A B^-1 A^-1 in the unlink complement. Pair counts alone miss this.
  for(let i=0; i<3; i++) assert.equal(linkingNumber(loops[i],loops[(i+1)%3]).value,0);
  assert.deepEqual(pairs,[[0,3],[0,4]]);
});

test('the triple witness needs the 40 specific unit edges and ignores labels and axis choices',()=>{
  const graph=makeGraph('triaxial');
  const boundary=[];
  for(const loop of graph.loops.slice(0,3)) for(let i=0;i<4;i++) {
    const a=loop[i], b=loop[i+1], delta=sub(b,a), unit=delta.map(Math.sign);
    const point=t=>a.map((x,k)=>x+t*unit[k]);
    for(let j=0;j<Math.max(...delta.map(Math.abs));j++) boundary.push({a:point(j),b:point(j+1)});
  }
  assert.equal(boundary.length,40);
  for(const permutation of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]) {
    const move=p=>permutation.map((k,i)=>(i===1?-1:1)*p[k]+10*i);
    const edges=boundary.map(({a,b})=>({a:move(b),b:move(a)})).reverse();
    assert.ok(hasLoomTriple({edges}));
  }
  for(const {a,b} of boundary) {
    const edges=graph.edges.filter(e=>key(e.a,e.b)!==key(a,b));
    assert.equal(hasLoomTriple({...graph,edges}),false);
  }
});

test('unsupported spans and identifiers fail early and each build is independent',()=>{
  for(const span of [null,NaN,Infinity,7,9,6,8.5,26,'8']) assert.throws(()=>makeGraph('simple',span));
  assert.throws(()=>makeGraph('unknown'));
  const modified=makeGraph('fourfold');
  modified.edges[0].a[0]=4;
  modified.loops[0][0][0]=5;
  const original=makeGraph('fourfold');
  assert.equal(original.edges[0].a[0],0);
  assert.equal(original.loops[0][0][0],2);
});
