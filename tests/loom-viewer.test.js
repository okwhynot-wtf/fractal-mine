import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLoom,layouts} from '../src/families/hopf-loom.js';
import {generate} from '../src/engine/generate.js';
import {generateAdaptive} from '../src/film/recursion.js';
import {loomPreview,loomModel,loomJourney} from '../src/mine/loom-preview.js';
import {loomCamera} from '../src/mine/loom-viewer.js';
import {LoopViewer} from '../src/viewer.js';
import {listJourneyCycles,planJourney,RecursiveJourney} from '../src/mine/journey.js';
import {previewDataURL,tagsFor} from '../src/mine/variations.js';

function* expand(curves){
  for(const {generation,component,transforms,edges} of curves.batches){
    for(let i=0;i<transforms.length;i+=16){
      const m=new THREE.Matrix4().fromArray(transforms,i);
      for(const edge of edges)yield {generation,component,points:edge.map(p=>new THREE.Vector3(...p).applyMatrix4(m).toArray())};
    }
  }
}
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);

test('Instanced depth-two and selected stages agree with direct map traversal',()=>{
  for(const options of [{},{layout:'offset-right',pattern:'weave',roll:22},{layout:'chain',alternate:'tall',returnRoll:-32.5}]){
    const c=createLoom(options);
    const packed=loomPreview(loomModel(c),{depth:2,generations:'all'});
    const generated=generate(c,{depth:2,generations:'all'});
    assert.equal(packed.curves.length,generated.curves.length);
    let i=0;
    for(const edge of expand(packed.curves)){
      const reference=generated.curves[i++];
      assert.equal(edge.generation,reference.generation);
      assert.equal(edge.component,reference.component);
      edge.points.flat().forEach((x,k)=>near(x,reference.points.flat()[k]));
    }
    const one=loomPreview(loomModel(c),{depth:3,generations:[1]});
    assert.equal(one.curves.length,c.rules.filter(r=>r.from==='A').length);
    assert.throws(()=>loomPreview(loomModel(c),{depth:2,generations:[3]}));
    const changed=structuredClone(c);changed.rules[0].translation[1]+=.001;
    assert.equal(loomModel(changed),null);
  }
});

test('Every loom layout is complete at depth three with at most one draw per selected generation',()=>{
  for(const {id:layout} of layouts){
    const c=createLoom({layout,extension:16}),n=c.rules.length;
    const {curves,preview}=loomPreview(loomModel(c),{depth:3});
    assert.equal(preview.reduced,false);
    assert.equal(curves.length,n**3);
    assert.equal(curves.batches[0].transforms.length,16*n*n);
    assert.equal(curves.batches.length,1);
    const all=loomPreview(loomModel(c),{depth:8,generations:'all'});
    assert.equal(all.preview.reduced,true);assert.equal(all.preview.effectiveDepth,3);
    assert.equal(all.curves.length,1+n+n*n+n**3);
    const svg=decodeURIComponent(previewDataURL(c));
    assert.equal(svg.match(/M\d+,/g)?.length,n*n);
    assert.ok(!/NaN|Infinity/.test(svg));
    assert.ok(tagsFor(c).includes('linked loops'));
  }
  assert.notEqual(previewDataURL(createLoom({roll:0})),previewDataURL(createLoom({roll:70})));
  const tags=tagsFor(createLoom({layout:'simple',alternate:'triaxial'}));
  assert.ok(tags.includes('Alternating')&&tags.includes('Brunnian triple'));
});

test('Alternating and repeated looms have diverse re-openable routes with a full neighbourhood',()=>{
  for(const options of [{},{layout:'simple',alternate:'chain'},{layout:'cascade',alternate:'crown',extension:16}]){
    const c=createLoom(options),model=loomModel(c),{routes}=listJourneyCycles(c);
    assert.ok(routes.length>=6);assert.equal(routes[0].ruleIds[0],'A-0');
    assert.ok(routes.some(r=>c.rules[r.ruleIndices[0]].translation.slice(1).some(t=>t!==0)));
    assert.ok(routes[1].cycle.fixedPoint[0]>.999);
    for(const route of routes){
      const plan=planJourney(c,{cycles:6,cycleId:route.cycleId,rootIndex:route.rootIndex});
      assert.ok(plan.supported);assert.equal(plan.route.id,route.id);
      assert.ok(plan.settings.cycles>=3);
      assert.equal(plan.route.length,c.components.length);
      const g=loomJourney(model,route.cycle,plan.settings.cycles,2,route.cycle.fixedPoint);
      assert.equal(g.curves.batches.length,1+plan.settings.cycles*route.length);
      assert.equal(g.stats.truncated,false);
      assert.ok(g.curves.length<100000);
      for(const b of g.curves.batches)assert.ok(b.transforms.every(Number.isFinite));
    }
  }
});

