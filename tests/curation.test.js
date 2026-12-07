import test from 'node:test';
import assert from 'node:assert/strict';
import {CurationStore,CURATION_KEY,CURATION_SCHEMA,CURATION_LIMITS} from '../src/mine/curation.js';
import {COLLECTION_KEY,LEGACY_KEYS} from '../src/mine/records.js';

const hash=n=>n.toString(16).padStart(64,'0');
const errorCode=expected=>error=>error.code===expected;
class MemoryStorage{
  data=new Map();writes=[];failRead=false;failWrite=false;beforeWrite=null;
  getItem(key){if(this.failRead)throw new Error('read denied');return this.data.get(key)??null;}
  setItem(key,value){this.beforeWrite?.(key,value);if(this.failWrite)throw Object.assign(new Error('quota'),{name:'QuotaExceededError'});this.writes.push(key);this.data.set(key,String(value));}
}
const payload=(favourites=[],dismissed=[])=>JSON.stringify({schema:CURATION_SCHEMA,favourites,dismissed});

test('favourite and dismissal preferences survive a fresh instance and expose immutable snapshots',()=>{
  const storage=new MemoryStorage(),store=new CurationStore({storage});
  assert.deepEqual(store.load(),{schema:CURATION_SCHEMA,favourites:[],dismissed:[]});
  assert.equal(storage.writes.length,0,'Loading missing preferences must not write');
  store.setFavourite(hash(2),true);store.setFavourite(hash(1),true);store.setDismissed(hash(3),true);
  const expected={schema:CURATION_SCHEMA,favourites:[hash(1),hash(2)],dismissed:[hash(3)]};
  assert.deepEqual(store.snapshot(),expected);
  const reloaded=new CurationStore({storage});assert.deepEqual(reloaded.load(),expected);
  assert.equal(reloaded.isFavourite(hash(1)),true);assert.equal(reloaded.isFavourite(hash(3)),false);assert.equal(reloaded.isDismissed(hash(3)),true);
  const snapshot=reloaded.snapshot();assert.ok(Object.isFrozen(snapshot)&&Object.isFrozen(snapshot.favourites)&&Object.isFrozen(snapshot.dismissed));
  assert.throws(()=>snapshot.favourites.push(hash(8)),TypeError);
  assert.throws(()=>{snapshot.dismissed=[];},TypeError);
});

test('undo dismissal and restore all retain favourites; unheart never touches saved or legacy recipe stores',()=>{
  const storage=new MemoryStorage(),savedKeys=[COLLECTION_KEY,...LEGACY_KEYS];
  for(const key of savedKeys)storage.data.set(key,`original saved data for ${key}`);
  const before=new Map(storage.data),store=new CurationStore({storage});store.load();
  store.setFavourite(hash(1),true);store.setDismissed(hash(1),true);store.setDismissed(hash(2),true);
  store.setDismissed(hash(1),false);assert.equal(store.isDismissed(hash(1)),false);assert.equal(store.isFavourite(hash(1)),true);
  store.setDismissed(hash(1),true);const restored=store.restoreAllDismissed();assert.deepEqual(restored.dismissed,[]);assert.deepEqual(restored.favourites,[hash(1)]);
  store.setFavourite(hash(1),false);assert.equal(store.isFavourite(hash(1)),false);
  assert.deepEqual(new CurationStore({storage}).load().dismissed,[]);
  for(const key of savedKeys)assert.equal(storage.data.get(key),before.get(key));
  assert.ok(storage.writes.every(key=>key===CURATION_KEY));
});

test('failed writes preserve both persisted and in-memory state; commit follows a successful storage write',()=>{
  const storage=new MemoryStorage(),store=new CurationStore({storage});store.load();store.setFavourite(hash(1),true);store.setDismissed(hash(2),true);
  const before=store.snapshot(),raw=storage.getItem(CURATION_KEY);storage.failWrite=true;
  for(const change of [()=>store.setFavourite(hash(1),false),()=>store.setFavourite(hash(3),true),()=>store.setDismissed(hash(2),false),()=>store.restoreAllDismissed()]){
    assert.throws(change,errorCode('storage-write'));assert.equal(store.snapshot(),before);assert.equal(storage.getItem(CURATION_KEY),raw);
  }
  storage.failWrite=false;storage.beforeWrite=()=>assert.equal(store.snapshot(),before,'Memory must still show the old state inside setItem');
  store.setFavourite(hash(3),true);assert.equal(store.isFavourite(hash(3)),true);
});

