import * as THREE from 'three';
import {MarchingCubes,triTable} from 'three/addons/objects/MarchingCubes.js';
import {IDENTITY,compose,applyAffine,operatorNorm} from '../engine/math.js';
import {validateConfig} from '../engine/generate.js';
import {createSeed} from '../engine/seeds.js';

export const SCULPTURE_LIMITS=Object.freeze({depth:12,maxPoints:50000,maxNodes:160000,resolution:64,maxTriangles:150000,maxSplatVisits:24000000});
const PALETTE=['#efbe77','#74d9cc','#8baff1','#c6a0dd','#e7a398','#bdd292'];
const CASE_TRIANGLES=Uint8Array.from({length:256},(_,i)=>{let count=0;while(count<16&&triTable[16*i+count]!==-1)count++;return count/3;});
function integer(value,fallback,min,max,label){const x=value??fallback;if(!Number.isFinite(x))throw new Error(`${label} must be finite`);return Math.max(min,Math.min(max,Math.floor(x)));}
function pointBounds(points){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of points)for(let j=0;j<3;j++){min[j]=Math.min(min[j],p[j]);max[j]=Math.max(max[j],p[j]);}const center=min.map((v,j)=>v/2+max[j]/2),span=Math.max(...min.map((v,j)=>max[j]-v));if(!Number.isFinite(span)||!center.every(Number.isFinite))throw new Error('Sculpture bounds overflowed');return {min,max,center,span};}
function condensationSeed(seed,samples){
  const seen=new Set(),points=[];
  for(const path of createSeed(seed,samples))for(const p of path.points){const key=p.join(',');if(!seen.has(key)){seen.add(key);points.push(p);}}
  return points;
}

/**
 * Complete finite address levels, never a first-prefix crop. If a budget cannot
 * hold the requested level, reduce the entire level and report the reduction.
 * Replacement samples f_word(0), one per leaf; condensation retains sampled
 * seed points at every complete level. Neither is the infinite attractor.
 * `type` and `applyInitial:false` produce a template in that type's LOCAL frame.
 */
export function sampleAttractor(config,options={}){
  const errors=validateConfig(config);if(errors.length)throw new Error(errors.join('; '));
  const requestedDepth=integer(options.depth,6,0,SCULPTURE_LIMITS.depth,'Depth'),maxPoints=integer(options.maxPoints,24000,1,SCULPTURE_LIMITS.maxPoints,'Point budget'),maxNodes=integer(options.maxNodes,100000,1,SCULPTURE_LIMITS.maxNodes,'Node budget');
  const components=new Map(config.components.map(c=>[c.id,c])),rules=new Map(config.components.map(c=>[c.id,[]]));
  config.rules.forEach((rule,i)=>rules.get(rule.from).push({...rule,id:rule.id??`r${i}`,matrix:rule.matrix??[...IDENTITY],translation:rule.translation??[0,0,0]}));
  if(options.type!==undefined&&!components.has(options.type))throw new Error(`Unknown sculpture component: ${options.type}`);
  const mode=config.constructionMode??config.mode??'replacement';
  let roots=options.applyInitial===false?config.components.map(c=>({type:c.id})):(config.initial??config.components.map(c=>({type:c.id})));
  let initialPlacementsApplied=options.applyInitial!==false;
  if(options.type!==undefined){roots=roots.filter(r=>r.type===options.type);if(!roots.length){roots=[{type:options.type}];initialPlacementsApplied=false;}}
  roots=roots.map((r,i)=>({...r,matrix:r.matrix??[...IDENTITY],translation:r.translation??[0,0,0],root:i,address:String(i),branch:`root-${i}`}));
  const reachable=new Set(roots.map(r=>r.type)),queue=[...reachable];
  for(let i=0;i<queue.length;i++)for(const rule of rules.get(queue[i]))if(!reachable.has(rule.to)){reachable.add(rule.to);queue.push(rule.to);}
  let contraction=0;
  for(const type of reachable){
    if(mode==='replacement'&&!rules.get(type).length)throw new Error(`Replacement type ${type} has no outgoing maps`);
    for(const rule of rules.get(type)){const q=operatorNorm(rule.matrix);if(!Number.isFinite(q)||q>=1)throw new Error('Sculpture sampling requires contractive recursive maps');contraction=Math.max(contraction,q);}
  }
  const seedSamples=integer(options.seedSamples,20,8,64,'Seed samples');
  const seedPoints=new Map([...reachable].map(type=>[type,mode==='condensation'?condensationSeed(components.get(type).seed,seedSamples):[[0,0,0]]]));
  const counts=Array.from({length:requestedDepth+1},()=>new Map());
  roots.forEach(r=>counts[0].set(r.type,(counts[0].get(r.type)??0n)+1n));
  const levelStats=[];let totalNodes=0n,totalPoints=0n;
  for(let depth=0;depth<=requestedDepth;depth++){
    let nodes=0n,points=0n;
    for(const [type,count] of counts[depth]){nodes+=count;points+=count*BigInt(seedPoints.get(type).length);if(depth<requestedDepth)for(const rule of rules.get(type))counts[depth+1].set(rule.to,(counts[depth+1].get(rule.to)??0n)+count);}
    totalNodes+=nodes;totalPoints+=points;
    levelStats.push({nodes:totalNodes,leaves:nodes,points:mode==='condensation'?totalPoints:points});
  }
  let depth=requestedDepth;
  while(depth>0&&(levelStats[depth].nodes>BigInt(maxNodes)||levelStats[depth].points>BigInt(maxPoints)))depth--;
  if(levelStats[depth].nodes>BigInt(maxNodes)||levelStats[depth].points>BigInt(maxPoints))throw new Error('Even the initial sculpture exceeds its point or node budget');
  const points=[],pointComponents=[],branches=[],addresses=[],generations=[],rootIndices=[];
  let frontier=roots,nodeCount=0;
  for(let generation=0;generation<=depth;generation++){
    const next=[];
    for(const node of frontier){
      nodeCount++;
      if(mode==='condensation'||generation===depth)for(const p of seedPoints.get(node.type)){
        const point=applyAffine(node,p);if(!point.every(Number.isFinite))throw new Error('Sculpture coordinates overflowed');
        points.push(point);pointComponents.push(node.type);branches.push(node.branch);addresses.push(node.address);generations.push(generation);rootIndices.push(node.root);
      }
      if(generation<depth)for(const rule of rules.get(node.type))next.push({...compose(node,rule),type:rule.to,root:node.root,address:`${node.address}/${rule.id}`,branch:generation===0?`${node.root}/${rule.id}`:node.branch});
    }
    frontier=next;
  }
  if(!points.length)throw new Error('The sculpture has no finite sample points');
  return {points,components:pointComponents,branches,addresses,generations,roots:rootIndices,bounds:pointBounds(points),stats:{
    representation:'finite deterministic point samples',mode,sampling:mode==='replacement'?'all words at one level applied to local origin':'all words through one level applied to sampled seed curves',
    requestedDepth,effectiveDepth:depth,depth,requestedPointCount:levelStats[requestedDepth].points.toString(),pointCount:points.length,nodeCount,leafCount:Number(levelStats[depth].leaves),
    completeLevel:true,truncated:false,detailReduced:depth<requestedDepth,budgetLimited:depth<requestedDepth,
    budgetReasons:depth<requestedDepth?[...(levelStats[requestedDepth].points>BigInt(maxPoints)?['point budget']:[]),...(levelStats[requestedDepth].nodes>BigInt(maxNodes)?['node budget']:[])]:[],
    limits:{maxPoints,maxNodes,maxDepth:SCULPTURE_LIMITS.depth},contractionEstimate:contraction,component:options.type??null,initialPlacementsApplied,
    caveat:'Finite samples do not certify connectivity, tunnels, linking, dimension, or the topology of the infinite attractor.'
  }};
}

