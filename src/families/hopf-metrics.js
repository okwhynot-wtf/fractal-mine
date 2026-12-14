/**
 * Finite, two-terminal measurements on the certified integer generator.
 * Use unique unit edges and marked rectangle pairs supplied by makeGraph.
 * The witness list is a selection, with no claim to count every linked cycle.
 * Rolls, creative labels and orbit IDs play no role.
 */
import {hasLoomTriple} from './hopf-geometry.js';

const clean = x => Number(x.toFixed(12)) + 0;
const ratio = (x, y) => y ? x / y : 0;

// Each group has equal weight. These features measure differences between
// graphs. No feature earns a bonus just for being large. A cubic lattice has
// degree ≤ 6 and E ≤ 3(V−1), giving natural bounds on the wiring features.
export const graphFeatures = [
  ['cycleDensity', 'Independent cycles per edge', 'Generator wiring'],
  ['junctionOrder', 'Mean branching at junctions', 'Generator wiring'],
  ['cornerShare', 'Turns among two-way vertices', 'Generator wiring'],
  ['forcedShare', 'Unavoidable share of the spine', 'Port-to-port flow'],
  ['bypassGain', 'Resistance saved on bypassable sections', 'Port-to-port flow'],
  ['liveShare', 'Edges carrying current', 'Port-to-port flow'],
  ['pairReuse', 'Linked partners sharing a loop', 'Link patterns'],
  ['pairBalance', 'Balance of loop perimeters', 'Link patterns'],
  ['pairSkew', 'Handed offset of linked loops', 'Link patterns'],
  ['brunnianWitness', 'Three-plane link witness', 'Link patterns']
].map(([key, label, group]) => ({key, label, group, weight:group === 'Link patterns' ? .75 : 1}));

export function graphVector(measurement) {
  return graphFeatures.map(({key}) => {
    const raw = measurement[key];
    if (!Number.isFinite(raw)) throw new Error(`Missing Hopf Loom measurement ${key}`);
    // Skew has a physical zero halfway between its two mirror extremes.
    return clean(Math.max(0, Math.min(1, key === 'pairSkew' ? (1 + raw)/2 : raw)));
  });
}

/** Low-link traversal rooted at the left port. A bridge is compulsory for
 * port-to-port flow exactly when its child subtree contains the other port. */
function bottlenecks(adj, start, end) {
  const seen = new Int32Array(adj.length), low = new Int32Array(adj.length);
  let clock = 0, bridges = 0, portBridges = 0, cuts = 0;
  function visit(u, parent) {
    seen[u] = low[u] = ++clock;
    let children = 0, cut = false, containsEnd = u === end;
    for (const v of adj[u]) {
      if (v === parent) continue;
      if (seen[v]) {
        low[u] = Math.min(low[u], seen[v]);
      } else {
        children++;
        const leadsToEnd = visit(v, u);
        containsEnd ||= leadsToEnd;
        low[u] = Math.min(low[u], low[v]);
        if (low[v] >= seen[u]) cut = true;
        if (low[v] > seen[u]) {
          bridges++;
          if (leadsToEnd) portBridges++;
        }
      }
    }
    if (parent < 0 ? children > 1 : cut) cuts++;
    return containsEnd;
  }
  visit(start, -1);
  if (clock !== adj.length) throw new Error('Disconnected Hopf Loom generator');
  return {bridges, portBridges, cuts};
}

/** Unit resistance per final edge. Ground the last port and inject one unit
 * of current at the first. The reduced Laplacian is positive definite for
 * connected graphs. Eliminate in canonical vertex order for replays. */
function transport(adj, links, start, end) {
  const n = adj.length;
  const rows = adj.map((neighbors, i) => {
    const row = new Float64Array(n+1);
    row[i] = i === end ? 1 : neighbors.length;
    if (i !== end) for (const j of neighbors) if (j !== end) row[j] = -1;
    if (i === start) row[n] = 1;
    return row;
  });
  for (let k = 0; k < n; k++) {
    const pivot = rows[k];
    for (let i = k+1; i < n; i++) {
      const row = rows[i];
      if (!row[k]) continue;
      const factor = row[k]/pivot[k];
      for (let j = k+1; j <= n; j++) row[j] -= factor*pivot[j];
    }
  }
  const voltage = new Float64Array(n);
  for (let i = n-1; i >= 0; i--) {
    const row = rows[i];
    let v = row[n];
    for (let j = i+1; j < n; j++) v -= row[j]*voltage[j];
    voltage[i] = v/row[i];
  }
  // Count edges above one-billionth of the imposed current. A balanced
  // bridge circuit can have a zero-current edge even within a live cycle.
  const liveEdges = links.filter(([i,j]) => Math.abs(voltage[i]-voltage[j]) > 1e-9).length;
  return {resistance:clean(voltage[start]), liveEdges};
}

