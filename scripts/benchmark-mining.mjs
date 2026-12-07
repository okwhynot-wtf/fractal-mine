import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mine,prepareBootstrapArchive,MINING_EVALUATION,MINING_SEARCH_VERSION,MINING_DESCRIPTOR_VERSION} from '../src/mine/search.js';
import {families,familyEntries,createFamily} from '../src/families/catalogue.js';
import {evaluateMiningConfig,descriptorDistance,descriptorDefinitions} from '../src/mine/descriptor.js';
import {seededRandom} from '../src/discovery/novelty.js';

const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const sourceFiles=[...new Set(['scripts/benchmark-mining.mjs','src/mine/search.js','src/mine/provenance.js','src/mine/descriptor.js','src/mine/descriptor-model.js','src/mine/descriptor-topology.js',...['src/engine','src/discovery','src/families'].flatMap(dir=>fs.readdirSync(path.join(project,dir)).filter(file=>file.endsWith('.js')).map(file=>`${dir}/${file}`))])].sort();
const sourceHashes=()=>Object.fromEntries(sourceFiles.map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(path.join(project,file))).digest('hex')]));
const mean=values=>values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null;
const quantile=(values,p)=>{const a=[...values].sort((x,y)=>x-y);if(!a.length)return null;const i=(a.length-1)*p;return a[Math.floor(i)]+(a[Math.ceil(i)]-a[Math.floor(i)])*(i-Math.floor(i));};
const usable=record=>record.metrics.analysis.valid&&record.metrics.analysis.contractive&&!record.metrics.generation.truncated;
const nearest=(record,records)=>{let distance=Infinity,id=null;for(const other of records){const d=descriptorDistance(record,other);if(d<distance){distance=d;id=other.id;}}return {distance:Number.isFinite(distance)?distance:null,id};};
const compact=record=>({id:record.id,family:record.family,parameters:record.parameters,descriptor:record.descriptor,descriptorValidity:record.descriptorValidity,provenance:record.provenance,grammar:record.metrics.grammar,linking:record.metrics.linking,symmetry:record.miningSymmetry});
function confidence(values,{seed=54321,resamples=5000}={}){
  const rng=seededRandom(seed),means=Array.from({length:resamples},()=>mean(Array.from({length:values.length},()=>values[Math.floor(rng()*values.length)])));
  return {method:'Percentile bootstrap of paired per-seed mean-distance differences',sampleSize:values.length,resamples,seed,mean:mean(values),lower95:quantile(means,.025),upper95:quantile(means,.975)};
}
function makeProbes(count,evaluation,seed){
  const rng=seededRandom(seed),records=[],rejections=[];
  for(let i=0;i<count;i++){
    const family=families[i%families.length],parameters={};
    for(const control of family.controls){if(control.key==='symmetryMode')parameters[control.key]=rng()<.9?'prefer':'unrestricted';else if(control.options)parameters[control.key]=control.options[Math.floor(rng()*control.options.length)].value;else parameters[control.key]=Number((control.min+Math.floor(rng()*(Math.round((control.max-control.min)/control.step)+1))*control.step).toFixed(10));}
    try{const config=createFamily(family.id,parameters);config.id=`HELDOUT-V2-${String(i+1).padStart(3,'0')}`;const record=evaluateMiningConfig(config,evaluation);if(usable(record))records.push(record);else rejections.push({id:config.id,family:family.id,parameters,reason:record.metrics.generation.limitReason??'not valid/contractive'});}
    catch(error){rejections.push({id:i+1,family:family.id,parameters,reason:error.message});}
  }
  return {records,rejections};
}
function summarizeRun(result,starting,probes){
  const coverageSet=[...result.receipt.reference,...starting,...result.discoveries],distances=probes.map(probe=>({id:probe.id,...nearest(probe,coverageSet)}));
  let pairSum=0,pairs=0;for(let i=0;i<result.discoveries.length;i++)for(let j=i+1;j<result.discoveries.length;j++){pairSum+=descriptorDistance(result.discoveries[i],result.discoveries[j]);pairs++;}
  return {inputFingerprint:result.receipt.inputFingerprint,contextFingerprint:result.metadata.contextFingerprint,counts:result.metadata.counts,rejected:result.metadata.rejected,rejectionReasons:result.metadata.rejectionReasons,failures:result.metadata.failures,accepted:result.discoveries.length,attempted:result.metadata.attemptedOffspring,acceptanceRate:result.discoveries.length/Math.max(1,result.metadata.attemptedOffspring),meanProbeDistance:mean(distances.map(d=>d.distance)),medianProbeDistance:quantile(distances.map(d=>d.distance),.5),meanPairDistance:pairs?pairSum/pairs:0,familyCoverage:result.metadata.familyCoverage,symmetryCoverage:result.metadata.symmetryOffspring,distances,records:result.discoveries.map(compact),lineage:result.metadata.lineage};
}