function surfaceFromSamples(sample,resolution,maxTriangles,options){
  const span=Math.max(sample.bounds.span,1e-5),center=sample.bounds.center;
  const radiusVoxels=Number(options.radiusVoxels??1.4);
  if(!Number.isFinite(radiusVoxels)||radiusVoxels<.7||radiusVoxels>3)throw new Error('Envelope radiusVoxels must be between 0.7 and 3');
  const explicitRadius=options.envelopeRadius;
  if(explicitRadius!==undefined&&(!Number.isFinite(explicitRadius)||explicitRadius<=0||explicitRadius>10*Math.max(1,span)))throw new Error('Envelope radius must be finite, positive and bounded');
  // Three boundary cells remain empty so marching-cubes does not cut the envelope.
  const width=explicitRadius===undefined?span/(1-(2*radiusVoxels+6)/resolution):(span+2*explicitRadius)/(1-6/resolution);
  const voxel=width/resolution,radius=explicitRadius??radiusVoxels*voxel,supportRadius=radius*Math.SQRT2,supportVoxels=supportRadius/voxel;
  const visitsUpper=sample.points.length*Math.pow(2*Math.ceil(supportVoxels)+2,3);
  if(visitsUpper>SCULPTURE_LIMITS.maxSplatVisits)throw new Error('Envelope radius and samples exceed the bounded voxel-work budget; reduce envelopeRadius or maxPoints');
  const material=new THREE.MeshBasicMaterial(),mc=new MarchingCubes(resolution,material,false,false,maxTriangles);
  mc.isolation=.5;
  const size2=resolution*resolution,half=width/2;
  for(const p of sample.points){
    const pos=p.map((v,j)=>(v-center[j]+half)/voxel),low=pos.map(v=>Math.max(1,Math.floor(v-supportVoxels))),high=pos.map(v=>Math.min(resolution-2,Math.ceil(v+supportVoxels)));
    for(let z=low[2];z<=high[2];z++)for(let y=low[1];y<=high[1];y++)for(let x=low[0];x<=high[0];x++){
      const distance2=(x-pos[0])**2+(y-pos[1])**2+(z-pos[2])**2;
      const value=1-distance2/(supportVoxels*supportVoxels),index=z*size2+y*resolution+x;
      // max, rather than a density sum: duplicate addresses do not thicken surfaces.
      if(value>mc.field[index])mc.field[index]=value;
    }
  }
  // Use the addon's own lookup table to count complete cells BEFORE emitting
  // geometry. An overbudget surface is never sent to a clipped GPU buffer.
  let triangleCount=0;const offsets=[0,1,resolution+1,resolution,size2,size2+1,size2+resolution+1,size2+resolution];
  for(let z=1;z<resolution-2;z++)for(let y=1;y<resolution-2;y++)for(let x=1;x<resolution-2;x++){
    const q=z*size2+y*resolution+x;let cube=0;for(let corner=0;corner<8;corner++)if(mc.field[q+offsets[corner]]<mc.isolation)cube|=1<<corner;
    triangleCount+=CASE_TRIANGLES[cube];
  }
  if(triangleCount>maxTriangles){mc.geometry.dispose();material.dispose();return {overflow:true,triangleCount,resolution};}
  mc.update();
  if(mc.count!==3*triangleCount){mc.geometry.dispose();material.dispose();throw new Error('Marching-cubes case counting does not match this renderer version');}
  const geometry=new THREE.BufferGeometry();
  for(const name of ['position','normal'])geometry.setAttribute(name,new THREE.BufferAttribute(mc.geometry.getAttribute(name).array.slice(0,mc.count*3),3));
  geometry.scale(half,half,half);geometry.translate(...center);
  if(!geometry.getAttribute('position').array.every(Number.isFinite)||!geometry.getAttribute('normal').array.every(Number.isFinite)){geometry.dispose();mc.geometry.dispose();material.dispose();throw new Error('Sculpture coordinates exceed finite rendering precision');}
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  mc.geometry.dispose();material.dispose();
  return {geometry,triangleCount,resolution,voxelSize:voxel,envelopeRadius:radius,fieldSupportRadius:supportRadius,splatVisitsUpper:visitsUpper};
}

