import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb';
import {openSessionStore,SESSION_BUNDLE_SCHEMA,LEGACY_SESSION_BUNDLE_SCHEMA,RECOVERY_BUNDLE_SCHEMA,SESSION_LIMITS} from '../src/mine/sessions.js';
import {checksum,readSessionBundle,bytes} from '../src/mine/session-data.js';
import {gzipText,ungzipText,fromBase64,toBase64} from '../src/mine/session-codec.js';
import {createRecord} from '../src/mine/records.js';
import {mine} from '../src/mine/search.js';
import {createFamily} from '../src/families/catalogue.js';

const json=value=>JSON.parse(JSON.stringify(value));
const code=expected=>error=>error?.code===expected;
const config=()=>({id:'loop',name:'A loop',constructionMode:'condensation',components:[{id:'A',seed:{type:'circle',radius:1}}],rules:[{id:'child',from:'A',to:'A',matrix:[.4,0,0,0,.4,0,0,0,.4],translation:[.6,0,0]}],initial:[{type:'A'}]});
const candidate=id=>({id,config:config(),descriptor:[.2,.3],metrics:{finite:true},provenance:{seed:42,parent:'parent-one'}});
const options=()=>({seed:42,parents:[{id:'parent-one',config:config()}],archive:{records:[],cacheTrusted:false},rounds:3,population:12,symmetryMode:'prefer',evaluation:{depth:2,samples:24,maxCurves:2400,maxPoints:80000}});
const result=(count=2)=>({discoveries:Array.from({length:count},(_,i)=>candidate(`child-${i}`)),candidates:[candidate('child-0')],archiveRecords:[candidate('child-0')],metadata:{seed:42,evaluation:options().evaluation,descriptorVersion:'example-evaluator-v1',lineage:[{id:'child-0',parent:'parent-one'}]},receipt:{schema:'test-receipt',boundedParents:[config()]},replayOptions:options()});
class LockManager{
  held=new Set();
  async request(name,options,callback){if(this.held.has(name))return callback(null);this.held.add(name);try{return await callback({name});}finally{this.held.delete(name);}}
  async query(){return {held:[...this.held].map(name=>({name})),pending:[]};}
}
async function fixture(t,overrides={}){
  const indexedDB=overrides.indexedDB??new IDBFactory(),locks=overrides.locks===undefined?new LockManager():overrides.locks;
  const store=await openSessionStore({indexedDB,locks,...overrides});t.after(()=>store.close());return {store,indexedDB,locks};
}
async function completed(store,{name='A mining session',count=2}={}){const session=await store.create({name,settings:{seed:42,origin:'crowns'}}),start=await store.beginRun(session.id,{replayOptions:options()},{expectedRevision:session.revision}),done=await store.completeRun(session.id,start.run.id,result(count),{expectedRevision:start.session.revision,settings:{seed:43,origin:'crowns'}});return {session:done.session,run:done.run};}

test('run inputs commit before launch and survive reopening without caller mutation',async t=>{
  const {store,indexedDB,locks}=await fixture(t),session=await store.create({name:'Study · 巻き 🌀',settings:{seed:42}}),input=options();
  const begin=await store.beginRun(session.id,{replayOptions:input},{expectedRevision:0});input.parents[0].config.rules[0].translation[0]=99;
  const saved=await store.get(session.id);assert.equal(saved.state,'running');assert.equal(saved.runs[0].result,null);assert.equal(saved.runs[0].replayOptions.parents[0].config.rules[0].translation[0],.6);assert.equal(saved.activeRunId,begin.run.id);assert.ok(Object.isFrozen(saved.runs[0].replayOptions));
  const second=await fixture(t,{indexedDB,locks});assert.deepEqual((await second.store.get(session.id)).runs[0].replayOptions,options());
});

