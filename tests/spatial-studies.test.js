import test from 'node:test';
import assert from 'node:assert/strict';
import {patterns,recipe,studyHash,parseStudy,StudyCollection,startingPoints,readRecipe} from '../src/mine/studies/catalogue.js';
import {apply,compose,laceLines,mapsFor} from '../src/mine/studies/lace.js';
import {parallax,field,limits,shadowDifference} from '../src/mine/studies/parallax.js';
import {bend,bloom} from '../src/mine/studies/bloom.js';
import maps from '../src/mine/studies/bloom.json' with {type:'json'};

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-12,x+' != '+y);
function checkGraph(rows,vertices,cycles){
  const key=p=>p.map(x=>Math.round(1e9*x)).join(',');
  const adj=new Map();
  for(const row of rows){
    const {Q,r}=row;
    assert.ok(r>0&&r<1);
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      near(Q[i]*Q[j]+Q[i+3]*Q[j+3]+Q[i+6]*Q[j+6],i===j?1:0);
    }
    const a=key(row.t),b=key(apply(row,[1,0,0]));
    for(const [u,v] of [[a,b],[b,a]]){
      if(!adj.has(u))adj.set(u,new Set());
      assert.ok(!adj.get(u).has(v));
      adj.get(u).add(v);
    }
  }
  const seen=new Set(['0,0,0']);
  for(const u of seen)for(const v of adj.get(u))seen.add(v);
  assert.equal(seen.size,vertices);assert.equal(adj.size,vertices);
  assert.equal(rows.length-vertices+1,cycles);
}

test('all 160 representatives cover the 924 placements once and preserve the scale sum and graph counts',()=>{
  const unique=new Set();
  assert.deepEqual([6,3,2,1].map(n=>patterns.filter(p=>p.turns===n).length),[2,2,6,150]);
  for(const [i,p] of patterns.entries()){
    const rows=mapsFor(recipe('sixfold',{pattern:i+1}));
    checkGraph(rows,255,36);
    near(rows.reduce((s,m)=>s+m.r**2,0),1);
    for(let j=0;j<p.orbit;j++){
      const rotation=p.edges.map(e=>6*Math.floor(e/6)+(e+j)%6).sort((a,b)=>a-b).join();
      assert.ok(!unique.has(rotation));unique.add(rotation);
    }
  }
  assert.equal(unique.size,924);
});
test('Compass and Borromean reference counts, exact endpoints and composed return routes',()=>{
  checkGraph(mapsFor(recipe('compass')),8,5);
  checkGraph(mapsFor(recipe('borromean')),41,5);
  near(mapsFor(recipe('compass')).reduce((a,m)=>a+m.r**1.9782086694150018,0),1);
  for(const [kind,zoom] of [['compass',5],['sixfold',42],['borromean',8]]){
    const {route,maps,positions,segments}=laceLines(recipe(kind));
    near(1/route.r,zoom);
    assert.equal(positions.length,segments*6);
    if(kind==='sixfold'){assert.equal(route,maps[30]);assert.equal(route.edge,6);assert.equal(route.group,2);}
    const x=[.23,-.37,.19];
    const p=apply(compose(route,maps[3]),x),q=apply(route,apply(maps[3],x));
    p.forEach((v,j)=>near(v,q[j]));
  }
});
test('all first-level Parallax cycle representatives match the requested counts and axial shadows',async()=>{
  assert.deepEqual(limits,[196190806422,87359641609]);
  for(let cycles=8;cycles<=67;cycles++){
    const p=await parallax(recipe('parallax',{mode:'census',cycles,depth:1}).params);
    assert.equal(p.cycles,cycles);
    for(const axis of [0,1,2])assert.equal(shadowDifference(p,axis),0);
  }
  const original=await parallax(recipe('parallax',{mode:'original',depth:1}).params);
  assert.deepEqual(original.pair,[21290858540,82295025754]);assert.equal(original.cycles,8);
});
test('all 480 matched-tip layouts have the same shadows and each alternative carries a displacement witness',async()=>{
  const unique=new Set();
  for(let match=1;match<=480;match++){
    const px=await parallax(recipe('parallax',{mode:'tips',match,depth:1}).params);
    const {masks}=px.reproduction;
    unique.add(JSON.stringify(masks));
    for(const axis of [0,1,2])assert.equal(shadowDifference(px,axis),0);
    if(match===1){assert.equal(px.tip.witness,null);continue;}
    const [d,l,r]=px.tip.witness;
    assert.notEqual(l,r);
    for(const [i,mask] of masks.entries()){
      const coords=new Set(mask.map(v=>v.join()));
      assert.equal(coords.size,612);
      assert.equal(mask.filter(v=>coords.has(v.map((x,j)=>x+d[j]).join())).length,i?r:l);
    }
  }
  assert.equal(unique.size,480);
  const deeper=await parallax(recipe('parallax',{mode:'tips',word:'01'}).params);
  for(const axis of [0,1,2])assert.equal(shadowDifference(deeper,axis),0);
});

