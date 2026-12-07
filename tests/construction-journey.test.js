import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {constructionEntries,createConstruction,constructionFamilies} from '../src/families/experimental-catalogue.js';
import {familyOf,createFamily,familyEntries} from '../src/families/catalogue.js';
import {createRecord,exportRecord,importRecord} from '../src/mine/records.js';
import {RecursiveJourney,planJourney} from '../src/mine/journey.js';
import {verifyFamilySymmetry} from '../src/families/symmetry.js';
import {evaluateMiningConfig} from '../src/mine/descriptor.js';
const json=value=>JSON.parse(JSON.stringify(value));
function budgetViewer(){
  const group=new THREE.Group(),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(37,4/3,.001,1000);scene.add(group);camera.position.set(4,3,5);
  const original=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());group.add(original);
  let size=new THREE.Vector2(640,480),ratio=1,colour=new THREE.Color(0),alpha=0,loop=null;
  const renderer={setAnimationLoop(fn){loop=fn;},getAnimationLoop(){return loop;},getSize(v){return v.copy(size);},setSize(w,h){size.set(w,h);},getPixelRatio(){return ratio;},setPixelRatio(r){ratio=r;},getClearColor(v){return v.copy(colour);},getClearAlpha(){return alpha;},setClearColor(c,a){colour.set(c);alpha=a;},render(){}};
  const viewer={group,scene,camera,renderer,axes:{visible:true},controls:{enabled:true,autoRotate:false,enableDamping:true,target:new THREE.Vector3(),update(){}},bounds:new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1)),center:new THREE.Vector3(),radius:2,curves:[],clear(){for(const mesh of [...group.children]){mesh.geometry?.dispose();mesh.material?.dispose();group.remove(mesh);}},setCurves(curves){this.clear();this.curves=curves;this.bounds=new THREE.Box3();for(const curve of curves)for(const p of curve.points)this.bounds.expandByPoint(new THREE.Vector3(...p));for(const type of new Set(curves.map(c=>c.component))){const mesh=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial());mesh.userData.component=type;group.add(mesh);}this.center=this.bounds.getCenter(new THREE.Vector3());this.radius=this.bounds.getSize(new THREE.Vector3()).length()/2;}};
  return {viewer,original};
}

test('nine versioned construction recipes preserve exact rules and controls through portable saving',async()=>{
  assert.equal(constructionFamilies.length,3);assert.equal(constructionEntries().length,9);assert.equal(familyEntries().length,24);
  for(const entry of constructionEntries()){
    const config=entry.config,record=await createRecord({config,name:entry.name,tags:entry.tags}),restored=await importRecord(await exportRecord(record));
    assert.equal(familyOf(restored.config)?.version,'v3',entry.id);
    assert.deepEqual(restored.config.components,json(config.components));assert.deepEqual(restored.config.rules,json(config.rules));
    assert.equal(verifyFamilySymmetry(restored.config).valid,true,entry.id);
    assert.equal(evaluateMiningConfig(config).metrics.generation.truncated,false,entry.id);
    assert.deepEqual(json(createFamily(config.design.familyId,config.design.parameters,{version:'v3'}).rules),json(config.rules));
    const edited=json(config);edited.rules[0].translation[0]+=.01;assert.equal(familyOf(edited),null,'edited coefficients cannot retain registered construction controls');
  }
});

test('all nine constructions prepare real adaptive journeys, including complete three-stage cycles',async()=>{
  for(const entry of constructionEntries()){
    const {viewer}=budgetViewer(),journey=new RecursiveJourney(viewer);
    const prepared=await journey.prepare(entry.config,{cycles:3,localDepth:2,material:'solid'});
    assert.equal(prepared.supported,true,entry.id+': '+prepared.message);
    assert.ok(viewer.curves.length>0,entry.id);
    const plan=planJourney(entry.config);
    assert.equal(plan.route.length,entry.config.components.length,entry.id);
    for(const t of [0,.2,.5,.8,1])journey.seek(t);
    assert.ok(viewer.camera.position.toArray().every(Number.isFinite));
    journey.stop();
  }
});

test('construction presets cannot silently convert into an older compiler',()=>{
  for(const family of constructionFamilies)assert.throws(()=>createFamily(family.id,{}, {version:'v2'}));
  assert.throws(()=>createConstruction('woven-edges',{stages:5}));
  assert.throws(()=>createConstruction('threaded-rings',{childSize:NaN}));
});
