import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {makeExperiment} from '../src/discovery/experiments.js';
import {scaffoldSurvey} from '../src/engine/scaffold.js';
import {RECORD_SCHEMA,COLLECTION_SCHEMA,COLLECTION_KEY,LEGACY_KEYS,LIMITS,createRecord,importRecord,updateMetadata,fingerprintConfig,canonicalStringify,sanitizeConfig,saveRecord,saveRecordIfAbsent,loadCollection,removeRecord,migrateLegacy,encodeShare,decodeShare,buildShareHash,buildShareURL,exportRecord} from '../src/mine/records.js';

const date='2026-12-07T00:00:00.000Z';
const config=()=>makeExperiment('mutual-pair',{scale:.3712345678901234,twist:.92718273645});
const record=(extra={})=>createRecord({config:config(),name:'鎖の庭 · Brûlée 🌀',tags:['loops','空間'],notes:'First line\nSecond line',createdAt:date,journeySettings:{cycle:{type:'A',ruleIndices:[0,2]},maxDepth:3.25,speed:.02,camera:{position:[1.23,-2.34,5.67],target:[0,0,0],up:[0,1,0]}},...extra});
class MemoryStorage{
  constructor(){this.data=new Map();this.failWrites=false;}
  getItem(key){return this.data.has(key)?this.data.get(key):null;}
  setItem(key,value){if(this.failWrites)throw Object.assign(new Error('quota'),{name:'QuotaExceededError'});this.data.set(key,String(value));}
}
const code=expected=>error=>error?.code===expected;

test('records are deeply immutable, versioned, Unicode-safe, and fingerprint exact matrices',async()=>{
  const original=config(),r=await record({config:original});
  assert.equal(r.schema,RECORD_SCHEMA);assert.equal(r.engine,'spatial-affine-v1');assert.equal(r.id,`discovery-${r.contentHash}`);assert.match(r.contentHash,/^[a-f0-9]{64}$/);
  assert.equal(r.name,'鎖の庭 · Brûlée 🌀');assert.deepEqual(r.config.rules.map(r=>r.matrix),original.rules.map(r=>r.matrix));
  assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.config.rules[0].matrix)&&Object.isFrozen(r.journeySettings.camera.position));
  original.rules[0].matrix[0]=999;assert.notEqual(r.config.rules[0].matrix[0],999);
  assert.throws(()=>{r.config.rules[0].matrix[0]=9;},TypeError);
  assert.deepEqual(await importRecord(await exportRecord(r)),r);
});

test('canonical fingerprints ignore object-key order and change for a matrix variation',async()=>{
  const a=config(),b=Object.fromEntries(Object.entries(a).reverse());
  assert.equal(await fingerprintConfig(a),await fingerprintConfig(b));
  b.rules=structuredClone(a.rules);b.rules[0].matrix[0]+=1e-14;
  assert.notEqual(await fingerprintConfig(a),await fingerprintConfig(b));
  assert.equal(canonicalStringify({b:2,a:[3,1]}),'{"a":[3,1],"b":2}');
});

test('renaming metadata preserves configuration identity and creation provenance',async()=>{
  const a=await record(),b=await updateMetadata(a,{name:'A new name',tags:['saved','saved'],notes:'A note',journeySettings:{speed:.1}});
  assert.equal(a.id,b.id);assert.equal(a.createdAt,b.createdAt);assert.deepEqual(a.config,b.config);assert.deepEqual(b.tags,['saved']);assert.equal(a.name,'鎖の庭 · Brûlée 🌀');
  await assert.rejects(updateMetadata(a,{config:config()}),code('invalid-metadata'));
});