test('seed 17 matches the independent study at both levels, including mixed parity words',async()=>{
  assert.deepEqual(await field(17),[31393739448,30537219962]);
  const grids=[136023,135126,121737];
  const pair=await parallax(recipe('parallax').params);
  const mixed=await parallax(recipe('parallax',{word:'01'}).params);
  for(const [i,cloud] of [...pair.clouds,...mixed.clouds].entries()){
    assert.equal(cloud.length,374544*3);
    const xyz=new Set();
    for(let a=0;a<3;a++){
      assert.equal(shadowDifference({side:1521,clouds:[cloud,pair.clouds[0]]},a),0);
      if(i)continue;
      const set=new Set();
      for(let j=0;j<cloud.length;j+=3){
        if(!a)xyz.add((cloud[j]*1521+cloud[j+1])*1521+cloud[j+2]);
        set.add(cloud[j+(a+1)%3]*1521+cloud[j+(a+2)%3]);
      }
      assert.equal(set.size,grids[a]);
    }
    if(!i)assert.equal(xyz.size,374544);
  }
  pair.clouds[0][0]++;
  assert.ok(shadowDifference(pair,1)>0);
});
test('Bloom is nonlinear, reproduces each translation and isolates real curved images',()=>{
  assert.equal(maps.length,12);
  for(const m of maps)assert.deepEqual(bend([0,0,0],m),m.v);
  const m=maps[0],x=bend([.23,0,0],m),y=bend([-.23,0,0],m);
  assert.ok(Math.abs(x[0]+y[0]-2*m.v[0])>1e-5);
  const isolated=bloom({depth:1,part:3});
  assert.equal(isolated.count,12);
  for(const [i,row] of maps.entries()){
    assert.deepEqual(isolated.positions.slice(i*3,i*3+3),Float32Array.from(bend(row.v,maps[2])));
  }
  assert.equal(bloom({depth:8,part:0}).count,180000);
});
test('study URLs round trip, reject malformed data and keep engine records separate',()=>{
  const samples=[...startingPoints.map(e=>e.study),recipe('parallax',{seed:0,word:'01',part:'first'}),recipe('sixfold',{pattern:160,depth:1,part:'single'})];
  for(const sample of samples)assert.deepEqual(parseStudy(studyHash(sample)),sample);
  for(const h of ['#study-unknown','#study-sixfold?depth=3','#study-sixfold?pattern=161','#study-bloom?part=13','#study-bloom?__proto__=1','#study-borromean?span=11','#study-parallax?seed=-1','#study-parallax?seed=1&seed=2','#study-parallax?word=abc']){
    assert.throws(()=>parseStudy(h));
  }
  assert.equal(parseStudy('#loom-1'),null);assert.throws(()=>readRecipe({schema:'loop-lab-discovery-v1'}));
});
test('local recipe storage is idempotent across reloads, hearts and failed writes',()=>{
  let text;
  const storage={getItem:()=>text,setItem:(_,v)=>{text=v;}};
  const a=new StudyCollection(storage),b=new StudyCollection(storage),data=recipe('parallax',{seed:42});
  a.change(data);a.change(data,'toggle');assert.equal(b.load().length,1);
  assert.equal(b.favourites.length,1);
  b.change(data,'toggle');assert.equal(a.load().length,1);assert.equal(a.favourites.length,0);
  assert.deepEqual(readRecipe(a.records[0]),data);
  storage.setItem=()=>{throw Error('full');};
  assert.throws(()=>b.change(data,'remove'));assert.equal(b.items.length,1);
});
