import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionFinds,bootstrapArchive,nextBatchSettings} from '../src/mine/session-results.js';

test('session browsing retains over 120 finds, puts picks first, and isolates a batch without mutating history',()=>{
  const records=Array.from({length:180},(_,i)=>({id:'find-'+i,name:'Find '+i,config:{},preview:'old.svg'}));
  const session={runs:[{id:'one',state:'completed',result:{discoveries:records.slice(0,90),candidates:[records[89]]}},{id:'stopped',state:'stopped',result:null},{id:'two',state:'completed',result:{discoveries:records.slice(89),candidates:[records[179]]}}]};
  const before=JSON.stringify(session),finds=sessionFinds(session);
  assert.equal(finds.length,180);assert.equal(finds[0].id,'find-179');assert.equal(finds[0].miningRecommended,true);
  assert.equal(finds.filter(record=>record.id==='find-89').length,1);
  assert.equal(sessionFinds(session,'one').length,90);assert.equal(sessionFinds(session,'stopped').length,0);
  assert.equal(JSON.stringify(session),before);assert.equal(finds[0].preview,null);
});

test('bootstrap is a bounded deterministic spread with saved definitions and no legacy descriptor reuse',()=>{
  const candidates=Array.from({length:631},(_,i)=>({id:String(i),config:{id:String(i)},descriptor:[99]}));
  const saved=Array.from({length:30},(_,i)=>({id:'saved-'+i,config:{id:'saved-'+i}}));
  const result=bootstrapArchive({candidates,metadata:{evaluation:{depth:2}}},saved);
  assert.equal(result.records.length,48);assert.equal(result.records[0].id,'saved-6');assert.equal(result.cacheTrusted,false);
  assert.ok(result.records.slice(24).every(record=>!('descriptor' in record)));
  assert.deepEqual(result,bootstrapArchive({candidates,metadata:{evaluation:{depth:2}}},saved));
});

test('next batch increments the recorded unsigned seed and preserves search settings',()=>{
  const settings={seed:4294967295,origin:'current',symmetryMode:'prefer',rounds:6};
  assert.deepEqual(nextBatchSettings(settings),{...settings,seed:0});assert.equal(settings.seed,4294967295);
});