test('imports reject unknown schemas, engines, tampering, callbacks, and invalid seed data',async()=>{
  const valid=await record();
  await assert.rejects(importRecord({...valid,schema:'loop-lab-discovery-v99'}),code('invalid-schema'));
  await assert.rejects(importRecord({...valid,engine:'unsafe-eval'}),code('invalid-engine'));
  const tampered=structuredClone(valid);tampered.config.rules[0].matrix[0]+=.01;await assert.rejects(importRecord(tampered),code('fingerprint-mismatch'));
  const executable=config();executable.components[0].seed={type:'parametric',curve:()=>[0,0,0]};await assert.rejects(createRecord({config:executable}),code('invalid-data'));
  const invalid=config();invalid.components[0].seed={type:'graph',vertices:[[0,0,0],[1,0,0]],edges:[[0,999]]};await assert.rejects(createRecord({config:invalid}),code('invalid-seed'));
  await assert.rejects(importRecord('{"__proto__":{"polluted":true}}'),code('invalid-data'));assert.equal({}.polluted,undefined);
});

test('imports strip trusted reference claims and recheck scaffold metadata',async()=>{
  const claimed=config();claimed.reference=true;claimed.verifiedReference=true;claimed.provenProperties={dimension:42};claimed.exactScaffold=true;claimed.analysis={proof:true};
  const safe=await createRecord({config:claimed});assert.equal(safe.config.reference,false);assert.equal(safe.config.verifiedReference,false);assert.equal(safe.config.provenProperties,undefined);assert.equal(safe.config.exactScaffold,undefined);assert.equal(safe.config.analysis,undefined);
  const scaffold=scaffoldSurvey()[0],s=await createRecord({config:scaffold});assert.equal(s.config.exactScaffold,true);assert.ok(s.config.scaffold.proofScope.startsWith('Imported'));
  const broken=structuredClone(scaffold);broken.rules[0].translation[0]+=.1;const b=await createRecord({config:broken});assert.equal(b.config.exactScaffold,false);assert.equal(b.config.scaffoldConstraintsBroken,true);
  assert.deepEqual(await importRecord(s),s);
});

test('configuration and metadata limits reject oversized structures before sampling',async()=>{
  const many=config();many.components=Array.from({length:33},(_,i)=>({id:`t${i}`,seed:{type:'circle'}}));await assert.rejects(createRecord({config:many}),code('data-limit'));
  const points=config();points.components[0].seed={type:'sampled',points:Array.from({length:LIMITS.seedPoints+1},()=>[0,0,0])};await assert.rejects(createRecord({config:points}),code('data-limit'));
  const extreme=config();extreme.rules[0].translation=[1e12,0,0];await assert.rejects(createRecord({config:extreme}),code('invalid-config'));
  const bad=config();bad.rules[0].matrix[0]=NaN;await assert.rejects(createRecord({config:bad}),code('invalid-number'));
  const sparse=config();sparse.rules[0].matrix=new Array(9);await assert.rejects(createRecord({config:sparse}),code('data-limit'));
  await assert.rejects(record({name:'x'.repeat(161)}),code('invalid-metadata'));
});

test('JSON and gzip share links roundtrip typed rules, exact numbers, Unicode and journeys',async()=>{
  const r=await record();
  for(const compression of ['none','gzip','auto']){
    const encoded=await encodeShare(r,{compression});assert.match(encoded,/^ll1[gj]\.[A-Za-z0-9_-]+$/);assert.deepEqual(await decodeShare(encoded),r);assert.deepEqual(await decodeShare('#share='+encoded),r);
  }
  assert.ok((await buildShareHash(r)).startsWith('#share=ll1'));
  const url=await buildShareURL(r,'https://example.test/projects/fractals/mine.html?mode=lab#old');
  assert.ok(url.startsWith('https://example.test/projects/fractals/mine.html?mode=lab#share='));assert.deepEqual(await decodeShare(url),r);
});

test('share decoder rejects unsupported versions, bad encoding, corrupt gzip and zip bombs',async()=>{
  await assert.rejects(decodeShare('ll2j.e30'),code('invalid-share'));
  await assert.rejects(decodeShare('ll1j.a'),code('invalid-share'));
  await assert.rejects(decodeShare('ll1g.e30'),code('invalid-share'));
  const bomb=gzipSync(Buffer.from('x'.repeat(LIMITS.recordBytes+100000))).toString('base64url');assert.ok(bomb.length<24000);
  await assert.rejects(decodeShare(`ll1g.${bomb}`),code('share-too-large'));
  const r=await record();await assert.rejects(encodeShare(r,{compression:'none',maxUrlChars:100}),code('share-too-large'));
  await assert.rejects(decodeShare('x'.repeat(24001)),code('share-too-large'));
  await assert.rejects(encodeShare(r,{maxUrlChars:NaN}),code('invalid-share'));
  await assert.rejects(buildShareURL(r,'javascript:alert(1)'),code('invalid-share'));
});

