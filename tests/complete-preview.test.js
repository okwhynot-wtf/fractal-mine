import test from 'node:test';
import assert from 'node:assert/strict';
import {completePreview} from '../src/mine/complete-preview.js';
import {createFamily} from '../src/families/legacy.js';

test('preview budgets reduce whole generations rather than clipping a map orbit',()=>{
  const config=createFamily('crowns');
  const result=completePreview(config,{depth:3,generations:'last',maxCurves:15,maxPoints:10000,maxNodes:10000});
  assert.equal(result.preview.effectiveDepth,1);
  assert.equal(result.preview.requestedDepth,3);
  assert.equal(result.preview.reduced,true);
  assert.equal(result.stats.truncated,false);
  assert.equal(result.curves.length,config.rules.length);
  assert.ok(result.curves.every(curve=>curve.generation===1));
});

test('a selected generation follows the complete-depth fallback',()=>{
  const result=completePreview(createFamily('crowns'),{depth:3,generations:[3],maxCurves:15,maxPoints:10000,maxNodes:10000});
  assert.equal(result.preview.effectiveDepth,1);
  assert.equal(result.stats.truncated,false);
  assert.ok(result.curves.every(curve=>curve.generation===1));
});
