import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {drawLoom,loomCamera} from './mine/loom-viewer.js';

export const palette = ['#f0bf75', '#7ee3ce', '#809dfa', '#ce9be5', '#ee9a8c', '#b6d587', '#91cbeb'];
export class LoopViewer {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setClearColor(0x0c1216, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label','Interactive three-dimensional recursive loop structure. Drag to orbit, scroll to zoom, right-drag to pan.');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(37, 1, .001, 10000);
    this.camera.position.set(5, 3.4, 6);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.dampingFactor=.08;
    this.controls.autoRotateSpeed = .45;
    this.scene.add(new THREE.HemisphereLight(0xd7efff,0x566274,2.4));
    const light = new THREE.DirectionalLight(0xffe2b4,3); light.position.set(3,5,5); this.scene.add(light);
    const fill = new THREE.DirectionalLight(0x88dacc,2); fill.position.set(-3,1,-3); this.scene.add(fill);
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.axes = new THREE.AxesHelper(1.5); this.axes.visible=false; this.scene.add(this.axes);
    this.resizeObserver = new ResizeObserver(()=>this.resize()); this.resizeObserver.observe(container);
    // The largest loom contains hundreds of thousands of segments. Leave
    // its preserved frame in place once damping settles, including while
    // the user is browsing other finds.
    this.controls.addEventListener('change',()=>{this.needsFrame=true;});
    this.renderer.domElement.addEventListener('webglcontextrestored',()=>{this.needsFrame=true;});
    this.renderLoop=()=>{
      this.controls.update();
      if(this.curves?.kind==='loom-instances'){
        if(!this.needsFrame)return;
        this.camera.near=Math.max(1e-8,this.camera.position.distanceTo(this.controls.target)*.001);
        this.camera.far=Math.max(100,this.camera.near*2000);
        this.camera.updateProjectionMatrix();
        this.needsFrame=false;
      }
      this.renderer.render(this.scene,this.camera);
    };
    this.renderer.setAnimationLoop(this.renderLoop);
  }
  resize(){const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.needsFrame=true;}
  clear(){for(const child of [...this.group.children]){if(child.isInstancedMesh)child.dispose();child.geometry?.dispose();if(Array.isArray(child.material))child.material.forEach(m=>m.dispose());else child.material?.dispose();this.group.remove(child);}}
  setCurves(curves, {mode='solid', colorBy='generation', thickness=.012, components=null, paths=null, colours=palette}={}) {
    this.clear(); this.curves=curves; this.needsFrame=true;
    if(curves.kind==='loom-instances')return drawLoom(this,curves,{mode,colorBy,thickness,components},palette);
    const componentIds=[...new Set(curves.map(c=>c.component))];
    const buckets = new Map();
    const visible=curves.filter(c=>(!components||components.has(c.component))&&(!paths||paths.has(`${c.component}:${c.pathIndex}`)));
    const box=new THREE.Box3();
    for(const curve of visible){
      const key=colorBy==='generation'?curve.generation:colorBy==='component'?componentIds.indexOf(curve.component):0;
      if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(curve);
      curve.points.forEach(p=>box.expandByPoint(new THREE.Vector3(...p)));
    }
    if(!box.isEmpty()){this.bounds=box;this.center=box.getCenter(new THREE.Vector3());let radius=0;for(const c of visible)for(const p of c.points)radius=Math.max(radius,Math.hypot(p[0]-this.center.x,p[1]-this.center.y,p[2]-this.center.z));this.radius=Math.max(.1,radius);}
    for(const [key,group] of buckets){
      const color=colours[((Number(key)%colours.length)+colours.length)%colours.length];
      if(mode==='solid'){
        const positions=[],normals=[],indices=[];
        for(const curve of group)appendTube(curve,thickness*(curve.worldScale??Math.pow(.5,curve.generation)),positions,normals,indices);
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setIndex(indices);
        this.group.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,metalness:.38,roughness:.3,side:THREE.DoubleSide})));
      }else{
        const positions=[];
        for(const c of group){for(let i=1;i<c.points.length;i++)positions.push(...c.points[i-1],...c.points[i]);if(c.closed&&c.points.length>2)positions.push(...c.points.at(-1),...c.points[0]);}
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        this.group.add(new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color,transparent:true,opacity:.92})));
      }
    }
    return {visibleCurves:visible.length};
  }
  fit(view='iso'){
    if(this.curves?.kind==='loom-instances'){
      this.resize();
      const frame=loomCamera(this.curves,view,this.camera.aspect,this.camera.fov,this.camera.aspect<.8);
      // Rotate the entire display frame to keep OrbitControls' vertical
      // axis unchanged, even when switching to or from a portrait journey.
      this.loomFrameRotation=frame.frameRotation;
      for(const mesh of this.group.children)mesh.rotation.z=frame.frameRotation;
      const z=new THREE.Vector3(0,0,1);
      this.camera.position.fromArray(frame.position).applyAxisAngle(z,frame.frameRotation);
      this.camera.near=frame.distance*.001;this.camera.far=100;this.camera.updateProjectionMatrix();
      this.controls.target.fromArray(frame.target).applyAxisAngle(z,frame.frameRotation);this.controls.update();
      this.axes.position.copy(this.controls.target);this.axes.scale.setScalar(this.radius*.65);
      return;
    }
    const c=this.center||new THREE.Vector3(),r=this.radius||2;
    const directions={iso:[1,.72,1.25],front:[0,0,1],top:[0,1,.001],side:[1,0,0]};
    const d=new THREE.Vector3(...(directions[view]||directions.iso)).normalize();
    const fit=r/Math.sin(THREE.MathUtils.degToRad(this.camera.fov/2))*1.12*Math.max(1,1/this.camera.aspect);
    this.camera.position.copy(c).addScaledVector(d,fit);this.controls.target.copy(c);this.camera.near=Math.max(.0001,r/10000);this.camera.far=Math.max(100,r*1000);this.camera.updateProjectionMatrix();this.controls.update();
    this.axes.position.copy(c);this.axes.scale.setScalar(r*.65);
  }
  exportImage(filename='loop-lab.png',longEdge=3200){
    const old=new THREE.Vector2();this.renderer.getSize(old);const ratio=this.renderer.getPixelRatio();
    const colour=this.renderer.getClearColor(new THREE.Color()),alpha=this.renderer.getClearAlpha();
    const width=Math.round(longEdge*Math.min(1,this.camera.aspect)),height=Math.round(longEdge/Math.max(1,this.camera.aspect));
    try{
      this.renderer.setPixelRatio(1);this.renderer.setSize(width,height,false);this.renderer.setClearColor(0x0c1216,1);this.renderer.render(this.scene,this.camera);
      this.renderer.domElement.toBlob(blob=>{if(blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}},'image/png');
    }finally{
      this.renderer.setPixelRatio(ratio);this.renderer.setSize(old.x,old.y,false);this.renderer.setClearColor(colour,alpha);this.needsFrame=true;
    }
  }
}

