import test from 'node:test';
import assert from 'node:assert/strict';
import {layouts, makeGraph} from '../src/families/hopf-geometry.js';
import {measureGraph, graphFeatures, graphVector} from '../src/families/hopf-metrics.js';

const close = (actual, expected) =>
  assert.ok(Math.abs(actual-expected) < 1e-10, `${actual} ≠ ${expected}`);

test('the five 28-edge placements have four unit-edge resistances and five distinct profiles', () => {
  const expected = [
    ['simple', 40/7, 20],
    ['tall', 7, 16],
    ['offset-left', 70/11, 18],
    ['offset-right', 70/11, 18],
    ['uneven', 78/11, 18]
  ];
  const rows = expected.map(([id, resistance, liveEdges]) => {
    const row = measureGraph(makeGraph(id));
    assert.deepEqual([row.edges, row.vertices, row.cycles, row.junctions, row.linkedPairs],
      [28,26,3,3,1]);
    close(row.resistance, resistance);
    assert.equal(row.liveEdges, liveEdges);
    return row;
  });
  assert.equal(new Set(rows.map(m => m.resistance)).size, 4);
  assert.equal(new Set(rows.map(m => graphVector(m).join(','))).size, 5);
  close(rows[2].pairSkew, 1/Math.sqrt(2));
  close(rows[3].pairSkew, -1/Math.sqrt(2));
  assert.deepEqual({...rows[2], pairSkew:0}, {...rows[3], pairSkew:0});
});

test('equal witness counts can have different routes, loop sharing and cycle counts', () => {
  const four = measureGraph(makeGraph('fourfold'));
  assert.deepEqual([four.vertices, four.edges, four.cycles, four.maxDegree], [45,60,16,6]);
  // The four length-six side paths share the same terminals as the central
  // length-four route. The symmetric collars have zero potential difference.
  close(four.resistance, 4+1/(1/4+4/6));
  for (const [id, live, fraction] of [
    ['fourfold',32,.5], ['chain',68,.75], ['cascade',38,0]
  ]) {
    const row = measureGraph(makeGraph(id));
    assert.equal(row.linkedPairs, 4);
    assert.equal(row.liveEdges, live);
    assert.equal(row.pairReuse, fraction);
  }
  assert.equal(measureGraph(makeGraph('lantern')).pairReuse, 1);
});

test('the three-plane pattern is measured independently of pair count and labels', () => {
  for (const {id,minSpan} of layouts) {
    const edges = makeGraph(id,minSpan+4).edges;
    const measurement = measureGraph({edges, layout:'triaxial', brunnianWitness:true});
    assert.equal(measurement.linkedPairs, 0, 'no marked pair list supplied');
    assert.equal(measurement.brunnianWitness, Number(id === 'triaxial'));
    const index = graphFeatures.findIndex(f => f.key === 'brunnianWitness');
    assert.equal(graphVector(measurement)[index], measurement.brunnianWitness);
  }
});

test('measurement ignores labels, edge order, rectangle winding and proper changes of frame', () => {
  for (const {id} of layouts) {
    const graph = makeGraph(id), initial = measureGraph(graph);
    const modified = {
      ...graph, layout:'renamed', span:999, order:101,
      edges:graph.edges.map(({a,b}) => ({a:b,b:a})).reverse(),
      loops:graph.loops.map(path => path.slice().reverse()),
      pairs:graph.pairs.map(([i,j]) => [j,i]).reverse()
    };
    assert.deepEqual(measureGraph(modified), initial);
    for (const turn of [([x,y,z]) => [x,-z,y], ([x,y,z]) => [initial.span-x,y,-z]]) {
      const rotated = {...modified,
        edges:modified.edges.map(({a,b}) => ({a:turn(a),b:turn(b)})),
        loops:modified.loops.map(path => path.map(turn))
      };
      assert.deepEqual(measureGraph(rotated), initial);
    }
  }
});

test('all profiles are bounded, distinct and preserve series resistance under extension', () => {
  const profiles = new Set();
  assert.equal(new Set(graphFeatures.map(f => f.key)).size, graphFeatures.length);
  for (const {id,minSpan} of layouts) {
    const base = measureGraph(makeGraph(id));
    for (let extension = 0; extension <= 16; extension += 2) {
      const m = measureGraph(makeGraph(id, minSpan+extension));
      close(m.resistance, base.resistance+extension);
      assert.equal(m.portBridges, base.portBridges+extension);
      assert.equal(m.liveEdges, base.liveEdges+extension);
      assert.equal(m.cycles, base.cycles);
      assert.equal(m.linkedPairs, base.linkedPairs);
      close(m.bypassGain, base.bypassGain);
      const profile = graphVector(m);
      assert.equal(profile.length, graphFeatures.length);
      assert.ok(profile.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
      profiles.add(profile.join(','));
    }
  }
  assert.equal(profiles.size, layouts.length*9);
});

// Slow independent reference. Remove one edge or one vertex, then ask which
// vertices the first remaining vertex can reach.
function bottleneckReference({edges, span}) {
  const endpoints = edges.map(({a,b}) => [a.join(','), b.join(',')]);
  const points = [...new Set(endpoints.flat())], end = `${span},0,0`;
  function reachable(skipEdge, skipVertex) {
    const adj = new Map(points.filter(p => p !== skipVertex).map(p => [p, []]));
    endpoints.forEach(([a,b],i) => {
      if (i === skipEdge || !adj.has(a) || !adj.has(b)) return;
      adj.get(a).push(b);
      adj.get(b).push(a);
    });
    const seen = new Set([skipVertex === '0,0,0' ? end : '0,0,0']);
    for (const p of seen) for (const q of adj.get(p)) seen.add(q);
    return seen;
  }
  const edgeChecks = endpoints.map((_,i) => reachable(i));
  return [
    edgeChecks.filter(s => s.size !== points.length).length,
    edgeChecks.filter(s => !s.has(end)).length,
    points.filter(p => reachable(null,p).size !== points.length-1).length
  ];
}

test('all bridges, compulsory bridges and cut vertices agree with direct excision', () => {
  for (const {id} of layouts) {
    const graph = makeGraph(id);
    const m = measureGraph(graph);
    assert.deepEqual([m.bridges, m.portBridges, m.cuts], bottleneckReference(graph));
  }
});

test('a bare path with a dangling branch has no parallel gain, and invalid graphs fail', () => {
  const edges = [
    {a:[0,0,0], b:[1,0,0]},
    {a:[1,0,0], b:[2,0,0]},
    {a:[1,0,0], b:[1,1,0]}
  ];
  const m = measureGraph({edges});
  assert.equal(m.resistance, 2);
  assert.equal(m.liveEdges, 2);
  assert.equal(m.bypassGain, 0);
  assert.equal(m.linkedPairs, 0);
  assert.equal(m.bridges, 3);
  assert.equal(m.portBridges, 2);
  assert.throws(() => measureGraph({edges:[...edges,edges[1]]}), /Duplicate/);
  assert.throws(() => measureGraph({edges:[...edges,{a:[1,3,0], b:[1,4,0]}]}), /Disconnected/);
  assert.throws(() => measureGraph({edges:[{a:[0,0,0], b:[2,0,0]}]}), /unit lattice/);
  assert.throws(() => graphVector({}), /Missing/);
});