test('completion commits every discovery, raw evidence and archive together with next settings',async t=>{
  const {store}=await fixture(t),{session,run}=await completed(store,{count:181}),saved=await store.get(session.id);
  assert.equal(saved.runs[0].result.discoveries.length,181,'no 120-result UI cap in persistence');assert.deepEqual(saved.runs[0].result,result(181));assert.equal(saved.settings.seed,43);assert.equal(saved.completedRunCount,1);assert.equal(saved.discoveryCount,181);assert.equal(saved.activeRunId,null);assert.equal(saved.checkpointRunId,run.id);assert.equal(saved.archiveCheckpoint.cacheTrusted,false);assert.deepEqual(saved.archiveCheckpoint.records,result().archiveRecords);
  const list=await store.list();assert.equal(list.length,1);assert.equal(list[0].runs,undefined);assert.equal(list[0].archiveCheckpoint,undefined,'listing does not load result bodies');
});

test('stopped and failed attempts retain inputs while leaving the previous checkpoint untouched',async t=>{
  const {store}=await fixture(t),first=await completed(store);let header=first.session;
  for(const state of ['stopped','failed']){const start=await store.beginRun(header.id,{replayOptions:{...options(),seed:header.revision}},{expectedRevision:header.revision});header=(await store.endRun(header.id,start.run.id,{state,error:{message:'reason'}},{expectedRevision:start.session.revision})).session;}
  const saved=await store.get(header.id);assert.deepEqual(saved.runs.map(r=>r.state),['completed','stopped','failed']);assert.equal(saved.checkpointRunId,first.run.id);assert.equal(saved.completedRunCount,1);assert.ok(saved.runs.slice(1).every(r=>r.result===null&&r.replayOptions));
});

test('two database connections cannot begin from the same revision or overwrite a newer checkpoint',async t=>{
  const {store,indexedDB,locks}=await fixture(t),other=(await fixture(t,{indexedDB,locks})).store,session=await store.create({name:'Concurrent'});
  const attempts=await Promise.allSettled([store.beginRun(session.id,{replayOptions:options()},{expectedRevision:0}),other.beginRun(session.id,{replayOptions:options()},{expectedRevision:0})]);
  assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);assert.equal(attempts.filter(r=>r.status==='rejected').length,1);
  const won=attempts.find(r=>r.status==='fulfilled').value,stopped=await store.endRun(session.id,won.run.id,{state:'stopped'},{expectedRevision:won.session.revision});
  const next=await other.beginRun(session.id,{replayOptions:{...options(),seed:44}},{expectedRevision:stopped.session.revision}),done=await other.completeRun(session.id,next.run.id,result(),{expectedRevision:next.session.revision});
  await assert.rejects(store.completeRun(session.id,won.run.id,result(3),{expectedRevision:won.session.revision}),code('revision-conflict'));
  const saved=await store.get(session.id);assert.equal(saved.checkpointRunId,done.run.id);assert.deepEqual(saved.runs.map(r=>r.state),['stopped','completed']);
});

test('owner locks protect a genuinely running other tab and recover a closed owner after reload',async t=>{
  const {store,indexedDB,locks}=await fixture(t),session=await store.create({name:'Reload test'}),start=await store.beginRun(session.id,{replayOptions:options()},{expectedRevision:0}),other=(await fixture(t,{indexedDB,locks})).store;
  assert.equal((await other.recoverInterrupted()).recovered.length,0);assert.equal((await other.get(session.id)).state,'running');
  store.close();await Promise.resolve();const recovered=await other.recoverInterrupted();assert.deepEqual(recovered.recovered,[{sessionId:session.id,runId:start.run.id}]);
  const saved=await other.get(session.id);assert.equal(saved.state,'interrupted');assert.equal(saved.runs[0].result,null);assert.deepEqual(saved.runs[0].replayOptions,options());assert.equal(saved.activeRunId,null);
});