test('Packed periodic refinement emits the same edge set as the adaptive forest cut',()=>{
  const c=createLoom({layout:'simple',alternate:'offset-left'}),model=loomModel(c);
  const route=listJourneyCycles(c).routes.find(r=>r.label.startsWith('Upper')).cycle;
  for(const detail of [1,2]){
    const expected=generateAdaptive(c,{cycle:route,cycleDepths:1,localDepth:detail});
    const packed=loomJourney(model,route,1,detail,route.fixedPoint);
    assert.equal(packed.curves.length,expected.curves.length);
    assert.equal(packed.stats.nodeCount,expected.stats.nodeCount);
    const expectedByLevel=Map.groupBy(expected.curves,edge=>edge.generation);
    for(const edge of expand(packed.curves)){
      const reference=expectedByLevel.get(edge.generation);
      const i=reference.findIndex(c=>edge.points.every((p,j)=>p.every((v,k)=>Math.abs(v+route.fixedPoint[k]-c.points[j][k])<1e-7)));
      assert.ok(i>=0);reference.splice(i,1);
    }
  }
});

test('Portrait and landscape views frame both tips and every first and second-level edge',()=>{
  for(const c of [createLoom(),createLoom({layout:'uneven',alternate:'crown',pattern:'helix'}),createLoom({layout:'cascade',extension:16})]){
    const {curves}=loomPreview(loomModel(c),{depth:2,generations:'all'});
    const edges=Array.from(expand(curves));
    for(const aspect of [.5625,1.8])for(const view of ['iso','front','top','side']){
      const frame=loomCamera(curves,view,aspect,37,aspect<.8);
      const camera=new THREE.PerspectiveCamera(37,aspect,.0001,100);
      camera.position.fromArray(frame.position);camera.up.fromArray(frame.up);camera.lookAt(...frame.target);camera.updateMatrixWorld();
      for(const {points} of edges)for(const point of points){
        const p=new THREE.Vector3(...point).project(camera);
        assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.9&&Math.abs(p.z)<1);
      }
    }
  }
});

function mockViewer(){
  const viewer=Object.create(LoopViewer.prototype);
  let loop=null;
  Object.assign(viewer,{renderer:{setAnimationLoop(f){loop=f;},getAnimationLoop(){return loop;},getSize:v=>v.set(800,600),
    getDrawingBufferSize:v=>v.set(800,600),getPixelRatio:()=>1,getClearColor:c=>c.set(0),getClearAlpha:()=>0,
    setSize(){},setPixelRatio(){},setClearColor(){},render(scene,camera){
      for(const mesh of viewer.group.children)mesh.onBeforeRender(this,scene,camera);
    }},camera:new THREE.PerspectiveCamera(37,4/3,.001,100),group:new THREE.Group(),
    controls:{target:new THREE.Vector3(),enabled:true,update(){}},axes:{visible:false}});
  return viewer;
}

test('Journey scrubbing reuses instanced rods, updates context uniforms and restores static geometry',async()=>{
  const c=createLoom({layout:'cascade',alternate:'crown'}),viewer=mockViewer(),journey=new RecursiveJourney(viewer);
  const original=loomPreview(loomModel(c),{depth:3}).curves;
  viewer.setCurves(original,{mode:'solid'});
  const mesh=viewer.group.children[0];
  assert.ok(mesh.isInstancedMesh);
  assert.equal(mesh.count*mesh.geometry.index.count,6*original.length);
  let released=0;mesh.addEventListener('dispose',()=>released++);
  const result=await journey.prepare(c,{cycles:3,material:'wireframe'});
  assert.ok(result.supported,result.message);
  assert.equal(result.settings.cycles,3);
  assert.equal(result.settings.generator,'loom-periodic-v1');assert.equal(released,0);
  const first=viewer.group.children[0];first.addEventListener('dispose',()=>released++);
  for(const u of [0,.25,.5]){
    journey.seek(u);
    assert.ok(viewer.camera.position.toArray().every(Number.isFinite));
    assert.equal(first.material.uniforms.widthScale.value,0);
    assert.equal(first.material.uniforms.viewportSize.value.x,800);
  }
  assert.ok(first.material.uniforms.alpha.value<.03);
  assert.equal(first.visible,false);
  assert.ok(viewer.camera.near<result.stats.minimumCameraScale);
  journey.stop();assert.equal(released,1);assert.deepEqual(viewer.group.children,[mesh]);
  assert.equal(viewer.curves,original);
  viewer.clear();assert.equal(released,2);
});

test('Portrait fit survives a roll adjustment and portrait image export restores viewer state',()=>{
  const viewer=mockViewer();
  viewer.resize=()=>{};
  viewer.axes=new THREE.AxesHelper();
  viewer.camera.aspect=9/16;
  viewer.controls.update=()=>viewer.camera.lookAt(viewer.controls.target);
  function load(roll){viewer.setCurves(loomPreview(loomModel(createLoom({roll}))).curves);}
  load(0);viewer.fit('iso');
  const first=viewer.group.children[0].rotation.z;
  assert.ok(first>1);
  load(70);assert.equal(viewer.group.children[0].rotation.z,first);
  const sizes=[],alphas=[];
  viewer.renderer.setSize=(w,h)=>sizes.push([w,h]);
  viewer.renderer.setClearColor=(_,a)=>alphas.push(a);
  viewer.renderer.domElement={toBlob:(callback,mime)=>{assert.equal(mime,'image/png');callback(null);}};
  viewer.exportImage();
  assert.deepEqual(sizes,[[1800,3200],[800,600]]);
  assert.deepEqual(alphas,[1,0]);
  viewer.camera.aspect=4/3;viewer.fit('front');
  assert.equal(viewer.group.children[0].rotation.z,0);
  viewer.clear();
});
