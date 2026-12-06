import {dot,sub,add,mul,norm,matVec,rotation,matMul} from './math.js';

/** Closest points on two finite 3D segments (including zero-length segments). */
export function segmentDistance(a,b,c,d){
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),tiny=1e-30;
  let s,t;
  if(A<=tiny&&C<=tiny){s=t=0;}
  else if(A<=tiny){s=0;t=Math.max(0,Math.min(1,E/C));}
  else if(C<=tiny){t=0;s=Math.max(0,Math.min(1,-D/A));}
  else{const denominator=A*C-B*B;s=denominator>tiny?Math.max(0,Math.min(1,(B*E-C*D)/denominator)):0;t=(B*s+E)/C;if(t<0){t=0;s=Math.max(0,Math.min(1,-D/A));}else if(t>1){t=1;s=Math.max(0,Math.min(1,(B-D)/A));}}
  const p=add(a,mul(u,s)),q=add(c,mul(v,t));return {distance:norm(sub(p,q)),s,t,p,q};
}

function asPoints(curve){return Array.isArray(curve)?curve:curve.points;}
function isClosed(curve,points,tol){return curve.closed!==false&&points.length>=4&&norm(sub(points[0],points.at(-1)))<=tol;}

/**
 * Signed linking of disjoint polygonal cycles by regular projected crossings.
 * Three generic projections must agree. This concerns the input polygons only.
 * Positive sign uses sign(det(projected tangent A, tangent B) * (zA-zB)).
 */
export function linkingNumber(curveA,curveB,options={}){
  const a=asPoints(curveA),b=asPoints(curveB),tol=options.tolerance??1e-8,maxSegmentPairs=options.maxSegmentPairs??1000000;
  if(!isClosed(curveA,a,tol)||!isClosed(curveB,b,tol))return {value:null,reliable:false,reason:'Both inputs must be closed polygonal cycles',minDistance:null};
  const gap=Math.max(...[0,1,2].map(k=>Math.max(Math.min(...a.map(p=>p[k]))-Math.max(...b.map(p=>p[k])),Math.min(...b.map(p=>p[k]))-Math.max(...a.map(p=>p[k])))));
  if(gap>tol)return {value:0,reliable:true,minDistance:null,minDistanceLowerBound:gap,reason:'An axis-aligned plane separates the two polygonal cycles',scope:'sampled polygonal cycles'};
  const count=(a.length-1)*(b.length-1);if(count>maxSegmentPairs)return {value:null,reliable:false,reason:'Segment-pair budget exceeded',minDistance:null};
  let minDistance=Infinity;
  for(let i=0;i<a.length-1;i++)for(let j=0;j<b.length-1;j++)minDistance=Math.min(minDistance,segmentDistance(a[i],a[i+1],b[j],b[j+1]).distance);
  if(minDistance<=tol)return {value:null,reliable:false,reason:'Curves meet or are too close for the chosen tolerance',minDistance};
  const projections=[[0.371,0.731,0.193],[0.913,0.227,0.487],[1.129,0.613,0.817],[0.139,1.073,0.569]],values=[];
  for(const [x,y,z] of projections){
    const m=matMul(rotation('z',z),matMul(rotation('y',y),rotation('x',x))),p=a.map(v=>matVec(m,v)),q=b.map(v=>matVec(m,v));let total=0,degenerate=false;
    for(let i=0;i<p.length-1&&!degenerate;i++)for(let j=0;j<q.length-1;j++){
      const u=sub(p[i+1],p[i]),v=sub(q[j+1],q[j]),w=sub(q[j],p[i]),det=u[0]*v[1]-u[1]*v[0],areaTol=1e-13*Math.max(1,norm(u)*norm(v));
      if(Math.abs(det)<areaTol){
        const collinear=Math.abs(w[0]*u[1]-w[1]*u[0])<1e-12*Math.max(1,norm(u)*norm(w));
        const boxesOverlap=[0,1].every(k=>Math.max(p[i][k],p[i+1][k])+1e-12>=Math.min(q[j][k],q[j+1][k])&&Math.max(q[j][k],q[j+1][k])+1e-12>=Math.min(p[i][k],p[i+1][k]));
        if(collinear&&boxesOverlap){degenerate=true;break;}
        continue;
      }
      const s=(w[0]*v[1]-w[1]*v[0])/det,t=(w[0]*u[1]-w[1]*u[0])/det;
      if(s>=-1e-9&&s<=1+1e-9&&t>=-1e-9&&t<=1+1e-9){
        if(Math.min(s,t,1-s,1-t)<1e-9){degenerate=true;break;}
        const dz=p[i][2]+s*u[2]-q[j][2]-t*v[2];if(Math.abs(dz)<tol){degenerate=true;break;}total+=Math.sign(det*dz);
      }
    }
    if(!degenerate)values.push(total/2);
  }
  const reliable=values.length>=2&&values.every(v=>Number.isInteger(v)&&v===values[0]);
  return {value:reliable?values[0]:null,reliable,minDistance,projectionValues:values,reason:reliable?'Consistent polygonal crossing count in multiple regular projections':'No consistent generic projection certificate',scope:'sampled polygonal cycles; pairwise zero does not rule out higher-order linking'};
}