/** Parent selection is the experimental treatment; every other policy is shared. */
export function compareMining({seeds=[104729,13007,20261207,17,42,1729,8191,65537,99991,314159],rounds=6,population=12,probeCount=96,probeSeed=0x1a27c953,archive,parents=familyEntries(),evaluation=MINING_EVALUATION,onProgress=()=>{}}={}){
  const startingHashes=sourceHashes();
  if(!Array.isArray(seeds)||!seeds.length||seeds.length>30||seeds.some(seed=>!Number.isInteger(seed)||seed<0||seed>0xffffffff))throw new Error('Use 1–30 unsigned seed integers.');
  if(!Number.isInteger(probeCount)||probeCount<8||probeCount>256)throw new Error('Probe count must be 8–256.');
  if(!archive){const catalogue=JSON.parse(fs.readFileSync(path.join(project,'public/catalogue.json'),'utf8'));archive=prepareBootstrapArchive(catalogue.candidates,{evaluation});}
  const starting=parents.map(parent=>evaluateMiningConfig(parent.config??parent,evaluation)).filter(usable),probes=makeProbes(probeCount,evaluation,probeSeed),runs=[];
  if(!probes.records.length)throw new Error('No complete held-out probe survived its stated evaluation budget.');
  for(const [index,seed] of seeds.entries()){
    const options={parents,archive,seed,rounds,population,familyMode:'preserve',symmetryMode:'prefer',evaluation};
    const novelty=mine({...options,selection:'novelty'});onProgress({seed,selection:'novelty',completed:2*index+1,total:2*seeds.length,accepted:novelty.discoveries.length});
    const random=mine({...options,selection:'random'});onProgress({seed,selection:'random',completed:2*index+2,total:2*seeds.length,accepted:random.discoveries.length});
    const schedule=result=>result.metadata.lineage.map(row=>[row.round,row.index,row.familyGroup,row.parentDrawSeed,row.mutationSeed,row.symmetryBranch]);
    if(JSON.stringify(schedule(novelty))!==JSON.stringify(schedule(random)))throw new Error(`Random-stream/family/symmetry schedules diverged for seed ${seed}; comparison is invalid.`);
    const a=summarizeRun(novelty,starting,probes.records),b=summarizeRun(random,starting,probes.records);
    runs.push({seed,scheduleMatched:true,evaluationCountsMatched:a.counts.offspringEvaluations===b.counts.offspringEvaluations,novelty:a,random:b,randomMinusNovelty:b.meanProbeDistance-a.meanProbeDistance});
  }
  const differences=runs.map(run=>run.randomMinusNovelty),interval=confidence(differences),noveltyMean=mean(runs.map(run=>run.novelty.meanProbeDistance)),randomMean=mean(runs.map(run=>run.random.meanProbeDistance));
  const aggregate=key=>{const attempted=runs.reduce((s,r)=>s+r[key].attempted,0),accepted=runs.reduce((s,r)=>s+r[key].accepted,0),rejections={};for(const r of runs)for(const[k,v]of Object.entries(r[key].rejected))rejections[k]=(rejections[k]??0)+v;return {attempted,accepted,acceptanceRate:accepted/Math.max(1,attempted),rejectionRate:1-accepted/Math.max(1,attempted),validationCountScope:'Rejection categories include archive and parent validation; acceptance/rejection rates count offspring attempts only.',meanProbeDistance:mean(runs.map(r=>r[key].meanProbeDistance)),meanPairDistance:mean(runs.map(r=>r[key].meanPairDistance)),rejections};};
  if(JSON.stringify(startingHashes)!==JSON.stringify(sourceHashes()))throw new Error('Benchmark source files changed while it was running. No mixed-version report was written.');
  return {schema:'loop-lab-current-mining-benchmark-v2',metadata:{searchVersion:MINING_SEARCH_VERSION,evaluatorVersion:MINING_DESCRIPTOR_VERSION,seeds,rounds,population,attemptBudgetPerRun:rounds*population,evaluation,probeSeed,probeCountRequested:probeCount,probeCountAccepted:probes.records.length,parentCount:parents.length,archiveCount:archive.records.length,bootstrap:archive.bootstrap??null,sourceHashes:startingHashes},method:{treatment:'Only within-family parent selection: k=8 novelty tournament versus uniform parent',matched:'Identical starting parents, effective archive policy, per-slot parent draw stream, independent mutation draw stream, symmetry policy, family allocation, attempt budget, finite evaluation settings, and recommendation coverage constraints.',metric:'Mean nearest jointly-valid weighted descriptor distance from independent held-out probes to the initial context plus all accepted offspring; lower is better.',heldOut:'Balanced over eight v2 families; independent uniform draws of declared discrete control values, with 90% preferred symmetry and 10% unrestricted. Held-out probes never influence selection.',uncertainty:'Paired bootstrap across search seeds. One fixed held-out probe set is shared by every run.'},summary:{novelty:aggregate('novelty'),random:aggregate('random'),randomMinusNovelty:interval,relativeMeanDistanceReduction:randomMean>0?(randomMean-noveltyMean)/randomMean:null,noveltyWins:runs.filter(r=>r.randomMinusNovelty>1e-12).length,randomWins:runs.filter(r=>r.randomMinusNovelty< -1e-12).length,ties:runs.filter(r=>Math.abs(r.randomMinusNovelty)<=1e-12).length,outcome:runs.length<3?'Fewer than three paired seeds: descriptive smoke test only; no uncertainty claim.':interval.lower95>0?'Novelty had lower mean probe distance across these seeds; the paired bootstrap interval excludes zero.':interval.upper95<0?'Uniform-parent random had lower mean probe distance across these seeds; the paired bootstrap interval excludes zero.':'The paired bootstrap interval includes zero; this comparison does not establish a coverage advantage.'},parents:parents.map(p=>p.config??p),bootstrapArchive:archive,probes:probes.records.map(r=>({...compact(r),config:r.config})),probeRejections:probes.rejections,runs,limitations:['Descriptor coverage is not historical novelty, topological inequivalence, or mathematical significance.','The tested default preserves the fixed v2 family vocabulary; it is not a grammar-synthesis benchmark.','Unknown feature pairs are masked; descriptor distance need not be a metric with the triangle inequality across different masks.','Excluded or incomplete probes are reported; the probe distribution is conditional on finite evaluation budgets.','Recommendation quotas are shared by both methods; coverage uses all accepted offspring, not only the twelve recommendations.','Attempt budgets are matched. Actual evaluation counts and all rejection categories are reported; construction errors could make evaluation counts differ.','Bootstrap uncertainty covers search-seed variation for one fixed probe set, not every possible probe distribution or compiler version.','No result is forced to favor novelty search. The historical benchmark remains a separate unchanged artifact.']};
}

