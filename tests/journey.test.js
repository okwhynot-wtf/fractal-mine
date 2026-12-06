import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {RecursiveJourney,JOURNEY_LIMITS,journeyDepth,contextOpacity,precisionCycleLimit,listJourneyCycles,planJourney} from '../src/mine/journey.js';
import {rotation,scaleMatrix,matMul} from '../src/engine/math.js';

const config=()=>({id:'journey-test',family:'test',constructionMode:'replacement',components:[{id:'A',seed:{type:'polygon',sides:3}},{id:'B',seed:{type:'polygon',sides:4}}],rules:[{id:'a',from:'A',to:'A',matrix:matMul(rotation('z',.4),scaleMatrix(.4)),translation:[.3,0,0]},{id:'b',from:'A',to:'A',matrix:scaleMatrix(.35),translation:[-.3,0,0]},{id:'c',from:'B',to:'B',matrix:scaleMatrix(.3),translation:[0,.4,0]}],initial:[{type:'A'},{type:'B',translation:[2,0,0]}]});
const near=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,`${a} differs from ${b}`);
const vectorNear=(a,b)=>a.forEach((v,i)=>near(v,b[i]));

function mockViewer(){
  const camera=new THREE.PerspectiveCamera(37,4/3,.01,100);camera.position.set(3,2,4);camera.lookAt(0,0,0);
  let size=new THREE.Vector2(640,480),ratio=1,clear=new THREE.Color('#123456'),alpha=0,loop=()=>{};
  const renderer={domElement:{width:640,height:480},renderCount:0,setAnimationLoop(fn){loop=fn;},getAnimationLoop(){return loop;},getSize(v){return v.copy(size);},setSize(w,h){size.set(w,h);this.domElement.width=w*ratio;this.domElement.height=h*ratio;},getPixelRatio(){return ratio;},setPixelRatio(r){ratio=r;},getClearColor(c){return c.copy(clear);},getClearAlpha(){return alpha;},setClearColor(c,a){clear.set(c);alpha=a;},render(){this.renderCount++;}};
  const group=new THREE.Group(),originalMesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0xff0000}));group.add(originalMesh);
  const scene=new THREE.Scene();scene.add(group);
  const viewer={renderer,camera,group,scene,axes:{visible:true},controls:{enabled:true,autoRotate:false,enableDamping:true,target:new THREE.Vector3(),update(){}},bounds:new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1)),center:new THREE.Vector3(),radius:2,curves:[{component:'old',points:[[0,0,0],[1,0,0]],closed:false}],clear(){for(const mesh of [...group.children]){mesh.geometry.dispose();mesh.material.dispose();group.remove(mesh);}},setCurves(curves){this.clear();this.curves=curves;const buckets=new Map(),box=new THREE.Box3();for(const curve of curves){if(!buckets.has(curve.component))buckets.set(curve.component,[]);buckets.get(curve.component).push(curve);for(const p of curve.points)box.expandByPoint(new THREE.Vector3(...p));}for(const list of buckets.values()){const geometry=new THREE.BufferGeometry().setFromPoints(list.flatMap(c=>c.points.map(p=>new THREE.Vector3(...p))));group.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial()));}this.bounds=box;this.center=box.getCenter(new THREE.Vector3());this.radius=box.getSize(new THREE.Vector3()).length()/2;}};
  return {viewer,originalMesh,originalLoop:loop};
}

test('precision guard keeps the full route above the camera scale floor and reports reduction',()=>{
  const reduced=precisionCycleLimit(.055432,5);assert.equal(reduced.cycles,3);assert.equal(reduced.reduced,true);assert.ok(reduced.minimumCameraScale>=1e-5);
  assert.equal(precisionCycleLimit(.1,5).cycles,5);assert.equal(precisionCycleLimit(1e-6,3).cycles,0);
  assert.throws(()=>precisionCycleLimit(1,3),/contracting/);
});

test('route options cover different initial types and explicit unsupported cases never become orbit',()=>{
  const c=config(),routes=listJourneyCycles(c).routes;assert.ok(routes.some(r=>r.rootIndex===0&&r.type==='A'));assert.ok(routes.some(r=>r.rootIndex===1&&r.type==='B'));
  const b=routes.find(r=>r.rootIndex===1),p=planJourney(c,{cycleId:b.cycleId,rootIndex:1,cycles:4});assert.equal(p.supported,true);assert.equal(p.settings.rootIndex,1);
  const invalid=planJourney(c,{cycleId:'no-longer-present'});assert.equal(invalid.supported,false);assert.equal(invalid.code,'route-unavailable');
  for(const rule of c.rules)rule.matrix=scaleMatrix([.2,.3,.4]);const unsupported=planJourney(c);assert.equal(unsupported.supported,false);assert.equal(unsupported.code,'no-proper-return-cycle');assert.match(unsupported.message,/Recursive zoom is unavailable/);
});