/**
 * A MarchingCubes approximation of the union of equal balls around finite samples.
 * The radius/grid explicitly alter apparent topology. Geometry stays in source
 * coordinates: it is NOT normalized, recentered or scaled to a display box.
 * Caller owns the returned geometry and can reuse it for transformed instances.
 */
export function createSculptureGeometry(config,options={}){
  const sample=sampleAttractor(config,options),requestedResolution=integer(options.resolution,44,16,SCULPTURE_LIMITS.resolution,'Resolution'),maxTriangles=integer(options.maxTriangles,90000,128,SCULPTURE_LIMITS.maxTriangles,'Triangle budget');
  let resolution=requestedResolution,result;const attempts=[];
  while(true){
    result=surfaceFromSamples(sample,resolution,maxTriangles,options);attempts.push({resolution,triangleCount:result.triangleCount});
    if(!result.overflow)break;
    if(resolution===16)throw new Error('The complete finite envelope exceeds the triangle budget even at minimum resolution');
    resolution=Math.max(16,Math.floor(resolution*.75));
  }
  if(!result.triangleCount){result.geometry.dispose();throw new Error('The finite envelope has no triangles; increase envelope radius or sample depth');}
  const bounds=result.geometry.boundingBox;
  const stats={...sample.stats,representation:'finite sampled envelope',surface:'marching-cubes approximation of equal-radius union of balls',requestedResolution,resolution,triangleCount:result.triangleCount,maxTriangles,surfaceDetailReduced:resolution<requestedResolution,detailReduced:sample.stats.detailReduced||resolution<requestedResolution,budgetLimited:sample.stats.budgetLimited||resolution<requestedResolution,budgetReasons:[...sample.stats.budgetReasons,...(resolution<requestedResolution?['triangle budget']:[])],envelopeRadius:result.envelopeRadius,voxelSize:result.voxelSize,fieldSupportRadius:result.fieldSupportRadius,splatVisitsUpper:result.splatVisitsUpper,attempts,truncated:false,topologyCertified:false,label:'Finite sampled envelope — surface thickness and grid can join or close gaps.'};
  result.geometry.userData.sculpture={...stats};
  return {geometry:result.geometry,stats,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray(),center:bounds.getCenter(new THREE.Vector3()).toArray()},sampleBounds:sample.bounds};
}

/** Direct-child mesh: compatible with LoopViewer.clear() ownership/disposal. */
export function attachSculpture(viewer,config,options={}){
  const result=createSculptureGeometry(config,options);
  const material=new THREE.MeshStandardMaterial({color:options.color??PALETTE[0],roughness:.38,metalness:.24,side:THREE.DoubleSide,wireframe:options.mode==='wireframe'});
  const mesh=new THREE.Mesh(result.geometry,material);mesh.userData.sculpture=result.stats;mesh.userData.presentation='sculpture';
  viewer.clear();viewer.group.add(mesh);
  viewer.bounds=result.geometry.boundingBox.clone();viewer.center=viewer.bounds.getCenter(new THREE.Vector3());viewer.radius=Math.max(result.geometry.boundingSphere.radius,1e-4);viewer.curves=[];
  if(options.fit!==false)viewer.fit?.();
  viewer.renderer?.render(viewer.scene,viewer.camera);
  return result.stats;
}
