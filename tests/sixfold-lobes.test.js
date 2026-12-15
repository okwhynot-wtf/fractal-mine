import test from 'node:test';
import assert from 'node:assert/strict';
import {recipe,studyHash,parseStudy,startingPoints} from '../src/mine/studies/catalogue.js';
import {lobeModel,lobePresets,changeLobes,tiltLimit,presetIndex} from '../src/mine/studies/lobes.js';
import {lobeCloud} from '../src/mine/studies/lobe-cloud.js';
import {apply} from '../src/mine/studies/similarities.js';
import {determinant} from '../src/engine/math.js';

const params=options=>recipe('lobes',options).params;
const near=(x,y)=>assert.ok(Math.abs(x-y)<2e-12,x+' vs '+y);
const checkContacts=model=>{
  assert.ok(model.r>0&&model.r<1);
  assert.equal(model.contacts.length,model.n);
  for(const [i,{left,right,branches}] of model.contacts.entries()){
    assert.deepEqual(branches,[i,(i+1)%model.n]);
    left.forEach((x,k)=>near(x,right[k]));
    near(left[2],0);
    const a=Math.PI*(2*i+1)/model.n;
    near(left[0]*Math.sin(a),left[1]*Math.cos(a));
    near(determinant(model.maps[i].Q),1);
  }
};

test('Sixfold retains the supplied source values, fixed point, and two-address contact',()=>{
  const model=lobeModel(params());
  near(model.r,.4761783861615476695);
  near(model.h,Math.SQRT1_2);
  near(model.alpha*180/Math.PI,29.96523825784416);
  const {left}=model.contacts[0];
  near(left[0],1.1597667032837395);
  near(left[1],.66959161833803185);
  checkContacts(model);
  const fixed=[1.8811693558,0,.4420482454];
  apply(model.maps[0],fixed).forEach((x,i)=>assert.ok(Math.abs(x-fixed[i])<1e-10));
  for(let i=0;i<3;i++){
    assert.deepEqual(model.maps[i].Q,model.maps[i+3].Q);
    model.maps[i].t.forEach((x,k)=>near(x,-model.maps[i+3].t[k]));
  }
  assert.notEqual(studyHash(recipe('lobes')),studyHash(recipe('sixfold')));
});
test('all 37 numerical continuations agree on their two independently evaluated periodic addresses',()=>{
  for(let rise=480;rise<=1200;rise+=20){
    const m=lobeModel(params({mode:'trace',rise}));
    near(m.h,rise/1000);checkContacts(m);
  }
});
test('every supported joined-tip recipe has a contact for each neighbouring pair',()=>{
  let tested=0;
  for(let n=6;n<=16;n+=2)for(const reach of [2,4]){
    if(2*reach>=n)continue;
    const p=params({mode:'tips',n,reach}),limit=tiltLimit(p);
    for(let angle=-limit;angle<=limit;angle++){
      const model=lobeModel({...p,angle});
      checkContacts(model);
      assert.ok(model.r>=.16&&model.r<.56);
      tested++;
    }
  }
  assert.equal(tested,2194);
  const m=lobeModel(params({mode:'tips',angle:-60}));
  near(m.r,4/9);
  near(m.h,1/(9*Math.sqrt(3)));
});
test('free changes never inherit joins and invalid rule combinations fail closed',()=>{
  const p=params({mode:'free',n:4,angle:-71,scale:429,rise:-900});
  assert.deepEqual(lobeModel(p).contacts,[]);
  for(const options of [{mode:'free',part:'contacts'},{n:7},{depth:13},{mode:'trace',rise:707},{mode:'tips',n:8,reach:4},{mode:'tips',n:6,angle:80},{scale:561}]){
    assert.throws(()=>params(options));
  }
  const q=changeLobes(p,'mode','tips');
  assert.equal(q.n,6);
  checkContacts(lobeModel(q));
});
test('variations round trip, switch regimes, and use their own images',()=>{
  const entries=startingPoints.filter(e=>e.study.kind==='lobes');
  assert.equal(entries.length,lobePresets.length);
  assert.equal(new Set(entries.map(e=>e.preview)).size,lobePresets.length);
  for(const [i,{study}] of entries.entries()){
    assert.equal(presetIndex(study.params),i);
    assert.deepEqual(parseStudy(studyHash(study)),study);
    for(const mode of ['original','trace','tips','free']){
      const changed=changeLobes(study.params,'mode',mode);
      assert.deepEqual(params(changed),changed);
    }
  }
});
test('address samples follow the actual maps, stay bounded, and cap the cost of dense levels',()=>{
  const one=lobeCloud(params({depth:1})),two=lobeCloud(params({depth:2,part:'adjacent'}));
  assert.equal(one.count,6);assert.equal(two.count,12);
  for(let i=0;i<12;i++){
    const expected=apply(one.model.maps[Math.floor(i/6)],one.model.maps[i%6].t);
    assert.deepEqual(two.positions.slice(3*i,3*i+3),Float32Array.from(expected));
  }
  const many=params({mode:'tips',n:16,depth:12}),cloud=lobeCloud(many,16384);
  assert.equal(cloud.total,16**12);assert.equal(cloud.count,16384);
  for(const data of [cloud.positions,cloud.normals,cloud.colors])assert.ok(data.every(Number.isFinite));
  assert.deepEqual(lobeCloud(many,16384).positions,cloud.positions);
});