test('corrupt persisted preferences block writes and preserve the last good in-memory snapshot',()=>{
  const storage=new MemoryStorage(),store=new CurationStore({storage});store.setFavourite(hash(1),true);
  const before=store.snapshot();
  const corrupt=['{bad json','null','[]',JSON.stringify({schema:'future-version',favourites:[],dismissed:[]}),payload(['not-a-hash']),payload([hash(1),hash(1)]),JSON.stringify({schema:CURATION_SCHEMA,favourites:[],dismissed:[],extra:true}),JSON.stringify({schema:CURATION_SCHEMA,favourites:{},dismissed:[]})];
  for(const raw of corrupt){
    storage.data.set(CURATION_KEY,raw);const writes=storage.writes.length;
    for(const action of [()=>store.load(),()=>store.setDismissed(hash(2),true),()=>store.restoreAllDismissed()])assert.throws(action,errorCode('invalid-state'));
    assert.equal(storage.data.get(CURATION_KEY),raw);assert.equal(storage.writes.length,writes);assert.equal(store.snapshot(),before);
  }
});

test('keys and boolean values are validated before storage is touched',()=>{
  const storage=new MemoryStorage(),store=new CurationStore({storage});
  for(const key of [undefined,null,42,'',hash(1).slice(1),'A'.repeat(64),'g'.repeat(64),'discovery-'+hash(1),hash(1)+'\n']){
    for(const action of [()=>store.isFavourite(key),()=>store.isDismissed(key),()=>store.setFavourite(key,true),()=>store.setDismissed(key,true)])assert.throws(action,errorCode('invalid-key'));
  }
  for(const value of [0,1,'true',null,undefined]){
    assert.throws(()=>store.setFavourite(hash(1),value),errorCode('invalid-value'));
    assert.throws(()=>store.setDismissed(hash(1),value),errorCode('invalid-value'));
  }
  assert.equal(storage.writes.length,0);assert.equal(storage.data.size,0);
});

test('entry and byte limits reject oversized preferences without evicting entries',()=>{
  const storage=new MemoryStorage(),store=new CurationStore({storage});
  const hashes=Array.from({length:CURATION_LIMITS.entries},(_,i)=>hash(i));storage.data.set(CURATION_KEY,payload([],hashes));
  store.load();const before=store.snapshot(),raw=storage.getItem(CURATION_KEY);
  assert.throws(()=>store.setFavourite(hash(10001),true),errorCode('preferences-limit'));
  assert.equal(store.snapshot(),before);assert.equal(storage.getItem(CURATION_KEY),raw);
  store.setDismissed(hash(0),false);store.setFavourite(hash(10001),true);assert.equal(store.snapshot().favourites.length+store.snapshot().dismissed.length,CURATION_LIMITS.entries);
  storage.data.set(CURATION_KEY,' '.repeat(CURATION_LIMITS.bytes+1));const lastGood=store.snapshot();
  assert.throws(()=>store.load(),errorCode('preferences-limit'));assert.equal(store.snapshot(),lastGood);
  assert.equal(storage.data.get(CURATION_KEY).length,CURATION_LIMITS.bytes+1);
});

test('intervening edits from another instance are merged on mutation; blocked reads never overwrite data',()=>{
  const storage=new MemoryStorage(),a=new CurationStore({storage}),b=new CurationStore({storage});a.load();b.load();
  a.setFavourite(hash(1),true);b.setDismissed(hash(2),true);a.setFavourite(hash(3),true);
  assert.deepEqual(a.snapshot(),{schema:CURATION_SCHEMA,favourites:[hash(1),hash(3)],dismissed:[hash(2)]});
  const before=a.snapshot(),raw=storage.getItem(CURATION_KEY),writes=storage.writes.length;storage.failRead=true;
  assert.throws(()=>a.load(),errorCode('storage-unavailable'));assert.throws(()=>a.setFavourite(hash(1),false),errorCode('storage-unavailable'));
  assert.equal(a.snapshot(),before);assert.equal(storage.data.get(CURATION_KEY),raw);assert.equal(storage.writes.length,writes);
  assert.throws(()=>new CurationStore({storage:{}}).load(),errorCode('storage-unavailable'));
});
