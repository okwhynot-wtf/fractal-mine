/**
 * Hopf Loom, in unit lattice coordinates. The two reference layouts and the
 * directed orbit convention follow Hopf Loom v0.1.0 (Scherf project).
 * Off-axis motifs are translated as a whole when the port span grows.
 * All layouts share one round double cone, including when types alternate.
 */
import { IDENTITY, matMul, matVec, transpose } from '../engine/math.js';

const T = [1,0,0, 0,0,-1, 0,1,0];
const turns = [IDENTITY, T, matMul(T,T), transpose(T)];
const frames = [IDENTITY, [0,-1,0, 1,0,0, 0,0,1], [0,0,-1, 0,1,0, 1,0,0]];
const rotate = (path, k) => path.map(p => matVec(turns[k], p));
const xy = (a,b,u,v) => [[a,u,0], [b,u,0], [b,v,0], [a,v,0]];
const yz = (c,l,r,b,t) => [[c,l,b], [c,r,b], [c,r,t], [c,l,t]];
const spoke = (x,y) => [[x,0,0], [x,y,0]];

// Parameters of the 28-edge survey, given in the original span-eight frame.
const pair = (a,b,u,v,c,w,h,j) => [xy(a-4,b-4,-u,v), yz(c-4,0,w,-h,j)];
const simple = pair(2,6,1,1,4,2,1,1);
const steps = [-3,-1,1,3];
const triple = [xy(-3,3,-1,1), yz(0,-2,2,-1,1), rotate(xy(-1,1,-2,2),1)];
// Each row specifies the public layout and a compact construction relative to
// the midpoint. Only rectangles enter the link census. Spokes join the parts.
const motifs = [
  ['fourfold', 'Fourfold', 8, 4, 'Two crossing rails pass through four smaller loops around the spine.', simple],
  ['simple', 'Simple', 8, 1, 'The original pair of perpendicular linked rectangles.', simple],
  ['tall', 'Tall centre', 8, 1, 'A short central square carries a tall upright loop.', pair(3,5,1,1,4,2,2,2)],
  ['offset-left', 'Offset left', 8, 1, 'One side of the upright loop reaches twice as far as the other.', pair(2,5,1,1,4,2,1,2)],
  ['offset-right', 'Offset right', 8, 1, 'The reflected offset puts the longer arm on the opposite side.', pair(2,5,1,1,4,2,2,1)],
  ['uneven', 'Uneven arms', 8, 1, 'Both loops lean away from a short section of the spine.', pair(3,5,2,1,4,2,1,2)],
  ['twin', 'Twin latches', 10, 2, 'Two separate rings clasp opposite sides of a square frame.',
    [xy(-2,2,-2,2), yz(0,1,3,-1,1)], [spoke(0,1)]],
  ['chain', 'Five-link chain', 16, 2, 'Five disjoint loops thread their neighbours in alternating planes.',
    [[-6,-3],[-4,-1],[-2,2],[1,4],[3,6]].map(([a,b],i) => rotate(xy(a,b,-1,1), i%2))],
  ['lantern', 'Lantern', 10, 4, 'Four rails share a spine and each passes through two square collars.',
    [xy(-2,2,0,2), yz(-1,-1,1,-1,1), yz(1,-1,1,-1,1)], [spoke(-1,1), spoke(1,1)]],
  ['crown', 'Satellite crown', 10, 4, 'Four separate satellites link a single central square.',
    [yz(0,-2,2,-2,2), xy(-1,1,1,3)], [spoke(0,2), spoke(-1,1)]],
  ['cascade', 'Spiral cascade', 14, 1, 'Four linked pairs advance along the spine, turning a quarter turn each time.',
    steps.flatMap((x,k) => [xy(x-1,x+1,0,2), yz(x,-1,1,-1,1)].map(path => rotate(path,k))),
    steps.map((x,k) => rotate(spoke(x,1),k))],
  ['triaxial', 'Three planes', 12, 2, 'The three central frames hold together as a triple, yet any two can separate. Two extra loops clasp the long frame.',
    [...triple, yz(-2,0,2,-1,1)],
    [spoke(0,2)]],
].map(([id,name,minSpan,order,description,rectangles,connectors=[]]) =>
  ({layout:Object.freeze({id,name,minSpan,order,description}),rectangles,connectors}));
export const layouts = Object.freeze(motifs.map(motif => motif.layout));

const compare = (a,b) => a[0]-b[0] || a[1]-b[1] || a[2]-b[2];
const key = (a,b) => compare(a,b)<0 ? a+'|'+b : b+'|'+a;
const coordinate = (a,b) => a.findIndex((x,i) => x!==b[i]);

function subdivide(points, segments) {
  for(let i=1; i<points.length; i++) {
    let a = points[i-1], b = points[i];
    if(compare(a,b)>0) [a,b]=[b,a];
    const axis = coordinate(a,b);
    if(axis<0 || a.some((x,k) => k!==axis && x!==b[k])) throw new Error('Invalid lattice segment');
    while(a[axis]<b[axis]) {
      const next = a.slice();
      next[axis]++;
      segments.set(key(a,next), [a,next]);
      a = next;
    }
  }
}