test('without Web Locks only expired heartbeat leases are recovered',async t=>{
  let clock=Date.parse('2026-12-07T00:00:00Z');const overrides={locks:null,now:()=>clock,leaseMs:1000,heartbeatMs:100};
  const {store,indexedDB}=await fixture(t,overrides),other=(await fixture(t,{indexedDB,...overrides})).store,session=await store.create({name:'Lease'});await store.beginRun(session.id,{replayOptions:options()},{expectedRevision:0});
  clock+=900;await store.heartbeat();clock+=200;assert.equal((await other.recoverInterrupted()).recovered.length,0);
  store.close();clock+=1001;assert.equal((await other.recoverInterrupted()).recovered.length,1);assert.equal((await other.get(session.id)).state,'interrupted');
});

test('a quota failure after queuing a result rolls back both result and checkpoint',async t=>{
  const {store}=await fixture(t),first=await completed(store),start=await store.beginRun(first.session.id,{replayOptions:options()},{expectedRevision:first.session.revision});
  const original=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(value,...rest){if(this.name==='sessions')throw new DOMException('Test storage quota','QuotaExceededError');return original.call(this,value,...rest);};
  try{await assert.rejects(store.completeRun(first.session.id,start.run.id,result(9),{expectedRevision:start.session.revision}),code('storage-quota'));}finally{IDBObjectStore.prototype.put=original;}
  const saved=await store.get(first.session.id);assert.equal(saved.checkpointRunId,first.run.id);assert.equal(saved.runs[1].state,'running');assert.equal(saved.runs[1].result,null);assert.equal(saved.completedRunCount,1);assert.equal(saved.revision,start.session.revision);
});

test('portable export preserves all runs, evidence and extras, with no collision overwrite',async t=>{
  const {store}=await fixture(t),first=await completed(store),favourite=await createRecord({config:config(),name:'Favourite'}),extras={favourites:[favourite],flags:{[favourite.id]:true}};
  const encoded=await store.export(first.session.id,{extras}),bundle=JSON.parse(encoded);assert.equal(bundle.schema,SESSION_BUNDLE_SCHEMA);assert.match(bundle.checksum,/^[a-f0-9]{64}$/);
  const imported=await store.import(encoded);assert.notEqual(imported.id,first.session.id);assert.equal((await store.list()).length,2);assert.equal(imported.archiveCheckpoint.cacheTrusted,false);assert.deepEqual(imported.runs[0].result,first.run.result);assert.deepEqual(imported.runs[0].replayOptions,first.run.replayOptions);assert.deepEqual(imported.extras,json(extras));assert.equal(imported.importedFrom.sessionId,first.session.id);
});

test('tamper detection and malformed bulk imports leave existing sessions unchanged',async t=>{
  const {store}=await fixture(t),first=await completed(store),exported=await readSessionBundle(await store.export(first.session.id)),good={schema:LEGACY_SESSION_BUNDLE_SCHEMA,algorithm:'SHA-256',checksum:exported.bundle.checksum,payload:exported.payload},bad=structuredClone(good);bad.payload.runs[0].replayOptions.seed++;
  await assert.rejects(store.import(bad),code('integrity-mismatch'));assert.equal((await store.list()).length,1);
  bad.checksum=await checksum(bad.payload);await assert.rejects(store.import(bad),code('integrity-mismatch'),'nested input checksum also guards mismatched run history');
  await assert.rejects(store.importMany([good,bad]),code('integrity-mismatch'));assert.equal((await store.list()).length,1);
});

test('compressed native history and v2 backup preserve twenty batches and more than a thousand discoveries',async t=>{
  const {store}=await fixture(t);let session=await store.create({name:'Long study'});const batch=result(72);
  // Representative repeated full recipes/metrics, including an archive receipt.
  batch.archiveRecords=Array.from({length:160},(_,i)=>candidate(`archive-${i}`));batch.receipt={reference:batch.archiveRecords,parents:options().parents};batch.replayOptions={replayInput:batch.receipt,seed:42};
  for(let i=0;i<20;i++){const start=await store.beginRun(session.id,{replayOptions:options()},{expectedRevision:session.revision});session=(await store.completeRun(session.id,start.run.id,batch,{expectedRevision:start.session.revision})).session;}
  assert.equal(session.discoveryCount,1440);assert.equal(session.runCount,20);assert.ok(session.compressedHistoryBytes<session.historyBytes/4);
  const saved=await store.get(session.id);assert.equal(saved.historyBytes,saved.runs.reduce((sum,r)=>sum+bytes(r),0));assert.deepEqual(saved.runs[19].result,batch);
  const encoded=await store.export(session.id),bundle=JSON.parse(encoded);assert.equal(bundle.encoding,'gzip-base64');assert.ok(bytes(encoded)<bundle.decodedBytes/4);
  const imported=await store.import(encoded);assert.equal(imported.discoveryCount,1440);assert.deepEqual(imported.runs.map(r=>r.result),saved.runs.map(r=>r.result));
});