class UnionFind{constructor(n){this.p=Array.from({length:n},(_,i)=>i);this.rank=Array(n).fill(0);}find(x){while(this.p[x]!==x){this.p[x]=this.p[this.p[x]];x=this.p[x];}return x;}union(a,b){a=this.find(a);b=this.find(b);if(a===b)return;if(this.rank[a]<this.rank[b])[a,b]=[b,a];this.p[b]=a;if(this.rank[a]===this.rank[b])this.rank[a]++;}}

function buildGraph(segments,tolerance){
  const vertices=[],buckets=new Map(),edges=new Set();
  function vertex(p){const cell=p.map(x=>Math.floor(x/tolerance));for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){const key=[cell[0]+x,cell[1]+y,cell[2]+z].join(',');for(const i of buckets.get(key)??[])if(norm(sub(p,vertices[i]))<=tolerance)return i;}const i=vertices.length;vertices.push(p);const key=cell.join(',');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(i);return i;}
  for(const s of segments){s.splits.sort((a,b)=>a.t-b.t);let previous=null;for(const split of s.splits){const current=vertex(split.point);if(previous!==null&&previous!==current)edges.add([Math.min(previous,current),Math.max(previous,current)].join(','));previous=current;}}
  const uf=new UnionFind(vertices.length);for(const edge of edges){const [a,b]=edge.split(',').map(Number);uf.union(a,b);}const b0=new Set(vertices.map((_,i)=>uf.find(i))).size;return {vertices:vertices.length,edges:edges.size,betti0:b0,betti1:edges.size-vertices.length+b0};
}

/** Finite embedded-polyline diagnostics, always separate from limit topology. */
export function analyzeFinite(inputCurves,options={}){
  const tolerance=options.tolerance??1e-7,maxCurves=options.maxCurves??100,maxPairs=options.maxPairs??1000,maxSegmentPairs=options.maxSegmentPairs??250000,maxComparisons=options.maxComparisons??1000000,maxLinkTotalSegmentPairs=options.maxLinkTotalSegmentPairs??250000,maxSegments=options.maxSegments??12000;
  if(!(tolerance>0)||!Number.isFinite(tolerance))throw new Error('A finite positive tolerance is required');
  const curves=inputCurves.slice(0,maxCurves),warnings=[];let segments=[];
  for(const [ci,c] of curves.entries())for(let i=0;i<c.points.length-1;i++)segments.push({a:c.points[i],b:c.points[i+1],ci,i,splits:[{t:0,point:c.points[i]},{t:1,point:c.points[i+1]}]});
  const originalSegments=segments.length;segments=segments.slice(0,maxSegments);
  let checked=0,examined=0,intersections=0,overlaps=0,contactBudgetHit=false;
  outer:for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
    if(examined++>=maxComparisons){contactBudgetHit=true;break outer;}
    const a=segments[i],b=segments[j];
    if(a.ci===b.ci&&(Math.abs(a.i-b.i)<=1||(curves[a.ci].closed&&a.i===0&&b.i===curves[a.ci].points.length-2)))continue;
    // AABB separation avoids spending the costly segment-pair budget.
    if([0,1,2].some(k=>Math.max(a.a[k],a.b[k])+tolerance<Math.min(b.a[k],b.b[k])||Math.max(b.a[k],b.b[k])+tolerance<Math.min(a.a[k],a.b[k])))continue;
    if(checked>=maxSegmentPairs){contactBudgetHit=true;break outer;}checked++;
    const d=segmentDistance(a.a,a.b,b.a,b.b);
    if(d.distance<=tolerance){
      intersections++;const p=mul(add(d.p,d.q),0.5);a.splits.push({t:d.s,point:p});b.splits.push({t:d.t,point:p});
      const u=sub(a.b,a.a),v=sub(b.b,b.a),uv=dot(u,v),den=dot(u,u)*dot(v,v)-uv*uv;
      if(Math.abs(den)<1e-14*Math.max(1,dot(u,u)*dot(v,v))&&(d.s>1e-7&&d.s<1-1e-7||d.t>1e-7&&d.t<1-1e-7))overlaps++;
    }
  }
  const graph=buildGraph(segments,tolerance),linking=[];let pairs=0,linkWork=0,linkBudgetHit=false;
  outer:for(let i=0;i<curves.length;i++)if(curves[i].closed)for(let j=i+1;j<curves.length;j++)if(curves[j].closed){
    const cost=(curves[i].points.length-1)*(curves[j].points.length-1);
    if(pairs>=maxPairs||linkWork+cost>maxLinkTotalSegmentPairs){linkBudgetHit=true;break outer;}pairs++;linkWork+=cost;
    // Checking linking uses its own explicitly bounded work per pair.
    const result=linkingNumber(curves[i],curves[j],{tolerance,maxSegmentPairs:options.maxLinkSegmentPairs??50000});
    linking.push({a:i,b:j,...result});
  }
  const complete=inputCurves.length===curves.length&&originalSegments===segments.length&&!contactBudgetHit&&!overlaps;
  if(inputCurves.length>curves.length)warnings.push(`Only the first ${curves.length} of ${inputCurves.length} curves were analysed.`);
  if(originalSegments>segments.length)warnings.push('Segment budget reached: topology concerns a partial subset.');
  if(contactBudgetHit)warnings.push('Contact search budget reached: untested interior intersections may change Betti numbers.');
  if(overlaps)warnings.push('Collinear overlap candidates make the split-graph Betti numbers provisional.');
  if(linkBudgetHit)warnings.push('Only a subset of closed-curve pairs was checked for linking.');
  warnings.push('Betti numbers describe a tolerance-welded sampled graph, not the continuous seeds, solid tubes, or infinite attractor. Pairwise linking numbers cannot detect Borromean or other higher-order links.');
  const linkPairEnumerationComplete=!linkBudgetHit&&inputCurves.length===curves.length,linkResultsReliable=linkPairEnumerationComplete&&linking.every(result=>result.reliable);
  return {curveCount:curves.length,segmentCount:segments.length,closedCurveCount:curves.filter(c=>c.closed).length,components:graph.betti0,betti0:graph.betti0,betti1:graph.betti1,vertices:graph.vertices,edges:graph.edges,topologyStatus:complete?'complete sampled-polyline contact search at stated tolerance':'provisional sampled-polyline graph',linking,intersectionCandidates:intersections,overlapCandidates:overlaps,coverage:{completeContactSearch:complete,curveFraction:curves.length/Math.max(1,inputCurves.length),segmentPairsChecked:checked,segmentPairsExamined:examined,linkPairsChecked:pairs,linkPairEnumerationComplete,linkResultsReliable,linkPairsComplete:linkResultsReliable,tolerance},warnings};
}

