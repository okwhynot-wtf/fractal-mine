import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {constructionKey,patterns,readRecipe,recipe,spatialFamilies,spatialParent,startingPoints,studyEntry,parseStudy,studyHash} from '../src/mine/studies/catalogue.js';
import {mineSpatial,describe} from '../src/mine/studies/miner.js';
import {apply,laceLines,mapsFor} from '../src/mine/studies/lace.js';
import {bloomMaps,bloom} from '../src/mine/studies/bloom.js';
import {norm,operatorNorm} from '../src/engine/math.js';
import {createSearchWorkerHandler} from '../src/mine/search-worker.js';
import {openSessionStore} from '../src/mine/sessions.js';
import {checkedData,configurationCount} from '../src/mine/session-data.js';
import {sessionFinds,searchArchive} from '../src/mine/session-results.js';

const options=(kind,settings={})=>({
  parents:startingPoints.filter(e=>e.study.kind===kind).map(spatialParent),
  seed:104729,rounds:6,population:12,ruleMode:'explore',symmetryMode:'prefer',...settings
});
const neighbourhood=(kind,params)=>options(kind,{parents:[spatialParent(studyEntry(recipe(kind,params)))],ruleMode:'family',rounds:3});

for(const {id,name} of spatialFamilies)test(name+' produces repeatable ranked variations through the worker',async()=>{
  const input=options(id),messages=[];
  await createSearchWorkerHandler(message=>messages.push(message))({data:{id:'one',options:input}});
  const {result,error}=messages.at(-1);
  assert.equal(error,undefined);
  assert.deepEqual(result,await mineSpatial(input));
  assert.equal(result.discoveries.length,72);
  assert.equal(result.candidates.length,12);
  assert.ok(messages.some(m=>m.progress));
  const seen=new Set(input.parents.map(e=>constructionKey(e.config)));
  for(const [i,e] of result.discoveries.entries()){
    assert.equal(e.config.kind,id);
    assert.deepEqual(readRecipe(e.config),e.config);
    assert.deepEqual(parseStudy('#'+e.id),e.config);
    assert.equal(seen.has(constructionKey(e.config)),false);
    assert.ok(Number.isFinite(e.noveltyScore));
    if(i)assert.ok(e.noveltyScore<=result.discoveries[i-1].noveltyScore);
    seen.add(constructionKey(e.config));
  }
  assert.ok(result.discoveries[0].noveltyScore>result.discoveries.at(-1).noveltyScore);
});

test('Parallax descriptors resolve tip displacements even when their coarse spatial bins agree',async()=>{
  const signatures=new Set();
  for(let match=1;match<=480;match++){
    const vector=await describe(recipe('parallax',{mode:'tips',match}));
    signatures.add(JSON.stringify(vector));
  }
  assert.equal(signatures.size,480);
});

test('the six original links and their artwork survive migration, and hashes omit new defaults',()=>{
  for(const {id} of spatialFamilies){
    const link='#study-'+id;
    assert.equal(studyHash(parseStudy(link)),link);
    assert.equal(studyEntry(parseStudy(link)).preview,'studies/'+id+'.webp');
  }
  assert.equal(studyHash(parseStudy('#study-sixfold?pattern=160&part=rings')),'#study-sixfold?pattern=160&part=rings');
  assert.equal(studyHash(parseStudy('#study-borromean?span=14')),'#study-borromean?span=14');
  assert.throws(()=>parseStudy('#study-compass?spokes=10&depth=5'));
  assert.throws(()=>parseStudy('#study-bloom?curve=101'));
  assert.throws(()=>parseStudy('#study-sixfold?roll=400'));
  assert.equal(constructionKey(recipe('parallax',{mode:'original',word:'01'})),
    constructionKey(recipe('parallax',{mode:'tips',match:1,part:'second',word:'10',depth:1})));
});