function appendTube(curve,radius,positions,normals,indices){
  let pts=curve.points.map(p=>new THREE.Vector3(...p));
  if(pts.length<2)return;
  if(curve.closed&&pts[0].distanceToSquared(pts.at(-1))<1e-20)pts.pop();
  if(pts.length<2)return;
  const radial=6,offset=positions.length/3, count=pts.length;
  const tangent=new THREE.Vector3(),normal=new THREE.Vector3(),binormal=new THREE.Vector3(),previousTangent=new THREE.Vector3();
  const quaternion=new THREE.Quaternion();
  for(let i=0;i<count;i++){
    const before=pts[i===0?(curve.closed?count-1:0):i-1],after=pts[i===count-1?(curve.closed?0:count-1):i+1];
    tangent.subVectors(after,before).normalize();if(tangent.lengthSq()<.1)tangent.set(0,0,1);
    if(i===0){normal.set(Math.abs(tangent.x)<.8?1:0,Math.abs(tangent.x)<.8?0:1,0);normal.addScaledVector(tangent,-normal.dot(tangent)).normalize();}
    else{quaternion.setFromUnitVectors(previousTangent,tangent);normal.applyQuaternion(quaternion).normalize();}
    binormal.crossVectors(tangent,normal).normalize();previousTangent.copy(tangent);
    for(let j=0;j<radial;j++){const a=2*Math.PI*j/radial;const nx=normal.x*Math.cos(a)+binormal.x*Math.sin(a),ny=normal.y*Math.cos(a)+binormal.y*Math.sin(a),nz=normal.z*Math.cos(a)+binormal.z*Math.sin(a);positions.push(pts[i].x+radius*nx,pts[i].y+radius*ny,pts[i].z+radius*nz);normals.push(nx,ny,nz);}
  }
  for(let i=0;i<(curve.closed?count:count-1);i++)for(let j=0;j<radial;j++){const a=offset+i*radial+j,b=offset+i*radial+(j+1)%radial,c=offset+((i+1)%count)*radial+j,d=offset+((i+1)%count)*radial+(j+1)%radial;indices.push(a,b,c,b,d,c);}
}
