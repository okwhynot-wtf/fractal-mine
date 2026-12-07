import test from 'node:test';
import assert from 'node:assert/strict';
import {familyEntries,familyOf} from '../src/families/catalogue.js';
import {createRecord,exportRecord,importRecord} from '../src/mine/records.js';
import {planJourney} from '../src/mine/journey.js';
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
