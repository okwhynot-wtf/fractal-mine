import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {analyzeConfig,validateScaffold} from '../src/engine/index.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const publicRoot=path.join(root,'public');
const catalogue=JSON.parse(fs.readFileSync(path.join(publicRoot,'catalogue.json'),'utf8'));
const records=catalogue.candidates,byId=new Map(records.map(record=>[record.id,record]));
// libm/V8 builds can differ by a few ULPs (observed on Windows vs Linux).
// Keep structure, strings and booleans exact; compare only numerical results
// with a tight mixed tolerance. Recipe/source provenance stays byte-exact.
function assertNumericalTree(actual,expected,label){
  if(typeof expected==='number'){
    assert.equal(typeof actual,'number',label);
    assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=2e-12*Math.max(1,Math.abs(expected)),`${label}: ${actual} differs from ${expected}`);return;
  }
  if(expected&&typeof expected==='object'){
    assert.equal(Array.isArray(actual),Array.isArray(expected),label);
    assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),label);
    for(const key of Object.keys(expected))assertNumericalTree(actual[key],expected[key],`${label}.${key}`);return;
  }
  assert.equal(actual,expected,label);
}
function publicFile(relative){
  assert.equal(typeof relative,'string');
  assert.ok(!/^[a-z]+:/i.test(relative)&&!path.isAbsolute(relative),`Expected a local relative artifact path: ${relative}`);
  const result=path.resolve(publicRoot,relative.replace(/^public[\\/]/,''));
  assert.ok(result.startsWith(publicRoot+path.sep),`Artifact path escapes public directory: ${relative}`);
  assert.ok(fs.existsSync(result),`Missing artifact: ${relative}`);return result;
}

test('catalogue identifiers, counts, ancestry and selection references are internally consistent',()=>{
  assert.ok(records.length>=311);assert.equal(byId.size,records.length);
  assert.equal(catalogue.metadata.totalEvaluated,records.length);
  assert.equal(catalogue.metadata.systematicCount+catalogue.metadata.evolutionaryCount,records.length);
  assert.equal(catalogue.shortlist.length,20);assert.equal(new Set(catalogue.shortlist).size,20);
  assert.equal(catalogue.metadata.archiveSize,catalogue.archive.length);
  for(const id of [...catalogue.shortlist,...catalogue.archive])assert.ok(byId.has(id),`Unknown selected id: ${id}`);
  for(const record of records){
    assert.equal(record.id,record.config.id,record.id);
    if(record.provenance.parent)assert.ok(byId.has(record.provenance.parent),`${record.id}: missing parent`);
    assert.equal(record.shortlisted,catalogue.shortlist.includes(record.id),record.id);
    assert.ok(record.descriptor.length===24&&record.descriptor.every(value=>Number.isFinite(value)&&value>=0&&value<=1),`${record.id}: invalid descriptor`);
    assert.ok(Number.isFinite(record.noveltyScore)&&record.noveltyScore>=0,`${record.id}: invalid novelty score`);
  }
  for(let experiment=1;experiment<=12;experiment++)assert.ok(records.some(c=>c.experiment===experiment),`Missing requested experiment ${experiment}`);
  assert.ok(catalogue.shortlist.filter(id=>byId.get(id).config.exactScaffold&&!byId.get(id).config.scaffoldConstraintsBroken).length>=2,'Shortlist must retain connected replacement scaffolds');
});

test('every configuration and actual-geometry preview is present and matches its catalogue record',()=>{
  for(const record of records){
    const configuration=JSON.parse(fs.readFileSync(publicFile(record.configuration),'utf8'));
    assert.deepEqual(configuration,record.config,`${record.id}: standalone and embedded configuration differ`);
    const preview=fs.readFileSync(publicFile(record.preview),'utf8');
    assert.match(preview,/<svg\b/);assert.match(preview,/<path\b/);assert.ok(preview.includes(record.id),`${record.id}: preview identifier missing`);
  }
  for(const report of ['discovery-report.md','engine-api.md','research/research-report.md'])assert.ok(fs.statSync(publicFile(report)).size>1000);
  publicFile(catalogue.benchmark.file);
});