test('compressed corruption and expansion-limit attacks fail before any session writes',async t=>{
  const {store}=await fixture(t),first=await completed(store),good=JSON.parse(await store.export(first.session.id));
  const corrupted=structuredClone(good),data=fromBase64(corrupted.data,SESSION_LIMITS.bundleBytes);data[data.length-5]^=127;corrupted.data=toBase64(data);
  await assert.rejects(store.import(corrupted),code('integrity-mismatch'));
  await assert.rejects(store.import({...good,decodedBytes:SESSION_LIMITS.bytes+1}),code('data-limit'));
  await assert.rejects(store.import({...good,decodedBytes:12}),code('data-limit'));
  const inflated=await gzipText('x'.repeat(1000000),100000);await assert.rejects(ungzipText(inflated,{expectedBytes:64,maxBytes:64}),code('data-limit'));
  assert.equal((await store.list()).length,1);assert.deepEqual((await store.get(first.session.id)).runs[0].result,first.run.result);
});

test('legacy uncompressed v1 backups and native rows remain readable and can continue',async t=>{
  const {store}=await fixture(t),first=await completed(store),decoded=await readSessionBundle(await store.export(first.session.id));
  const legacy={schema:LEGACY_SESSION_BUNDLE_SCHEMA,algorithm:'SHA-256',checksum:await checksum(decoded.payload),payload:decoded.payload};
  const imported=await store.import(legacy);assert.deepEqual(imported.runs[0].result,first.run.result);
  // Simulate an installed v1 store, which stored full run JSON directly.
  await new Promise((resolve,reject)=>{const tx=store.db.transaction('runs','readwrite');tx.objectStore('runs').put(json(first.run));tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
  assert.deepEqual((await store.get(first.session.id)).runs[0],first.run);
  const next=await store.beginRun(first.session.id,{replayOptions:options()},{expectedRevision:first.session.revision});await store.completeRun(first.session.id,next.run.id,result(),{expectedRevision:next.session.revision});
  assert.equal((await store.get(first.session.id)).completedRunCount,2);
});

test('bulk import rolls back earlier queued sessions when a later add fails',async t=>{
  const {store}=await fixture(t),a=await completed(store,{name:'One'}),b=await completed(store,{name:'Two'}),inputs=[await store.export(a.session.id),await store.export(b.session.id)],original=IDBObjectStore.prototype.add;let additions=0;
  IDBObjectStore.prototype.add=function(value,...rest){if(this.name==='sessions'&&++additions===2)throw new DOMException('Test quota','QuotaExceededError');return original.call(this,value,...rest);};
  try{await assert.rejects(store.importMany(inputs),code('storage-quota'));}finally{IDBObjectStore.prototype.add=original;}
  assert.equal((await store.list()).length,2);assert.equal((await store.get(a.session.id)).name,'One');assert.equal((await store.get(b.session.id)).name,'Two');
});

test('importing an unfinished export records interruption without touching its live source',async t=>{
  const {store}=await fixture(t),session=await store.create({name:'Unfinished'});await store.beginRun(session.id,{replayOptions:options()},{expectedRevision:0});
  const imported=await store.import(await store.export(session.id));assert.equal(imported.state,'interrupted');assert.equal(imported.runs[0].state,'interrupted');assert.equal(imported.runs[0].result,null);assert.equal(imported.activeRunId,null);assert.equal((await store.get(session.id)).state,'running');
});

test('settings and rename revisions are explicit; completed history stays immutable',async t=>{
  const {store}=await fixture(t),first=await completed(store),renamed=await store.rename(first.session.id,'New name',{expectedRevision:first.session.revision}),updated=await store.updateSettings(first.session.id,{seed:101,origin:'current'},{expectedRevision:renamed.revision});
  assert.equal(updated.settings.seed,101);assert.deepEqual((await store.get(first.session.id)).runs[0],first.run);
  await assert.rejects(store.updateSettings(first.session.id,{seed:999},{expectedRevision:renamed.revision}),code('revision-conflict'));
  await assert.rejects(store.beginRun(first.session.id,{replayOptions:options()}),code('revision-required'));
});

test('unsafe JSON and invalid recipes fail before starting a run',async t=>{
  const {store}=await fixture(t),session=await store.create({name:'Input checks'});let called=false;
  const getter={seed:42};Object.defineProperty(getter,'parents',{enumerable:true,get(){called=true;return [];}});
  await assert.rejects(store.beginRun(session.id,{replayOptions:getter},{expectedRevision:0}),code('invalid-data'));assert.equal(called,false);
  const invalid=options();invalid.parents[0].config.rules[0].matrix[0]=NaN;await assert.rejects(store.beginRun(session.id,{replayOptions:invalid},{expectedRevision:0}));
  const executable=options();executable.parents[0].config.components[0].seed={type:'parametric',curve:()=>[0,0,0]};await assert.rejects(store.beginRun(session.id,{replayOptions:executable},{expectedRevision:0}));
  assert.equal((await store.get(session.id)).runCount,0);
});

test('recovery export needs no write and imports atomically, preserving an existing collection',async t=>{
  const {store}=await fixture(t),first=await completed(store),encoded=await store.exportRecovery({name:'Recovered',settings:{seed:42},replayOptions:options(),result:result(4)});
  const recovery=JSON.parse(encoded);assert.equal(recovery.schema,RECOVERY_BUNDLE_SCHEMA);
  const tampered=structuredClone(recovery);tampered.payload.result.metadata.seed=123;await assert.rejects(store.importRecovery(tampered),code('integrity-mismatch'));assert.equal((await store.list()).length,1);
  const original=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(value,...rest){if(this.name==='runs')throw new DOMException('Test quota','QuotaExceededError');return original.call(this,value,...rest);};
  try{await assert.rejects(store.importRecovery(encoded),code('storage-quota'));}finally{IDBObjectStore.prototype.add=original;}
  assert.equal((await store.list()).length,1);
  const imported=await store.import(encoded);assert.equal(imported.state,'completed');assert.equal(imported.runs.length,1);assert.equal(imported.runs[0].result.discoveries.length,4);assert.equal(imported.recoveryProvenance.integrity,'sha256-checked');assert.deepEqual((await store.get(first.session.id)).runs[0],first.run);
});

test('real search receipts replay after reopen/export/import and checkpoints continue identically',async t=>{
  const {store,indexedDB,locks}=await fixture(t),request={parents:[{id:'crown-parent',config:createFamily('crowns')}],archive:[],seed:42,rounds:1,population:4},original=mine(request),session=await store.create({name:'Real seeded search',settings:{seed:42}}),start=await store.beginRun(session.id,{replayOptions:request},{expectedRevision:0});
  await store.completeRun(session.id,start.run.id,original,{expectedRevision:start.session.revision});const before=await store.get(session.id),encoded=await store.export(session.id);store.close();
  const reopened=(await fixture(t,{indexedDB,locks})).store,imported=await reopened.import(encoded);assert.deepEqual(imported.runs[0].result,json(original));assert.deepEqual(json(mine(imported.runs[0].result.replayOptions)),json(original));
  const next={parents:original.candidates,seed:43,rounds:1,population:4};assert.deepEqual(json(mine({...next,archive:before.archiveCheckpoint})),json(mine({...next,archive:imported.archiveCheckpoint})));
});
