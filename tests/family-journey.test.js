import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {familyEntries,legacyFamilyEntries,familyOf,verifyFamilySymmetry} from '../src/families/catalogue.js';
import {createRecord,exportRecord,importRecord} from '../src/mine/records.js';
import {planJourney,RecursiveJourney,JOURNEY_LIMITS} from '../src/mine/journey.js';
import {createStagePath,stageCamera} from '../src/mine/stage-path.js';
import {attachAdaptiveSculpture} from '../src/mine/sculpture-journey.js';

const json=value=>JSON.parse(JSON.stringify(value));
const camera={position:[3,2,4],target:[0,0,0],up:[0,1,0]};

test('all 24 family presets keep validated parameters and selected journeys after a saved-record roundtrip',async t=>{
  const entries=familyEntries();
  assert.equal(entries.length,24);
  assert.equal(new Set(entries.map(entry=>familyOf(entry.config)?.id)).size,8);
  for(const [index,entry] of entries.entries())await t.test(entry.id,async()=>{
    const before=JSON.stringify(entry.config),family=familyOf(entry.config);
    assert.ok(family,'the original recipe must match its semantic family');
    const initialPlan=planJourney(entry.config);
    assert.equal(initialPlan.supported,true,initialPlan.message);
    // Exercise an explicitly selected nondefault route, not just automatic selection.
    const selected=initialPlan.cycles.at(-1);
    const plan=planJourney(entry.config,{
      cycleId:selected.cycleId,rootIndex:selected.rootIndex,cycles:2,localDepth:1,
      contextDepth:0,seconds:37.5,samples:24,thickness:.019,fovDegrees:53,
      view:index%2?'top':'side',palette:index%2?'component':'uniform',
      material:family.id==='sculptures'?'sculpture':'solid'
    });
    assert.equal(plan.supported,true,plan.message);
    const savedSettings={...plan.settings,portrait:index%2===0};
    const record=await createRecord({
      config:entry.config,name:`Saved ${entry.name} · 🌀`,parentId:entry.id,
      tags:['roundtrip',family.id],createdAt:'2026-12-07T00:00:00.000Z',
      journeySettings:savedSettings
    });
    const imported=await importRecord(await exportRecord(record));
    assert.equal(JSON.stringify(entry.config),before,'saving must not mutate the source recipe');
    // JSON has one zero representation; -0 and +0 encode the same affine map.
    assert.deepEqual(imported,json(record),'the complete JSON envelope must roundtrip');
    assert.deepEqual(imported.journeySettings,savedSettings);
    assert.deepEqual(imported.config.design,entry.config.design);
    assert.deepEqual(json(imported.config.components),json(entry.config.components));
    assert.deepEqual(json(imported.config.rules),json(record.config.rules));
    const restoredFamily=familyOf(imported.config);
    assert.equal(restoredFamily?.id,family.id,'sanitization must preserve the validated family');
    assert.deepEqual(restoredFamily.parameters,family.parameters);
    assert.equal(verifyFamilySymmetry(imported.config).valid,true,'import clears cached labels but retains independently checkable symmetry data');
    const restored=planJourney(imported.config,imported.journeySettings);
    assert.equal(restored.supported,true,restored.message);
    assert.deepEqual(restored.settings,plan.settings);
    assert.deepEqual(restored.route.ruleIndices,plan.route.ruleIndices);
    assert.deepEqual(json(restored.route.cycle.transform),json(plan.route.cycle.transform));
    assert.equal(restored.route.rootIndex,selected.rootIndex);

    // Exact route selection must also reconstruct the intermediate A/B camera stages.
    const oldPath=createStagePath(entry.config,plan.route.cycle);
    const newPath=createStagePath(imported.config,restored.route.cycle);
    const oldRoot=entry.config.initial?.[plan.route.rootIndex];
    const newRoot=imported.config.initial?.[restored.route.rootIndex];
    for(let generation=0;generation<=2*oldPath.rules.length;generation+=.5){
      assert.deepEqual(json(stageCamera(camera,newPath,generation,newRoot)),json(stageCamera(camera,oldPath,generation,oldRoot)));
    }
    if(family.id==='alternating'){
      assert.equal(restored.route.length,2);
      assert.notEqual(newPath.stages[0].type,newPath.stages[1].type);
      assert.equal(newPath.rules[0].to,newPath.rules[1].from);
      assert.equal(newPath.rules[1].to,newPath.rules[0].from);
    }
  });
});

test('all earlier v1 presets retain their generating geometry and journey route on import',async()=>{
  for(const entry of legacyFamilyEntries()){
    const plan=planJourney(entry.config),record=await createRecord({config:entry.config,journeySettings:plan.settings}),restored=await importRecord(await exportRecord(record));
    assert.equal(plan.supported,true,entry.id);assert.equal(familyOf(restored.config)?.version,'v1');
    assert.deepEqual(json(restored.config.components),json(entry.config.components));assert.deepEqual(json(restored.config.rules),json(entry.config.rules));
    const reopened=planJourney(restored.config,restored.journeySettings);assert.equal(reopened.supported,true,entry.id);assert.deepEqual(reopened.route.ruleIndices,plan.route.ruleIndices);
  }
});