test('child roll is a true change to the recursive maps and fixes both local endpoints',()=>{
  for(const kind of ['sixfold','borromean','compass']){
    const original=recipe(kind),variant=recipe(kind,{roll:57});
    const a=mapsFor(original),b=mapsFor(variant);
    assert.equal(a.length,b.length);
    for(const [i,m] of b.entries()){
      assert.ok(m.r>0&&m.r<1);
      assert.ok(Math.abs(operatorNorm(m.Q)-1)<1e-9);
      if(kind!=='sixfold')for(const x of [0,1])assert.deepEqual(apply(m,[x,0,0]),apply(a[i],[x,0,0]));
    }
    assert.notDeepEqual(laceLines({...variant,params:{...variant.params,depth:2}}).positions,
      laceLines({...original,params:{...original.params,depth:2}}).positions);
  }
  for(let spokes=3;spokes<=10;spokes++){
    const maps=mapsFor(recipe('compass',{spokes,radius:300,roll:-127}));
    assert.equal(maps.length,2+2*spokes);
    for(let i=0;i<spokes;i++){
      const point=apply(maps[i+2],[1,0,0]);
      assert.ok(point.every((v,k)=>Math.abs(v-maps[spokes+i+2].t[k])<1e-12));
    }
  }
});

test('Bloom extremes keep a radius 0.5 ball invariant with contraction bounded below one',()=>{
  for(const size of [60,105])for(const curve of [0,100])for(const roll of [-180,0,179]){
    const p={size,roll,curve,part:0,depth:3};
    for(const {v,A,h} of bloomMaps(p)){
      const d=1-.5*norm(h);
      assert.ok(norm(v)+operatorNorm(A)*.5/d<.5);
      assert.ok(operatorNorm(A)/d**2<1);
    }
    assert.ok(bloom(p).positions.every(Number.isFinite));
  }
});

test('strict lace constrains whole-family layouts and nearby searches keep the selected layout',async()=>{
  const strict=await mineSpatial(options('sixfold',{symmetryMode:'strict'}));
  assert.ok(strict.discoveries.every(e=>patterns[e.config.params.pattern-1].turns>1));
  const free=await mineSpatial(options('sixfold',{symmetryMode:'unrestricted',rounds:1}));
  assert.ok(free.discoveries.some(e=>patterns[e.config.params.pattern-1].turns===1));
  const local=await mineSpatial(neighbourhood('sixfold',{pattern:117,roll:170,part:'single'}));
  assert.ok(local.discoveries.every(e=>e.config.params.pattern===117&&e.config.params.part==='all'));
});

test('an edited source survives a mixed session, export and replay with per-family checkpoints',async t=>{
  const store=await openSessionStore({indexedDB:new IDBFactory()});
  t.after(()=>store.close());
  const {id}=await store.create({name:'Wheels'});
  const first=neighbourhood('compass',{spokes:7,roll:42,radius:152});
  for(const input of [first,options('bloom',{rounds:1})]){
    const {revision}=await store.get(id);
    const start=await store.beginRun(id,{replayOptions:input},{expectedRevision:revision});
    const result=await mineSpatial(input);
    await store.completeRun(id,start.run.id,result,{expectedRevision:start.session.revision});
  }
  const restored=await store.import(await store.export(id));
  const session=await store.get(restored.id),finds=sessionFinds(session);
  assert.equal(finds.length,48);
  assert.equal(finds[0].study.kind,'bloom');
  const [row]=session.runs,old=sessionFinds(session,row.id);
  assert.equal(old.length,36);
  assert.ok(old[0].miningRecommended);
  assert.ok(old.every(e=>e.study.params.spokes===7&&Math.abs(e.study.params.radius-152)<=34));
  assert.deepEqual(await mineSpatial(row.replayOptions),row.result);
  const archive=searchArchive(session,first.parents[0].config);
  assert.ok(archive.records.every(r=>r.config.kind==='compass'));
  const more=await mineSpatial({...first,archive});
  assert.ok(more.discoveries.length>0&&more.discoveries.every(r=>!old.some(e=>e.id===r.id)));
  const original={records:[{config:{family:'hopf-loom'}}]};
  assert.deepEqual(searchArchive({runs:[{archiveCheckpoint:original},...session.runs]},{family:'hopf-loom'}),original);
  assert.equal(configurationCount(first),1);
  await assert.rejects(checkedData({...first,parents:[{config:{...recipe('compass'),params:{spokes:800}}}]}),/Invalid study setting/);
});