test('automatic sharing falls back to uncompressed JSON when compression is unavailable',async()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'CompressionStream'),r=await record();
  try{Object.defineProperty(globalThis,'CompressionStream',{value:undefined,configurable:true,writable:true});const token=await encodeShare(r);assert.ok(token.startsWith('ll1j.'));assert.deepEqual(await decodeShare(token),r);await assert.rejects(encodeShare(r,{compression:'gzip'}),code('compression-unavailable'));}
  finally{Object.defineProperty(globalThis,'CompressionStream',descriptor);}
});

test('collection persistence preserves old keys and supports rename and removal',async()=>{
  const storage=new MemoryStorage();storage.setItem(LEGACY_KEYS[0],'old saved sentinel');storage.setItem(LEGACY_KEYS[1],'old archive sentinel');
  const r=await record();assert.deepEqual(await loadCollection(storage),[]);const list=await saveRecord(r,{storage});assert.equal(list.length,1);assert.deepEqual(await loadCollection(storage),list);
  const renamed=await updateMetadata(r,{name:'Renamed'});await saveRecord(renamed,{storage});assert.equal((await loadCollection(storage))[0].name,'Renamed');assert.equal((await loadCollection(storage)).length,1);
  assert.equal(storage.getItem(LEGACY_KEYS[0]),'old saved sentinel');assert.equal(storage.getItem(LEGACY_KEYS[1]),'old archive sentinel');
  await removeRecord(r.id,{storage});assert.deepEqual(await loadCollection(storage),[]);assert.equal(JSON.parse(storage.getItem(COLLECTION_KEY)).schema,COLLECTION_SCHEMA);
});

test('failed writes and corrupt collections never erase the previous stored value',async()=>{
  const storage=new MemoryStorage(),r=await record();await saveRecord(r,{storage});const before=storage.getItem(COLLECTION_KEY);storage.failWrites=true;
  await assert.rejects(saveRecord(await record({config:makeExperiment('screw')}),{storage}),code('storage-quota'));assert.equal(storage.getItem(COLLECTION_KEY),before);
  await assert.rejects(removeRecord(r.id,{storage}),code('storage-quota'));assert.equal(storage.getItem(COLLECTION_KEY),before);
  storage.failWrites=false;storage.setItem(COLLECTION_KEY,'damaged old collection');await assert.rejects(saveRecord(r,{storage}),code('invalid-json'));assert.equal(storage.getItem(COLLECTION_KEY),'damaged old collection');
});

test('concurrent writes in one app serialize instead of dropping discoveries',async()=>{
  const storage=new MemoryStorage(),a=await record(),b=await record({config:makeExperiment('screw')});await Promise.all([saveRecord(a,{storage}),saveRecord(b,{storage})]);
  assert.equal((await loadCollection(storage)).length,2);
});

test('quick-save rereads storage and preserves an existing record even when the caller cached an empty collection',async()=>{
  const storage=new MemoryStorage(),cached=await loadCollection(storage);
  const existing=await record({name:'Personal title',notes:'Preserve these field notes',parentId:'original-parent',journeySettings:{cycles:5,view:'side',seconds:36}});
  await saveRecord(existing,{storage});assert.equal(cached.length,0,'The caller still has its stale empty list');
  const quick=await record({name:'Default card title',notes:'',tags:[],parentId:'card-parent',createdAt:'2026-12-08T00:00:00.000Z',journeySettings:{}});
  const before=storage.getItem(COLLECTION_KEY);storage.failWrites=true;
  const result=await saveRecordIfAbsent(quick,{storage});
  assert.deepEqual(result,[existing]);assert.equal(storage.getItem(COLLECTION_KEY),before,'Existing entry must cause no storage write');
  assert.ok(Object.isFrozen(result)&&Object.isFrozen(result[0].journeySettings));
});