function budgetViewer(){
  const group=new THREE.Group(),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(37,4/3,.001,1000);scene.add(group);camera.position.set(4,3,5);
  const original=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());group.add(original);
  let size=new THREE.Vector2(640,480),ratio=1,colour=new THREE.Color(0),alpha=0,loop=null;
  const renderer={setAnimationLoop(fn){loop=fn;},getAnimationLoop(){return loop;},getSize(v){return v.copy(size);},setSize(w,h){size.set(w,h);},getPixelRatio(){return ratio;},setPixelRatio(r){ratio=r;},getClearColor(v){return v.copy(colour);},getClearAlpha(){return alpha;},setClearColor(c,a){colour.set(c);alpha=a;},render(){}};
  const viewer={group,scene,camera,renderer,axes:{visible:true},controls:{enabled:true,autoRotate:false,enableDamping:true,target:new THREE.Vector3(),update(){}},bounds:new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1)),center:new THREE.Vector3(),radius:2,curves:[],clear(){for(const mesh of [...group.children]){mesh.geometry?.dispose();mesh.material?.dispose();group.remove(mesh);}},setCurves(curves){this.clear();this.curves=curves;this.bounds=new THREE.Box3();for(const curve of curves)for(const p of curve.points)this.bounds.expandByPoint(new THREE.Vector3(...p));for(const type of new Set(curves.map(c=>c.component))){const mesh=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial());mesh.userData.component=type;group.add(mesh);}this.center=this.bounds.getCenter(new THREE.Vector3());this.radius=this.bounds.getSize(new THREE.Vector3()).length()/2;}};
  return {viewer,original};
}

test('all 24 v2 presets prepare real complete journeys within geometry and precision budgets',async t=>{
  let maxSegments=0,maxLeaves=0,maxTriangles=0,reduced=0;
  for(const entry of familyEntries()){
    const {viewer,original}=budgetViewer(),journey=new RecursiveJourney(viewer);
    const result=await journey.prepare(entry.config,{cycles:3,localDepth:2,material:entry.config.presentation.kind==='sculpture'?'sculpture':'solid'});
    assert.equal(result.supported,true,`${entry.id}: ${result.message}`);assert.equal(result.stats.truncated,false,entry.id);
    assert.ok(result.stats.segmentCount<=JOURNEY_LIMITS.maxSegments);assert.ok(result.stats.leafCount<=JOURNEY_LIMITS.maxLeaves);assert.ok(result.stats.nodeCount<=JOURNEY_LIMITS.maxNodes);assert.ok(result.stats.curveCount<=JOURNEY_LIMITS.maxCurves);assert.ok(result.stats.minimumCameraScale>=JOURNEY_LIMITS.minimumScale*(1-1e-10));
    maxSegments=Math.max(maxSegments,result.stats.segmentCount);maxLeaves=Math.max(maxLeaves,result.stats.leafCount);if(result.settings.cycles<3||result.settings.localDepth<2)reduced++;
    if(result.stats.sculpture){assert.ok(result.stats.sculpture.instances<=80);assert.ok(result.stats.sculpture.triangleCount<=480000);maxTriangles=Math.max(maxTriangles,result.stats.sculpture.triangleCount);}
    for(const u of [0,.25,.5,.75,1]){journey.renderAt(u);assert.ok(viewer.camera.position.toArray().every(Number.isFinite));assert.ok(viewer.camera.projectionMatrix.elements.every(Number.isFinite));}
    journey.stop();assert.deepEqual(viewer.group.children,[original]);journey.dispose();viewer.clear();
  }
  t.diagnostic(JSON.stringify({presets:24,maxSegments,maxLeaves,maxTriangles,adjustedDetailOrCycles:reduced}));
});

test('retained-seed families reject leaf-only sculpture journeys while keeping their tube journeys',()=>{
  const entries=familyEntries().filter(entry=>entry.config.constructionMode==='condensation');
  assert.equal(entries.length,6);
  for(const entry of entries){
    const before=JSON.stringify(entry.config),sculpture=planJourney(entry.config,{material:'sculpture'});
    assert.equal(sculpture.supported,false,entry.id);
    assert.equal(sculpture.code,'condensation-sculpture');
    assert.equal(planJourney(entry.config,{material:'solid'}).supported,true);
    // Direct renderer callers must obey the same semantic guard before touching a viewer.
    assert.throws(()=>attachAdaptiveSculpture(null,entry.config,{leaves:[]}),/replacement mode/);
    assert.equal(JSON.stringify(entry.config),before);
  }
});