test('persisted effective options allow a later explicit depth change',()=>{
  const c=config(),first=planJourney(c,{cycles:5});const next=planJourney(c,{...first.settings,cycles:2,requestedCycles:5});assert.equal(next.settings.cycles,2);
  assert.ok(next.settings.cycles<=JOURNEY_LIMITS.maxJourneyCycles);assert.equal(next.settings.minimumScale,1e-5);
});

test('longer typed rotational cycles are supported beyond the original three-step film pilot',()=>{
  const types=['A','B','C','D','E'],c={components:types.map(id=>({id,seed:{type:'circle'}})),rules:types.map((from,i)=>({id:`r${i}`,from,to:types[(i+1)%types.length],matrix:scaleMatrix(.6),translation:[.1,0,0]})),initial:[{type:'A'}]};
  const p=planJourney(c,{cycles:3});assert.equal(p.supported,true);assert.equal(p.route.length,5);assert.equal(p.settings.cycles,3);
});

test('cosine trajectory and context fading are periodic with bounded opacity',()=>{
  near(journeyDepth(0,3),0);near(journeyDepth(.5,3),3);near(journeyDepth(1,3),0);
  near(contextOpacity(0,-1),1);near(contextOpacity(3,0),.025);near(contextOpacity(2,3),1);
  for(let i=0;i<=100;i++){const alpha=contextOpacity(i/20,1);assert.ok(alpha>=.025-1e-12&&alpha<=1);}
});

test('controller keeps config immutable and restores exact ordinary-viewer objects on stop',async()=>{
  const {viewer,originalMesh,originalLoop}=mockViewer(),c=config(),before=JSON.stringify(c),cameraPosition=viewer.camera.position.toArray(),oldCurves=viewer.curves,states=[],frames=[];
  const journey=new RecursiveJourney(viewer,{onState:s=>states.push(s.status),onFrame:f=>frames.push(f)}),prepared=await journey.prepare(c,{cycles:2,localDepth:2});
  assert.equal(prepared.supported,true);assert.equal(JSON.stringify(c),before);assert.equal(viewer.controls.enabled,false);assert.ok(!viewer.group.children.includes(originalMesh));assert.equal(journey.isReady,true);
  assert.equal(journey.play(),true);viewer.renderer.getAnimationLoop()(1000);viewer.renderer.getAnimationLoop()(1100);assert.equal(journey.isPlaying,true);assert.ok(frames.at(-1).progress>0);
  journey.seek(.5);near(frames.at(-1).cycleDepth,2);assert.equal(journey.isPlaying,false);
  journey.stop();assert.equal(viewer.group.children[0],originalMesh);assert.equal(viewer.curves,oldCurves);assert.equal(viewer.renderer.getAnimationLoop(),originalLoop);assert.equal(viewer.controls.enabled,true);assert.equal(viewer.axes.visible,true);vectorNear(viewer.camera.position.toArray(),cameraPosition);assert.equal(journey.isReady,false);assert.ok(states.includes('ready')&&states.includes('playing')&&states.includes('stopped'));
  journey.dispose();assert.equal(viewer.group.children[0],originalMesh);
});

test('unsupported preparation leaves the static viewer untouched',async()=>{
  const {viewer,originalMesh,originalLoop}=mockViewer(),c=config();for(const rule of c.rules)rule.matrix=scaleMatrix([.2,.3,.4]);
  const journey=new RecursiveJourney(viewer),result=await journey.prepare(c);assert.equal(result.supported,false);assert.equal(result.status,'unsupported');assert.equal(viewer.group.children[0],originalMesh);assert.equal(viewer.renderer.getAnimationLoop(),originalLoop);assert.equal(viewer.controls.enabled,true);assert.equal(journey.play(),false);journey.dispose();
});

test('frame capture returns requested output size and restores preview dimensions and playback',async()=>{
  const originalDocument=globalThis.document;globalThis.document={createElement(){return {width:0,height:0,getContext(){return {drawImage(){}};}};}};
  try{
    const {viewer}=mockViewer(),journey=new RecursiveJourney(viewer);await journey.prepare(config(),{cycles:2});journey.seek(.2);journey.play();const snapshot=journey.captureState();journey.pause();
    const canvas=journey.renderAt(.5,{width:360,height:640,pixelRatio:1});assert.equal(canvas.width,360);assert.equal(canvas.height,640);assert.equal(viewer.renderer.getSize(new THREE.Vector2()).x,640);assert.equal(viewer.renderer.getSize(new THREE.Vector2()).y,480);near(viewer.camera.aspect,4/3);
    assert.equal(journey.restoreState(snapshot),true);assert.equal(journey.isPlaying,true);near(journey.getState().progress,.2);journey.stop();assert.equal(journey.restoreState(snapshot),false);journey.dispose();
  }finally{globalThis.document=originalDocument;}
});

test('superseded preparations and disposed controllers cannot take over the viewer',async()=>{
  const {viewer,originalMesh}=mockViewer(),journey=new RecursiveJourney(viewer),pending=journey.prepare(config());journey.stop();const result=await pending;assert.equal(result.status,'cancelled');assert.equal(viewer.group.children[0],originalMesh);journey.dispose();await assert.rejects(()=>journey.prepare(config()),/disposed/);
});