/** Descriptive box-counting slope of a finite sampled point cloud, not a Hausdorff-dimension proof. */
export function estimateBoxDimension(curves,options={}){
  const maxPoints=options.maxPoints??100000,resolutions=options.resolutions??[4,8,16,32,64],points=[];
  outer:for(const curve of curves)for(const point of curve.points){if(points.length>=maxPoints)break outer;points.push(point);}
  if(points.length<2)return {slope:null,rSquared:null,counts:[],scope:'finite sampled point cloud',warnings:['At least two sample points are required.']};
  const lo=[0,1,2].map(k=>Math.min(...points.map(p=>p[k]))),hi=[0,1,2].map(k=>Math.max(...points.map(p=>p[k]))),span=Math.max(...hi.map((v,k)=>v-lo[k]));
  if(!(span>0))return {slope:0,rSquared:null,counts:[],scope:'finite sampled point cloud',warnings:['Degenerate point cloud.']};
  const counts=resolutions.map(n=>{if(!Number.isInteger(n)||n<2)throw new Error('Box resolutions must be integers >=2');const occupied=new Set(points.map(p=>p.map((v,k)=>Math.min(n-1,Math.floor(n*(v-lo[k])/span))).join(',')));return {resolution:n,boxWidth:span/n,count:occupied.size};});
  const x=counts.map(c=>Math.log(c.resolution)),y=counts.map(c=>Math.log(c.count)),mx=x.reduce((a,b)=>a+b,0)/x.length,my=y.reduce((a,b)=>a+b,0)/y.length;
  const xx=x.reduce((s,v)=>s+(v-mx)**2,0),xy=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0),slope=xx?xy/xx:null,intercept=slope===null?null:my-slope*mx;
  const total=y.reduce((s,v)=>s+(v-my)**2,0),residual=slope===null?0:y.reduce((s,v,i)=>s+(v-intercept-slope*x[i])**2,0);
  return {slope,rSquared:total?1-residual/total:null,counts,sampleCount:points.length,scope:'finite sampled point cloud over selected resolutions',warnings:['This slope is resolution-, sampling-, and depth-dependent. It is not a Hausdorff dimension estimate with controlled error; finite point clouds have limiting box dimension zero. Compare several recursion depths and sample densities before interpreting a plateau.']};
}