test('quick-save inserts an absent recipe once and retains unrelated saved metadata',async()=>{
  const storage=new MemoryStorage(),existing=await record(),fresh=await record({config:makeExperiment('screw'),name:'New favourite',notes:'A useful seed',journeySettings:{cycles:2}});
  await saveRecord(existing,{storage});const first=await saveRecordIfAbsent(fresh,{storage});
  assert.deepEqual(first,[fresh,existing]);assert.deepEqual(await loadCollection(storage),first);
  const before=storage.getItem(COLLECTION_KEY);assert.deepEqual(await saveRecordIfAbsent(await updateMetadata(fresh,{notes:'Should not replace the original'}),{storage}),first);
  assert.equal(storage.getItem(COLLECTION_KEY),before);
});

test('quick-save shares the write queue with ordinary saves and never replaces an explicit metadata save',async()=>{
  const storage=new MemoryStorage(),quick=await record({name:'Quick default',notes:'',journeySettings:{}}),explicit=await updateMetadata(quick,{name:'Edited name',notes:'Edited field notes',journeySettings:{cycles:4,view:'front'}}),other=await record({config:makeExperiment('screw')});
  await Promise.all([saveRecord(explicit,{storage}),saveRecordIfAbsent(quick,{storage}),saveRecordIfAbsent(other,{storage})]);
  const final=await loadCollection(storage);assert.equal(final.length,2);assert.deepEqual(final.find(r=>r.id===explicit.id),explicit);assert.deepEqual(final.find(r=>r.id===other.id),other);
});

test('failed or invalid quick-saves preserve the existing collection and release the write queue',async()=>{
  const storage=new MemoryStorage(),existing=await record(),fresh=await record({config:makeExperiment('screw')});await saveRecord(existing,{storage});
  const before=storage.getItem(COLLECTION_KEY);storage.failWrites=true;
  await assert.rejects(saveRecordIfAbsent(fresh,{storage}),code('storage-quota'));assert.equal(storage.getItem(COLLECTION_KEY),before);
  storage.failWrites=false;assert.equal((await saveRecordIfAbsent(fresh,{storage})).length,2);
  storage.setItem(COLLECTION_KEY,'damaged collection');await assert.rejects(saveRecordIfAbsent(existing,{storage}),code('invalid-json'));assert.equal(storage.getItem(COLLECTION_KEY),'damaged collection');
});

test('legacy migration is additive, idempotent, and leaves original archives byte-for-byte intact',async()=>{
  const storage=new MemoryStorage(),oldSaved=JSON.stringify([{id:'saved-1',name:'Old saved',config:config(),savedAt:date}]),oldArchive=JSON.stringify([{id:'candidate-2',name:'Old search',config:makeExperiment('screw')},{id:'broken',config:{}}]);
  storage.setItem(LEGACY_KEYS[0],oldSaved);storage.setItem(LEGACY_KEYS[1],oldArchive);
  const first=await migrateLegacy({storage});assert.equal(first.migrated,2);assert.equal(first.skipped.length,1);assert.equal(first.records.length,2);
  const second=await migrateLegacy({storage});assert.equal(second.migrated,0);assert.equal(second.records.length,2);
  assert.equal(storage.getItem(LEGACY_KEYS[0]),oldSaved);assert.equal(storage.getItem(LEGACY_KEYS[1]),oldArchive);
});

test('raw imported Fourier curves remain inert data and are bounded before sampling',async()=>{
  const cfg=config();cfg.components[0].seed={type:'parametric',x:[{cos:1,frequency:1}],y:[{sin:1,frequency:1}],z:[{sin:.2,frequency:3}],closed:true};
  const imported=await importRecord(JSON.stringify(cfg));assert.equal(imported.config.components[0].seed.type,'parametric');
  const invalid=structuredClone(cfg);invalid.components[0].seed.curve='fetch("https://invalid.test")';assert.throws(()=>sanitizeConfig(invalid),code('invalid-seed'));
});