function rectangle(points) {
  const coordinates = [0,1,2].map(k => points.map(p => p[k]));
  const low = coordinates.map(a => Math.min(...a));
  const high = coordinates.map(a => Math.max(...a));
  const widths = high.map((v, k) => v-low[k]);
  const normal = widths.indexOf(0);
  if (normal < 0 || widths.lastIndexOf(0) !== normal) throw new Error('Expected a lattice rectangle');
  return {
    normal, center:high.map((v, k) => (v+low[k])/2),
    perimeter:2*(widths[0]+widths[1]+widths[2])
  };
}

function pairGeometry(loops, pairs) {
  const rectangles = loops.map(rectangle);
  const uses = Array(loops.length).fill(0);
  let balance = 0, skew = 0;
  for (const [i,j] of pairs) {
    const a = rectangles[i], b = rectangles[j];
    if (!a || !b || a.normal === b.normal) throw new Error('Expected perpendicular Hopf Loom rectangles');
    uses[i]++;
    uses[j]++;
    balance += Math.min(a.perimeter, b.perimeter)/Math.max(a.perimeter, b.perimeter);
    // Project the centroid displacement d onto normals u, v and u × v.
    // The product survives reversing a normal or exchanging the two loops.
    // A mirror reverses the sign. AM-GM bounds its absolute value by
    // (|d|²/3)^(3/2). This describes placement, not a topological invariant.
    const [x,y,z] = b.center.map((c,k) => c-a.center[k]);
    const sign = (a.normal+1)%3 === b.normal ? 1 : -1;
    skew += sign*ratio(x*y*z, ((x*x+y*y+z*z)/3)**1.5);
  }
  return {
    linkedPairs:pairs.length,
    pairReuse:clean(ratio(uses.reduce((sum,n) => sum+(n > 1 ? n : 0),0), 2*pairs.length)),
    pairBalance:clean(ratio(balance, pairs.length)),
    pairSkew:clean(ratio(skew, pairs.length))
  };
}

export function measureGraph({edges, loops = [], pairs = []}) {
  if (!edges.length || edges.length > 256) throw new Error('Expected a bounded Hopf Loom generator');
  const points = new Map();
  for (const {a,b} of edges) {
    for (const p of [a,b]) {
      if (p.length !== 3 || !p.every(Number.isSafeInteger)) throw new Error('Expected lattice points');
      points.set(p.join(','), p);
    }
    if (Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]) !== 1)
      throw new Error('Expected unit lattice edges');
  }
  const coords = [...points.values()].sort((a,b) => a[0]-b[0] || a[1]-b[1] || a[2]-b[2]);
  const index = new Map(coords.map((p,i) => [p.join(','),i]));
  const span = coords.at(-1)[0], start = index.get('0,0,0'), end = index.get(`${span},0,0`);
  if (span < 1 || span > edges.length || start === undefined || end === undefined)
    throw new Error('Missing Hopf Loom ports');
  const adj = coords.map(() => []);
  const links = edges.map(({a,b}) => {
    const i = index.get(a.join(',')), j = index.get(b.join(','));
    if (adj[i].includes(j)) throw new Error('Duplicate Hopf Loom edge');
    adj[i].push(j);
    adj[j].push(i);
    return [i,j];
  });
  for (let x = 0; x < span; x++) {
    if (!adj[index.get(`${x},0,0`)]?.includes(index.get(`${x+1},0,0`)))
      throw new Error('Incomplete Hopf Loom axis');
  }
  const n = coords.length, count = links.length, cycles = count-n+1;
  let junctions = 0, excess = 0, bends = 0, twoWay = 0;
  adj.forEach((neighbors, i) => {
    if (neighbors.length > 2) {
      junctions++;
      excess += neighbors.length-3;
    } else if (neighbors.length === 2) {
      twoWay++;
      const [a,b] = neighbors.map(j => coords[j]);
      if (coords[i].some((x,k) => 2*x !== a[k]+b[k])) bends++;
    }
  });
  const {bridges, portBridges, cuts} = bottlenecks(adj,start,end);
  const {resistance, liveEdges} = transport(adj,links,start,end);
  return {
    vertices:n, edges:count, span, cycles, junctions, bends, twoWay,
    maxDegree:Math.max(...adj.map(a => a.length)),
    bridges, portBridges, cuts, resistance, liveEdges,
    cycleDensity:clean(1.5*cycles/count),
    junctionOrder:clean(ratio(excess, 3*junctions)),
    cornerShare:clean(ratio(bends, twoWay)),
    forcedShare:clean(portBridges/span),
    // The spine alone has resistance span. Remove compulsory segments from
    // the denominator so lengthening the two tails cannot dilute this gain.
    bypassGain:clean(ratio(span-resistance, span-portBridges)),
    liveShare:clean(liveEdges/count),
    ...pairGeometry(loops,pairs),
    // A zero says this prescribed triple was not matched. Other higher-order
    // links could still occur in the graph.
    brunnianWitness:Number(hasLoomTriple({edges}))
  };
}
