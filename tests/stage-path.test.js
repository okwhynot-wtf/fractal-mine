import test from 'node:test';
import assert from 'node:assert/strict';
import {createStagePath,stageTransform,stageCamera} from '../src/mine/stage-path.js';
import {IDENTITY,rotation,matMul,scaleMatrix,compose,applyAffine} from '../src/engine/math.js';

const config={components:[{id:'A',seed:{type:'circle'}},{id:'B',seed:{type:'polygon',sides:3}}],stages:[{type:'A',label:'Cage'},{type:'B',label:'Necklace'}],initial:[{type:'A'}],rules:[
  {id:'ab',from:'A',to:'B',matrix:matMul(rotation('x',.8),scaleMatrix(.45)),translation:[.5,.1,-.2]},
  {id:'ba',from:'B',to:'A',matrix:matMul(rotation('z',-.6),scaleMatrix(.3)),translation:[-.2,.3,.1]}
]};
const near=(a,b)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-9,`${v} != ${b[i]}`));
test('alternating camera reaches each noncommuting child transform, not only return cycles',()=>{
  const path=createStagePath(config,{ruleIndices:[0,1]}),base={position:[3,2,4],target:[0,0,0],up:[0,1,0]};
  let expected={matrix:IDENTITY,translation:[0,0,0]};
  for(let n=0;n<=6;n++){
    const actual=stageTransform(path,n),pose=stageCamera(base,path,n);
    near(actual.matrix,expected.matrix);near(actual.translation,expected.translation);near(pose.position,applyAffine(expected,base.position));
    assert.equal(pose.stage.label,n%2?'Necklace':'Cage');
    expected=compose(expected,config.rules[n%2]);
  }
});
test('stage transitions are continuous in both travel directions with finite orthogonal camera poses',()=>{
  const path=createStagePath(config,{ruleIndices:[0,1]}),base={position:[3,2,4],target:[0,0,0],up:[0,1,0]};
  for(let boundary=1;boundary<=5;boundary++){
    const left=stageTransform(path,boundary-1e-7),right=stageTransform(path,boundary+1e-7);
    near(left.matrix,right.matrix);near(left.translation,right.translation);
  }
  for(let g=0;g<=6;g+=.05){const p=stageCamera(base,path,g);assert.ok(p.position.every(Number.isFinite));assert.ok(Math.abs(p.forward.reduce((s,v,i)=>s+v*p.up[i],0))<1e-10);assert.ok(p.scale>0);}
});