// Recognise the disjoint triple from research/loom-triple.md using the
// edges themselves. Absence of this pattern leaves other triples open.
// Sign changes preserve the centred rectangles. Try all six choices of
// axes, anchored at the least corner of the first rectangle.
const witness = new Map();
for(const loop of triple) subdivide([...loop,loop[0]],witness);
const stencils = [[0,1,2],[1,2,0],[2,0,1],[0,2,1],[2,1,0],[1,0,2]].map(axes =>
  [...witness.values()].map(edge => edge.map(([x,y,z]) => axes.map(i => [x+3,y+1,z][i]))));

export function hasLoomTriple({edges}) {
  if(edges.length<witness.size) return false;
  const keys = new Set(edges.map(({a,b}) => key(a,b)));
  for(let {a,b} of edges) {
    if(compare(a,b)>0) [a,b]=[b,a];
    const move = ([x,y,z]) => [a[0]+x,a[1]+y,a[2]+z];
    const axis = coordinate(a,b);
    // The first stencil edge starts at the anchor and follows the long side.
    for(const shape of stencils) if(shape[0][1][axis]===1 &&
        shape.every(([p,q]) => keys.has(key(move(p),move(q))))) return true;
  }
  return false;
}

// Intersect the two filled rectangles along the line common to their planes.
// Both planes must cut through the open interior of the opposite rectangle.
// Strictly interleaved intervals on this line then give one transverse piercing
// in each disk and no boundary contact. These tests are integer comparisons.
function linkedPairs(loops) {
  const bounds = loops.map(points => {
    const intervals = [0,1,2].map(k => {
      const values = points.map(p => p[k]);
      return [Math.min(...values), Math.max(...values)];
    });
    return {intervals, normal:intervals.findIndex(([a,b]) => a===b)};
  });
  const pairs = [];
  for(let i=0; i<bounds.length; i++) for(let j=i+1; j<bounds.length; j++) {
    const {intervals:A,normal:n} = bounds[i], {intervals:B,normal:m} = bounds[j];
    if(n===m || !(B[n][0]<A[n][0] && A[n][0]<B[n][1] && A[m][0]<B[m][0] && B[m][0]<A[m][1])) continue;
    const [a,b] = A[3-n-m], [c,d] = B[3-n-m];
    if((a<c && c<b && b<d) || (c<a && a<d && d<b)) pairs.push([i,j]);
  }
  return pairs;
}

// Domain radius at x is (9/10) min(x,m-x). A child spindle is the convex
// hull of its endpoints and a waist disk of radius 9/20. Enclose the disk in
// a ball, allowing full radius loss both axially and transversely. Coordinates
// below are doubled, so h is 200 times the remaining transverse allowance.
// The axis edges fit directly by comparing their taper with the parent taper.
function checkCone({a,b}, span) {
  for(const t of [0,1,2]) {
    const [x,y,z] = a.map((v,k) => (2-t)*v + t*b[k]);
    const h = 90*Math.min(x,2*span-x) - (t===1 ? 171 : 0);
    if(h<0 || 10000*(y*y+z*z)>h*h) throw new Error('Loom cell exceeds the common round cone');
  }
}

export function makeGraph(layout, span) {
  const index = layouts.findIndex(row => row.id===layout);
  if(index<0) throw new Error('Unknown Hopf Loom layout');
  const {minSpan,order} = layouts[index];
  if(span===undefined) span=minSpan;
  if(!Number.isInteger(span) || span%2 || span<minSpan || span>minSpan+16)
    throw new RangeError('Loom span must be even and within the layout range');
  const {rectangles,connectors} = motifs[index];
  const rotations = turns.filter((_,k) => k%(4/order)===0);
  const segments = new Map(), distinct = new Map();
  const place = (path,R) => path.map(([x,y,z]) => matVec(R,[x+span/2,y,z]));
  for(const R of rotations) {
    for(const shape of rectangles) {
      const corners = place(shape,R);
      const name = corners.slice().sort(compare).join('|');
      if(distinct.has(name)) continue;
      const loop = [...corners, corners[0]];
      distinct.set(name,loop);
      subdivide(loop,segments);
    }
    for(const connector of connectors) subdivide(place(connector,R),segments);
  }
  const edges = [];
  for(let i=0; i<span; i++) {
    const a=[i,0,0], b=[i+1,0,0];
    edges.push({a,b,Q:[...IDENTITY],orbit:i});
    segments.delete(key(a,b));
  }
  // Take the least remaining undirected edge, then keep each rotated start
  // even when it points down a coordinate. Re-sorting here changes the IFS.
  const ordered = [...segments.values()].sort(([a,b],[c,d]) => compare(a,c) || compare(b,d));
  let orbit = span;
  for(const [start,end] of ordered) {
    if(!segments.has(key(start,end))) continue;
    const frame = frames[coordinate(start,end)];
    for(const R of rotations) {
      const a=matVec(R,start), b=matVec(R,end);
      if(!segments.delete(key(a,b))) throw new Error('Incomplete loom orbit');
      const edge = {a,b,Q:matMul(matMul(R,frame),transpose(R)),orbit};
      checkCone(edge,span);
      edges.push(edge);
    }
    orbit++;
  }
  const loops = [...distinct.values()], pairs = linkedPairs(loops);
  if(!pairs.length) throw new Error('Loom has no witnessed linked pair');
  return {layout,span,edges,order,loops,pairs,beta:9/10};
}