test('source SHA-256 provenance matches the current mathematical and discovery implementation',()=>{
  const hashes=catalogue.metadata.sourceHashes;assert.ok(hashes&&Object.keys(hashes).length>=10);
  for(const name of fs.readdirSync(path.join(root,'src/engine')).filter(f=>f.endsWith('.js')))assert.ok(hashes[`src/engine/${name}`],`Engine source omitted from provenance: ${name}`);
  for(const [relative,expected] of Object.entries(hashes)){
    const actual=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,relative))).digest('hex');
    assert.equal(actual,expected,`${relative} changed since catalogue generation; run npm run discover before delivery`);
  }
});

test('stored analyses revalidate with current code, and no mutation inherits a false scaffold certificate',()=>{
  for(const record of records){
    const fresh=analyzeConfig(record.config);
    assert.equal(fresh.valid,true,`${record.id}: ${fresh.errors.join('; ')}`);
    assert.equal(fresh.contractive,true,`${record.id}: contraction test failed`);
    assert.equal(fresh.boundedness.certified,true,`${record.id}: no numerical bounding certificate`);
    assert.ok(Number.isFinite(fresh.boundedness.radius),`${record.id}: nonfinite radius`);
    // JSON serialization intentionally normalizes negative zero, as the persisted record does.
    assertNumericalTree(JSON.parse(JSON.stringify(fresh)),record.metrics.analysis,`${record.id}: stale stored analysis`);
    if(record.config.scaffold){
      const witness=validateScaffold(record.config);
      if(record.config.scaffoldConstraintsBroken){assert.equal(witness.valid,false);assert.notEqual(fresh.connectivity.pathConnected,true,`${record.id}: mutated scaffold retained theorem`);}
      else {assert.equal(witness.valid,true,`${record.id}: intact scaffold does not validate`);assert.equal(fresh.connectivity.pathConnected,true,`${record.id}: missing scaffold theorem`);}
    }
    if(fresh.dimension.exact!==null){assert.equal(record.config.constructionMode,'condensation');assert.equal(fresh.dimension.exact,1);assert.equal(fresh.connectivity.exactAlgebraicOriginIdentities,true);}
    if(record.provenProperties?.retainedHausdorffDimension!==undefined)assert.equal(record.config.constructionMode,'condensation',`${record.id}: retained-set theorem attached to replacement model`);
  }
});

test('shortlist geometry is complete at its recorded evaluation budget and topology coverage is explicit',()=>{
  for(const id of catalogue.shortlist){
    const record=byId.get(id);assert.equal(record.metrics.generation.truncated,false,`${id}: truncated geometry was shortlisted`);
    const validation=record.finiteValidation;assert.ok(validation,`${id}: missing finite validation record`);
    assert.ok(validation.coverage,`${id}: missing topology coverage`);
    assert.equal(typeof validation.coverage.completeContactSearch,'boolean');
    assert.equal(typeof validation.coverage.linkPairEnumerationComplete,'boolean');
    assert.equal(typeof validation.coverage.linkResultsReliable,'boolean');
    assert.ok(validation.warnings.some(text=>text.includes('not the continuous seeds')),`${id}: missing finite-versus-limit caveat`);
  }
});

test('benchmark retains equal-budget provenance and a held-out coverage comparison',()=>{
  const benchmark=JSON.parse(fs.readFileSync(publicFile(catalogue.benchmark.file),'utf8'));
  assert.deepEqual(benchmark.metadata,catalogue.benchmark.metadata);
  assert.deepEqual(benchmark.coverage,catalogue.benchmark.coverage);
  assert.ok(benchmark.metadata.offspringEvaluationBudget>0);
  assert.ok(benchmark.metadata.probeValidCount>0);
  for(const kind of ['systematic','novelty','random'])assert.ok(Number.isFinite(benchmark.coverage[kind].mean)&&benchmark.coverage[kind].mean>=0);
  assert.equal(catalogue.metadata.novelty.historicalNovelty,false);
});
