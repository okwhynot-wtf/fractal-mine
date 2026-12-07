import * as THREE from 'three';
import {createSculptureGeometry} from './sculpture.js';

/** Reuse a local envelope inside every member of a complete adaptive forest cut. */
export function attachAdaptiveSculpture(viewer,config,adaptive,{origin,prefixes}={}){
  const leaves=adaptive.leaves;
  if((config.constructionMode??config.mode)==='condensation')throw new Error('Leaf envelopes require replacement mode; ancestor motifs must be retained for condensation');
  if(leaves.length>80)throw new Error('Sculptural journey exceeds its complete-neighbourhood budget');
  const templates=new Map(),box=new THREE.Box3();
  const perInstanceBudget=Math.min(6000,Math.floor(480000/Math.max(1,leaves.length)));
  try{
    for(const type of new Set(leaves.map(leaf=>leaf.type)))templates.set(type,createSculptureGeometry(config,{type,applyInitial:false,depth:3,resolution:28,radiusVoxels:1,maxPoints:2400,maxTriangles:perInstanceBudget}));
    viewer.clear();
    let triangles=0;
    for(const leaf of leaves){
      const source=templates.get(leaf.type),m=leaf.transform.matrix,t=leaf.transform.translation;
      const transform=new THREE.Matrix4().set(m[0],m[1],m[2],t[0]-origin.x,m[3],m[4],m[5],t[1]-origin.y,m[6],m[7],m[8],t[2]-origin.z,0,0,0,1);
      const mesh=new THREE.Mesh(source.geometry,new THREE.MeshStandardMaterial({color:'#bd956a',metalness:.3,roughness:.5,side:THREE.DoubleSide}));
      mesh.matrixAutoUpdate=false;mesh.matrix.copy(transform);mesh.userData.focusDepth=-1;
      prefixes.forEach((prefix,i)=>{if(leaf.address===prefix||leaf.address.startsWith(prefix+'/'))mesh.userData.focusDepth=i;});
      viewer.group.add(mesh);box.union(source.geometry.boundingBox.clone().applyMatrix4(transform));triangles+=source.stats.triangleCount;
    }
    viewer.bounds=box;viewer.center=box.getCenter(new THREE.Vector3());viewer.radius=Math.max(.0001,box.getSize(new THREE.Vector3()).length()/2);viewer.curves=[];
    return {representation:'adaptive finite sampled envelopes',instances:leaves.length,triangleCount:triangles,localTemplates:[...templates].map(([type,{stats}])=>({type,...stats})),topologyCertified:false};
  }catch(error){for(const {geometry} of templates.values())geometry.dispose();throw error;}
}
