import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {laceLines,apply} from './lace.js';
import {lobeCloud} from './lobe-cloud.js';
import {lobeObject} from './lobe-light.js';
import {bloom} from './bloom.js';
import {parallax,shadowDifference} from './parallax.js';

const xyz=(...v)=>new THREE.Vector3(...v);
const directions={ring:[.19,-.33,.91],passages:[-1,0,1],portrait:[.546,-.674,.497],X:[1,0,0],Y:[0,1,0],Z:[0,0,1],tilt:[.64,.75,.98]};
const smooth=t=>t*t*(3-2*t);
const clamp=t=>Math.min(1,Math.max(0,t));

function geometry({positions,colors}){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(positions,3));
  if(colors)g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  g.computeBoundingBox();
  return g;
}
function points(data,color,size,opacity){
  return new THREE.Points(geometry(data),new THREE.PointsMaterial({
    color,size,opacity,sizeAttenuation:false,vertexColors:!!data.colors,
    transparent:true,depthWrite:false
  }));
}

export class StudyRenderer{
  constructor(host,onMotion){
    this.host=host;this.onMotion=onMotion;this.ticket=0;
    const renderer=this.renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.setClearColor(0x070e17);renderer.autoClear=false;
    host.prepend(renderer.domElement);
    renderer.domElement.setAttribute('aria-label','Three-dimensional study. Drag to turn, pinch or scroll to zoom, right-drag to pan.');
    this.scene=new THREE.Scene();
    const cam=this.camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,200);
    cam.up.set(0,0,1);cam.position.set(0,-5,3);
    const controls=this.controls=new OrbitControls(cam,renderer.domElement);
    controls.minZoom=.25;controls.maxZoom=150;controls.autoRotateSpeed=1.1;
    controls.addEventListener('change',()=>this.draw());
    controls.addEventListener('start',()=>{this.stop();this.onMotion('');});
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);
    this.objects=[];
  }
  clear(){
    this.stop();
    for(const o of this.objects)o.traverse(part=>{part.material.dispose();part.geometry.dispose();});
    this.scene.clear();this.objects=[];this.px=null;this.route=null;
  }
  dispose(){
    ++this.ticket;this.observer.disconnect();this.clear();this.controls.dispose();
    this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();
  }
  async load(data,keep=false){
    this.stop();
    const ticket=++this.ticket,{kind,params:p}=data;
    const px=kind==='parallax'?await parallax(p):null;
    if(this.ticket!==ticket)return;
    this.clear();
    this.split=!!px&&p.part==='pair';this.kind=kind;
    let detail;
    if(px){
      this.px=px;
      px.clouds.forEach((cloud,i)=>{
        if(p.part===(i?'first':'second'))return;
        const positions=Float32Array.from(cloud,x=>(x+.5)/px.side-.5);
        this.objects.push(points({positions},i?0x3ce0cf:0xffb14b,p.depth===1?4:1.1,p.depth===1?.96:.08));
      });
      detail={tip:px.tip,cycles:px.cycles,pair:px.pair,words:px.words,count:612**p.depth};
    }else if(kind==='lobes'){
      this.lobeView=p.mode==='tips'?'ring':'portrait';
      const cloud=lobeCloud(p);
      this.objects.push(lobeObject(cloud,p.part==='contacts'));
      if(p.part==='all')this.route=cloud.model.maps[0];
      detail={...cloud.model,count:cloud.count,total:cloud.total,zoom:1/cloud.model.r};
    }else if(kind==='bloom'){
      const cloud=bloom(p);
      this.objects.push(points(cloud,0xffffff,[0,9,6,3.7,2,1.25,1.25,1.25,1.25][p.depth],p.depth<=4?.92:.29));
      detail={count:cloud.count,total:cloud.total};
    }else{
      const lines=laceLines(data);
      const material=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,
        opacity:p.depth===1?1:kind==='sixfold'?.65:.83,depthWrite:false});
      this.objects.push(new THREE.LineSegments(geometry(lines),material));
      if(p.part==='all')this.route=lines.route;
      detail={count:lines.segments,maps:lines.maps.length,zoom:1/lines.route.r};
    }
    for(const o of this.objects)if(o.isPoints)o.userData.alpha=o.material.opacity;
    this.scene.add(...this.objects);
    this.center=xyz();
    if(kind==='bloom'&&p.part||kind==='sixfold'&&p.part==='single'||kind==='lobes'&&['single','adjacent'].includes(p.part))this.objects[0].geometry.boundingBox.getCenter(this.center);
    if(!keep||p.part==='single'||!this.halfWidth)this.view(['compass','sixfold'].includes(kind)&&p.part!=='single'?'X':'tilt');
    else this.resize();
    return detail;
  }
  view(name){
    if(!this.objects.length)return;
    if(name==='tilt'&&this.kind==='lobes')name=this.lobeView;
    this.stop();
    const cam=this.camera;
    this.controls.target.copy(this.center);cam.zoom=1;
    const dir=xyz(...directions[name]).normalize();
    cam.position.copy(this.center).addScaledVector(dir,50);
    this.controls.update();
    // Snap after OrbitControls' polar-angle clamp. On Z choose an explicit up vector.
    cam.position.copy(this.center).addScaledVector(dir,50);
    if(name==='Z'||name==='passages')cam.up.set(0,1,0);
    cam.lookAt(this.center);cam.up.set(0,0,1);
    cam.updateMatrixWorld();
    const basis=cam.matrixWorldInverse.elements;
    let dx=0,dy=0;
    for(const obj of this.objects){
      const pos=obj.geometry.attributes.position.array;
      for(let k=0;k<pos.length;k+=3){
        const x=pos[k]-this.center.x,y=pos[k+1]-this.center.y,z=pos[k+2]-this.center.z;
        dx=Math.max(dx,Math.abs(x*basis[0]+y*basis[4]+z*basis[8]));
        dy=Math.max(dy,Math.abs(x*basis[1]+y*basis[5]+z*basis[9]));
      }
    }
    this.halfWidth=Math.max(.02,dx);this.halfHeight=Math.max(.02,dy);
    this.resize();
    if(this.px&&name!=='tilt'){
      const count=shadowDifference(this.px,'XYZ'.indexOf(name));
      this.onMotion(name+' · '+count.toLocaleString()+' differing shadow cells');
    }else this.onMotion('');
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.host;
    if(!w||!h||!this.objects.length)return;
    this.renderer.setSize(w,h,false);
    this.stacked=this.split&&w<540&&h>w;
    this.host.parentElement.classList.toggle('stacked',this.stacked);
    this.w=this.split&&!this.stacked?Math.floor(w/2):w;
    this.h=this.stacked?Math.floor(h/2):h;
    const aspect=this.w/this.h;
    const half=Math.max(this.halfWidth/aspect,this.halfHeight)*1.17;
    const cam=this.camera;
    cam.left=-half*aspect;cam.right=half*aspect;cam.top=half;cam.bottom=-half;
    cam.updateProjectionMatrix();this.draw();
  }
  draw(){
    if(!this.w||!this.objects.length)return;
    const r=this.renderer;r.clear();
    // Increase contrast on zoom without burning dense regions to white on small screens.
    for(const o of this.objects)if(o.isPoints&&this.kind==='lobes'){
      const size=Math.max(1.3,o.userData.baseSize*Math.pow(Math.min(this.w,this.h)*r.getPixelRatio()/460,.7)*Math.sqrt(this.camera.zoom));
      o.material.uniforms.size.value=Math.min(size,18);
      if(this.child)this.child.material.uniforms.size.value=o.material.uniforms.size.value;
    }else if(o.isPoints){
      const density=Math.max(.65,Math.min(this.w,this.h)/390*r.getPixelRatio());
      o.material.opacity=Math.min(.98,o.userData.alpha*density*Math.max(1,this.camera.zoom));
    }
    const {w,h,stacked}=this;
    r.setScissorTest(true);
    const count=this.split?2:1;
    for(let i=0;i<count;i++){
      const x=stacked?0:i*w,y=stacked?(1-i)*h:0;
      r.setViewport(x,y,w,h);r.setScissor(x,y,w,h);
      if(this.split)this.objects.forEach((o,j)=>{o.visible=i===j;});
      r.render(this.scene,this.camera);
    }
    r.setScissorTest(false);
  }
  stop(){
    cancelAnimationFrame(this.frame);this.frame=null;
    this.controls.autoRotate=false;this.controls.enabled=true;this.animateAt=null;
    if(this.turning){
      for(const o of this.objects){o.rotation.z=0;o.position.setScalar(0);}
      this.turning=false;this.draw();
    }
    if(this.child){
      const parent=this.objects[0];
      parent.remove(this.child);this.child.material.dispose();this.child=null;
      parent.position.set(0,0,0);parent.quaternion.identity();parent.scale.setScalar(1);
      if(this.kind==='lobes')parent.material.uniforms.reveal.value=1;
      else parent.material.opacity=this.opacity;
      this.draw();
    }
    this.onMotion('');
  }
  pause(){
    cancelAnimationFrame(this.frame);this.frame=null;
  }
  play(seconds){
    this.pause();
    const start=performance.now()-this.progress*seconds*1000;
    const tick=now=>{
      this.progress=clamp((now-start)/(seconds*1000));
      this.animateAt(this.progress);
      if(this.progress<1)this.frame=requestAnimationFrame(tick);
      else this.stop();
    };
    this.frame=requestAnimationFrame(tick);
  }
  seek(t){
    this.pause();this.progress=clamp(t);this.animateAt(this.progress);
  }
  prepare(turn,generations,viewpoint){
    this.stop();this.progress=0;
    this.controls.enabled=false;
    if(turn||!this.route){
      this.turning=true;
      this.animateAt=t=>{
        for(const o of this.objects){
          o.rotation.z=2*Math.PI*t;
          o.position.copy(this.center).applyQuaternion(o.quaternion).negate().add(this.center);
        }
        this.draw();this.onMotion('Rotation · '+Math.round(360*t)+'°',t);
      };
      return;
    }
    this.view(viewpoint);
    const {Q,r}=this.route,root=this.objects[0];
    const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(
      Q[0],Q[1],Q[2],0,Q[3],Q[4],Q[5],0,Q[6],Q[7],Q[8],0,0,0,0,1));
    const lobes=this.kind==='lobes';
    const offset=lobes?xyz(...this.route.t):xyz(...apply(this.route,[.5,0,0])).sub(xyz(.5,0,0));
    this.opacity=root.material.opacity;
    const Child=lobes?THREE.Points:THREE.LineSegments;
    const child=this.child=new Child(root.geometry,root.material.clone());
    child.position.copy(offset);child.quaternion.copy(rotation);child.scale.setScalar(r);
    root.add(child);this.controls.enabled=false;
    const inverse=rotation.clone().invert();
    this.animateAt=t=>{
      const progress=t*generations;
      const level=Math.min(generations-1,Math.floor(progress)),u=smooth(progress-level),scale=r**(-u);
      // At u=1 the parent transform is exactly the inverse of the selected map.
      root.quaternion.identity().slerp(inverse,u);root.scale.setScalar(scale);
      root.position.copy(offset).applyQuaternion(root.quaternion).multiplyScalar(-scale*smooth(clamp(1.6*u)));
      if(lobes){
        child.material.uniforms.reveal.value=smooth(clamp(2*u));
        root.material.uniforms.reveal.value=1-smooth(clamp((u-.38)/.55));
      }else{
        child.material.opacity=this.opacity*smooth(clamp(4*u));
        root.material.opacity=this.opacity*(1-smooth(clamp((u-.42)/.45)));
      }
      this.draw();this.onMotion('Following one copy · '+(r**(-level)*scale).toFixed(1)+'×',t);
    };
  }
}
