import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {sixfoldMaps,sixfoldContactResidual,sixfoldHeightParameters,necklaceMaps,SIXFOLD_REFERENCE} from '../src/families/reference-data.js';
import {sampleAttractor,createSculptureGeometry,attachSculpture,SCULPTURE_LIMITS} from '../src/mine/sculpture.js';
import {scaleMatrix,applyAffine,operatorNorm,determinant,dot,sub,norm} from '../src/engine/math.js';

const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const vectorNear=(a,b,tol)=>a.forEach((v,i)=>near(v,b[i],tol));
const recipeConfig=recipe=>({id:'source',constructionMode:'replacement',components:[{id:'A',seed:recipe.seed}],rules:recipe.maps.map(m=>({...m,from:'A',to:'A'})),initial:[{type:'A'}]});
const binaryConfig=()=>({id:'binary',constructionMode:'replacement',components:[{id:'A',seed:{type:'polygon',sides:3}}],rules:[{id:'left',from:'A',to:'A',matrix:scaleMatrix(.36),translation:[-1,0,0]},{id:'right',from:'A',to:'A',matrix:scaleMatrix(.36),translation:[1,.4,.3]}]});

test('archived eight-necklace has unit fixed vertices and exactly cyclic tangent ball contacts',()=>{
  for(const parameter of [-.3,0,.5,.9]){
    const data=necklaceMaps({parameter});assert.equal(data.maps.length,8);assert.equal(data.seed.edges.length,8);
    data.vertices.forEach((v,i)=>{
      near(norm(v),1);vectorNear(applyAffine(data.maps[i],v),v);near(operatorNorm(data.maps[i].matrix),1/3);near(determinant(data.maps[i].matrix),1/27);
      vectorNear(data.vertices[(i+4)%8],v.map(x=>-x));
      for(let j=i+1;j<8;j++){
        const adjacent=j===i+1||(i===0&&j===7),distance=norm(sub(data.maps[i].translation,data.maps[j].translation));
        if(adjacent){near(dot(v,data.vertices[j]),.5);near(distance,2/3);const contact=v.map((x,k)=>(x+data.vertices[j][k])/3);vectorNear(applyAffine(data.maps[i],data.vertices[(j+4)%8]),contact);vectorNear(applyAffine(data.maps[j],data.vertices[(i+4)%8]),contact);}
        else assert.ok(distance>2/3);
      }
    });
  }
  for(const parameter of [-1/3,1/3,1,NaN])assert.throws(()=>necklaceMaps({parameter}));
});

test('sixfold preserves source antipodal identities and contact-height equations numerically',()=>{
  const data=sixfoldMaps();assert.equal(data.maps.length,6);
  for(let i=0;i<6;i++){near(operatorNorm(data.maps[i].matrix),SIXFOLD_REFERENCE.scale);near(determinant(data.maps[i].matrix),SIXFOLD_REFERENCE.scale**3);}
  for(let i=0;i<3;i++){assert.deepEqual(data.maps[i+3].matrix,data.maps[i].matrix);assert.deepEqual(data.maps[i+3].translation,data.maps[i].translation.map(x=>-x));}
  assert.ok(Math.hypot(...sixfoldContactResidual(SIXFOLD_REFERENCE.scale,SIXFOLD_REFERENCE.halfAngleTangent))<1e-12);
  for(const height of [.7070,Math.SQRT1_2,.7072]){
    const fitted=sixfoldHeightParameters(height);assert.ok(Math.hypot(...fitted.residual)<1e-11);assert.ok(fitted.status.includes('not an interval certificate'));
    near(sixfoldMaps({height,fitContact:true}).parameters.scale,fitted.scale);
  }
  assert.throws(()=>sixfoldHeightParameters(.8));assert.throws(()=>sixfoldMaps({height:.7071,fitContact:true,scale:.5}));
  assert.ok(data.provenance.caveats.some(s=>s.includes('rounded')));
});

test('typed samples compose actual maps and preserve initial placement, branch and component metadata',()=>{
  const config={id:'typed',components:[{id:'A',seed:{type:'circle'}},{id:'B',seed:{type:'circle'}}],rules:[{id:'a-b',from:'A',to:'B',matrix:scaleMatrix(.4),translation:[1,0,0]},{id:'b-a',from:'B',to:'A',matrix:scaleMatrix(.3),translation:[0,1,0]}],initial:[{type:'A',translation:[10,0,0]}]};
  const result=sampleAttractor(config,{depth:2});assert.deepEqual(result.points,[[11,.4,0]]);assert.deepEqual(result.components,['A']);assert.deepEqual(result.branches,['0/a-b']);assert.deepEqual(result.addresses,['0/a-b/b-a']);assert.deepEqual(result.generations,[2]);assert.equal(result.stats.nodeCount,3);
  assert.deepEqual(sampleAttractor(config,{depth:2,type:'A',applyInitial:false}).points,[[1,.4,0]]);
  assert.deepEqual(sampleAttractor(config,{depth:1,type:'B'}).points,[[0,1,0]]);
});

