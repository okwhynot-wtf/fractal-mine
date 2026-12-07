import test from 'node:test';
import assert from 'node:assert/strict';
import {varyConfig,tagsFor} from '../src/mine/variations.js';
import {scaffoldSurvey,validateScaffold} from '../src/engine/scaffold.js';
import {makeExperiment} from '../src/discovery/experiments.js';
import {analyzeConfig} from '../src/engine/index.js';
import {createFamily,familyOf} from '../src/families/catalogue.js';
test('roll variations preserve independently checked port connections and source',()=>{
  const source=scaffoldSurvey()[0],before=JSON.stringify(source),next=varyConfig(source,{twist:.77});
  assert.equal(validateScaffold(next).valid,true);assert.equal(analyzeConfig(next).contractive,true);assert.equal(JSON.stringify(source),before);
  assert.notDeepEqual(next.rules[0].matrix,source.rules[0].matrix);
});
test('generic variations preserve type equations and cap contraction',()=>{
  const source=makeExperiment('mutual-triad',{scale:.6}),next=varyConfig(source,{scale:10,spacing:1.2,twist:.2});
  assert.equal(analyzeConfig(next).contractive,true);assert.deepEqual(next.rules.map(r=>[r.from,r.to]),source.rules.map(r=>[r.from,r.to]));
});

test('valid imported rules with omitted matrix and translation can be tagged and varied',()=>{
  const source={components:[{id:'A',seed:{type:'circle'}}],rules:[{from:'A',to:'A'}],initial:[{type:'A'}],constructionMode:'replacement'};
  assert.ok(tagsFor(source).includes('loops'));
  assert.deepEqual(varyConfig(source),source,'Neutral sliders must preserve an implicit identity exactly');
  const next=varyConfig(source,{twist:.4,scale:.5});assert.equal(next.rules[0].matrix.length,9);assert.deepEqual(next.rules[0].translation,[0,0,0]);assert.ok(analyzeConfig(next).contractive);
});

test('scaffold variation ignores stale optional edge metadata and keeps certified endpoints',()=>{
  const source=scaffoldSurvey()[0];source.rules[0].scaffoldEdge=[999,998];assert.equal(validateScaffold(source).valid,true);
  const next=varyConfig(source,{twist:.3});assert.equal(validateScaffold(next).valid,true);assert.ok(next.rules[0].scaffoldEdge.every(i=>i<next.components[0].seed.vertices.length));
});

test('tags handle nested groups and do not call independent types mutually recursive',()=>{
  const source={components:[{id:'A',seed:{type:'group',seeds:[{type:'group',seeds:[{type:'hopfLink'}]}]}},{id:'B',seed:{type:'circle'}}],rules:[{from:'A',to:'A'},{from:'B',to:'B'}]};
  const tags=tagsFor(source);assert.ok(tags.includes('linked seeds'));assert.ok(!tags.includes('mutual recursion'));
  source.rules=[{from:'A',to:'B'},{from:'B',to:'A'}];assert.ok(tagsFor(source).includes('mutual recursion'));
});

test('generic variations invalidate inherited source theorems while neutral resets preserve the source recipe',()=>{
  for(const id of ['necklaces','sculptures']){
    const source=createFamily(id,{}, {version:'v1'}),before=structuredClone(source);
    assert.equal(source.provenance.formulaMatched,true);
    assert.deepEqual(varyConfig(source),source,'A neutral reset must not invalidate an unchanged recipe');
    const changed=varyConfig(source,{twist:.17,spacing:1.1});
    assert.equal(changed.provenance.formulaMatched,false);
    assert.equal(changed.provenance.idealFormulaProperties,undefined);
    assert.equal(changed.provenance.sourcePath,source.provenance.sourcePath);
    assert.equal(changed.provenance.sourceHash,source.provenance.sourceHash);
    assert.match(changed.provenance.caveats.at(-1),/ancestry only/);
    assert.equal(changed.novelty.classification,'Unassessed variation');
    assert.equal(changed.novelty.historicalNovelty,false);
    assert.equal(changed.reference,false);assert.equal(changed.verifiedReference,false);
    assert.equal(familyOf(changed),null);
    assert.deepEqual(source,before,'Changing a copy must not alter the original proof metadata');
    const twice=varyConfig(changed,{twist:.1});
    assert.equal(twice.provenance.caveats.filter(value=>value.includes('ancestry only')).length,1);
  }
});
