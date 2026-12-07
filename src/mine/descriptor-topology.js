/** Bounded polygonal seed evidence. Graph incidence is endpoint incidence, not
 * an intersection-noded embedding or the homology of an infinite attractor.
 */
import {norm,sub,linkingNumber,segmentDistance} from '../engine/index.js';
import {quantize,stable} from './descriptor-model.js';
export const TOPOLOGY_LIMITS=Object.freeze({maxCycles:32,maxCycleCandidates:128,maxCycleEdges:256,maxPairs:96,maxPairSegments:20000,maxTotalSegmentPairs:160000});

export function segmentGraph(segments){
  const points=new Map();for(const segment of segments)for(const p of segment)points.set(stable(p.map(quantize)),p);
  const keys=[...points.keys()].sort(),vertices=keys.map(k=>points.get(k)),index=new Map(keys.map((k,i)=>[k,i]));
  const edges=[...new Map(segments.map(s=>{const edge=s.map(p=>index.get(stable(p.map(quantize)))).sort((a,b)=>a-b);return [edge.join(','),edge];})).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const adjacency=vertices.map(()=>[]);for(const [i,[a,b]]of edges.entries()){adjacency[a].push({vertex:b,edge:i});adjacency[b].push({vertex:a,edge:i});}for(const list of adjacency)list.sort((a,b)=>a.vertex-b.vertex);
  let components=0;const seen=new Set();for(let i=0;i<vertices.length;i++)if(!seen.has(i)){components++;const queue=[i];seen.add(i);while(queue.length)for(const {vertex:v}of adjacency[queue.pop()])if(!seen.has(v)){seen.add(v);queue.push(v);}}
  return {vertices,edges,adjacency,components,betti1:edges.length-vertices.length+components,junctions:adjacency.filter(a=>a.length>2).length,endpoints:adjacency.filter(a=>a.length===1).length};
}
function blocks(graph){
  const n=graph.vertices.length,discovery=Array(n).fill(-1),low=Array(n),stack=[],out=[];let time=0;
  function visit(u,parentEdge=-1){discovery[u]=low[u]=time++;for(const {vertex:v,edge:e}of graph.adjacency[u]){if(e===parentEdge)continue;if(discovery[v]<0){stack.push(e);visit(v,e);low[u]=Math.min(low[u],low[v]);if(low[v]>=discovery[u]){const block=[];let edge;do{edge=stack.pop();block.push(edge);}while(edge!==e);out.push(block);}}else if(discovery[v]<discovery[u]){stack.push(e);low[u]=Math.min(low[u],discovery[v]);}}}
  for(let i=0;i<n;i++)if(discovery[i]<0)visit(i);return out;
}
function cycleKey(cycle){const loop=cycle.slice(0,-1),variants=[];for(const direction of [loop,[...loop].reverse()]){const smallest=Math.min(...direction),index=direction.indexOf(smallest);variants.push([...direction.slice(index),...direction.slice(0,index)].join(','));}return variants.sort()[0];}
function shortestCycle(graph,edge,allowed){
  const [start,end]=graph.edges[edge],queue=[start],previous=new Map([[start,null]]);
  for(let i=0;i<queue.length;i++){const u=queue[i];if(u===end)break;for(const {vertex:v,edge:e}of graph.adjacency[u])if(e!==edge&&allowed.has(e)&&!previous.has(v)){previous.set(v,u);queue.push(v);}}
  if(!previous.has(end))return null;const path=[];let v=end;while(v!==null){path.push(v);v=previous.get(v);}path.reverse();path.push(start);return path;
}
function simplePolygon(points,tolerance,budget){let comparisons=0;const n=points.length-1;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(j===i+1||i===0&&j===n-1)continue;if(++comparisons>budget)return {valid:null,comparisons};if(segmentDistance(points[i],points[i+1],points[j],points[j+1]).distance<=tolerance)return {valid:false,comparisons};}return {valid:true,comparisons};}