test('overbudget levels reduce uniformly with complete branch coverage and exact requested count',()=>{
  const config=recipeConfig(sixfoldMaps()),result=sampleAttractor(config,{depth:8,maxPoints:216,maxNodes:500});
  assert.equal(result.stats.effectiveDepth,3);assert.equal(result.stats.requestedPointCount,String(6**8));assert.equal(result.points.length,216);assert.equal(result.stats.nodeCount,259);
  assert.equal(result.stats.detailReduced,true);assert.equal(result.stats.completeLevel,true);assert.equal(result.stats.truncated,false);
  const groups=Object.values(result.branches.reduce((a,k)=>(a[k]=(a[k]??0)+1,a),{}));assert.deepEqual(groups,[36,36,36,36,36,36]);
  assert.deepEqual(result,sampleAttractor(config,{depth:8,maxPoints:216,maxNodes:500}));
  assert.ok(result.stats.limits.maxPoints<=SCULPTURE_LIMITS.maxPoints);
});

test('condensation samples preserve seeds from each generation; invalid maps fail explicitly',()=>{
  const config=binaryConfig();config.constructionMode='condensation';
  const result=sampleAttractor(config,{depth:2});assert.equal(result.points.length,21);assert.deepEqual([...new Set(result.generations)],[0,1,2]);
  const bad=binaryConfig();bad.rules[0].matrix=scaleMatrix(1.01);assert.throws(()=>sampleAttractor(bad),/contractive/);
  assert.throws(()=>sampleAttractor({...binaryConfig(),rules:[]}),/no outgoing/);
  assert.throws(()=>sampleAttractor(config,{maxPoints:1}),/initial sculpture/);
});

test('finite envelope contains source samples, uses finite normals and reports surface approximation',()=>{
  const config=recipeConfig(sixfoldMaps()),result=createSculptureGeometry(config,{depth:3,resolution:24,maxTriangles:10000});
  const positions=result.geometry.getAttribute('position'),normals=result.geometry.getAttribute('normal');
  assert.ok(result.stats.triangleCount>100);assert.equal(positions.count,3*result.stats.triangleCount);assert.equal(normals.count,positions.count);
  assert.ok([...positions.array,...normals.array].every(Number.isFinite));
  for(let j=0;j<3;j++){assert.ok(result.bounds.min[j]<result.sampleBounds.min[j]);assert.ok(result.bounds.max[j]>result.sampleBounds.max[j]);}
  assert.equal(result.stats.topologyCertified,false);assert.equal(result.stats.truncated,false);assert.ok(result.stats.envelopeRadius>result.stats.voxelSize);
  assert.equal(result.stats.representation,'finite sampled envelope');result.geometry.dispose();
});

test('duplicate addresses do not thicken the union-ball surface',()=>{
  const one=binaryConfig(),two=structuredClone(one);two.rules.push(...two.rules.map(r=>({...r,id:`${r.id}-duplicate`})));
  const a=createSculptureGeometry(one,{depth:3,resolution:20}),b=createSculptureGeometry(two,{depth:3,resolution:20});
  assert.equal(a.stats.pointCount,8);assert.equal(b.stats.pointCount,64);
  assert.deepEqual(a.geometry.getAttribute('position').array,b.geometry.getAttribute('position').array);
  a.geometry.dispose();b.geometry.dispose();
});

test('triangle budgets coarsen a complete surface and reject unrenderable coordinates',()=>{
  const config=recipeConfig(sixfoldMaps()),result=createSculptureGeometry(config,{depth:3,resolution:44,maxTriangles:3500});
  assert.ok(result.stats.resolution<44);assert.ok(result.stats.triangleCount<=3500);assert.ok(result.stats.attempts.length>1);
  assert.equal(result.stats.surfaceDetailReduced,true);assert.equal(result.stats.truncated,false);assert.equal(result.geometry.getAttribute('position').count,result.stats.triangleCount*3);
  result.geometry.dispose();
  const giant=binaryConfig();giant.initial=[{type:'A',matrix:scaleMatrix(1e100)}];
  assert.throws(()=>createSculptureGeometry(giant,{depth:2,resolution:16}),/rendering precision/);
});

test('local geometry is reusable and direct attachment respects viewer ownership and fit',()=>{
  const config=binaryConfig();config.initial=[{type:'A',translation:[7,2,-3]}];
  const local=createSculptureGeometry(config,{depth:3,resolution:20,type:'A',applyInitial:false}),world=createSculptureGeometry(config,{depth:3,resolution:20});
  vectorNear(world.bounds.center,local.bounds.center.map((x,i)=>x+[7,2,-3][i]),1e-6);
  let clearCount=0,fitCount=0,renderCount=0;
  const viewer={group:new THREE.Group(),clear(){clearCount++;},fit(){fitCount++;},renderer:{render(){renderCount++;}}};
  const stats=attachSculpture(viewer,config,{depth:3,resolution:20,mode:'wireframe'});
  assert.equal(clearCount,1);assert.equal(fitCount,1);assert.equal(renderCount,1);assert.equal(viewer.group.children.length,1);assert.equal(viewer.group.children[0].material.wireframe,true);
  assert.ok(viewer.radius>0);assert.equal(stats.effectiveDepth,3);assert.deepEqual(viewer.curves,[]);
  viewer.group.children[0].geometry.dispose();viewer.group.children[0].material.dispose();local.geometry.dispose();world.geometry.dispose();
});