function markdown(report){const s=report.summary,fmt=x=>Number(x).toFixed(6);return `# Current v2 mining comparison\n\n${s.outcome}\n\nThis comparison tests the current versioned evaluator and symmetry-aware family search. It does not replace or reinterpret the historical benchmark.\n\n- ${report.metadata.seeds.length} paired search seeds, ${report.metadata.attemptBudgetPerRun} attempts per algorithm per seed.\n- ${report.metadata.probeCountAccepted}/${report.metadata.probeCountRequested} independent probes fit the stated finite-evaluation budget.\n- Mean held-out distance: novelty **${fmt(s.novelty.meanProbeDistance)}**, uniform-parent random **${fmt(s.random.meanProbeDistance)}**; lower is better.\n- Paired random-minus-novelty difference: **${fmt(s.randomMinusNovelty.mean)}**, 95% bootstrap interval **[${fmt(s.randomMinusNovelty.lower95)}, ${fmt(s.randomMinusNovelty.upper95)}]**.\n- Accepted offspring: novelty **${s.novelty.accepted}/${s.novelty.attempted}**, random **${s.random.accepted}/${s.random.attempted}**.\n\nBoth methods use the same family allocation, mutation and symmetry draw schedules, initial inputs, finite budgets, and recommendation constraints. Parent choice is the treatment. All accepted offspring contribute to the coverage measurement. The numerical novelty score is not a historical novelty claim.\n\nRun from the project root:\n\n\`node scripts/benchmark-mining.mjs\`\n\nThe [JSON evidence](mining-benchmark-v2.json) contains source hashes, exact bootstrap inputs, starting recipes, held-out recipes, masks, descriptors, per-seed rejection counts, ancestry and uncertainty details.\n\n## Limits\n\n${report.limitations.map(line=>`- ${line}`).join('\n')}\n`;}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const quick=process.argv.includes('--quick');
  const report=compareMining({...quick?{seeds:[104729,17],rounds:2,population:8,probeCount:24}:{},onProgress:progress=>console.log(JSON.stringify(progress))});
  const out=path.join(project,'public/research');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'mining-benchmark-v2.json'),JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(path.join(out,'mining-benchmark-v2.md'),markdown(report));
  console.log(JSON.stringify(report.summary,null,2));
}