export function inspectSeedTopology(segments,options={}){
  const limits={...TOPOLOGY_LIMITS,...options};for(const key of Object.keys(TOPOLOGY_LIMITS))if(!Number.isInteger(limits[key])||limits[key]<0||limits[key]>1000000)throw new Error(`Invalid topology budget ${key}`);
  const graph=segmentGraph(segments),found=new Map();let candidates=0,extractionComplete=true;
  const components=blocks(graph).sort((a,b)=>a.length-b.length||Math.min(...a)-Math.min(...b));
  outer:for(const block of components){if(block.length<3)continue;const allowed=new Set(block);
    for(const edge of [...block].sort((a,b)=>a-b)){
      if(candidates++>=limits.maxCycleCandidates){extractionComplete=false;break outer;}
      const path=shortestCycle(graph,edge,allowed);if(!path)continue;const key=cycleKey(path);if(found.has(key))continue;
      if(path.length-1>limits.maxCycleEdges){extractionComplete=false;continue;}
      if(found.size>=limits.maxCycles){extractionComplete=false;break outer;}
      found.set(key,path);
      // A rank-one block is exactly one simple graph cycle; other edges repeat it.
      if(new Set(block.flatMap(e=>graph.edges[e])).size===block.length)break;
    }
  }
  const radius=Math.max(1,...graph.vertices.map(norm)),tolerance=1e-8*radius,cycles=[...found].sort((a,b)=>a[0].localeCompare(b[0])).map(([key,path])=>({id:key,path,points:path.map(i=>graph.vertices[i]),vertices:new Set(path),simple:null}));
  let selfWork=0;for(const cycle of cycles){const result=simplePolygon(cycle.points,tolerance,Math.max(0,limits.maxTotalSegmentPairs-selfWork));cycle.simple=result.valid;selfWork+=result.comparisons;}
  const pairs=[];let eligiblePairs=0,checkedPairs=0,unknownPairs=0,linkedPairs=0,zeroPairs=0,work=0,pairBudgetHit=false;
  for(let i=0;i<cycles.length;i++)for(let j=i+1;j<cycles.length;j++){
    const a=cycles[i],b=cycles[j];if([...a.vertices].some(v=>b.vertices.has(v)))continue;eligiblePairs++;
    const cost=(a.points.length-1)*(b.points.length-1);
    if(a.simple!==true||b.simple!==true){unknownPairs++;pairs.push({a:i,b:j,value:null,reliable:false,reason:'A selected cycle is non-simple or its embedding check is incomplete'});continue;}
    if(checkedPairs>=limits.maxPairs||cost>limits.maxPairSegments||work+cost>limits.maxTotalSegmentPairs){pairBudgetHit=true;unknownPairs++;continue;}
    const result=linkingNumber({points:a.points,closed:true},{points:b.points,closed:true},{tolerance,maxSegmentPairs:limits.maxPairSegments});checkedPairs++;work+=cost;
    if(!result.reliable)unknownPairs++;else if(result.value!==0)linkedPairs++;else zeroPairs++;
    pairs.push({a:i,b:j,...result});
  }
  const complete=extractionComplete&&!pairBudgetHit&&unknownPairs===0;
  return {vertices:graph.vertices.length,edges:graph.edges.length,components:graph.components,cycles:graph.betti1,junctions:graph.junctions,endpoints:graph.endpoints,paths:graph.components,closed:cycles.length,knots:null,links:linkedPairs,
    scope:'Endpoint-welded polygonal seed graph; intersections inside edges are not split. Not limit-set Betti numbers.',
    linking:{status:complete?(linkedPairs?'observed nonzero pairwise linking':'zero on all selected disjoint cycle pairs'):'unknown or incomplete',value:complete?linkedPairs:null,observedLinkedPairs:linkedPairs,zeroPairs,unknownPairs,eligiblePairs,checkedPairs,pairs,cycleCount:cycles.length,cycleExtractionComplete:extractionComplete,pairChecksComplete:!pairBudgetHit&&unknownPairs===0,complete,segmentPairsChecked:work,selfSegmentPairsChecked:selfWork,limits,
      cycleScope:'Canonical shortest-cycle candidates per biconnected block, not enumeration of every graph cycle. Rank-one blocks retain their whole cycle. Cycles must pass a polygonal self-intersection check.',
      caveat:'Pairwise zero does not exclude Borromean or other higher-order linking. Checks concern selected seed polygons, not linking between recursive copies or the infinite attractor.'}};
}
