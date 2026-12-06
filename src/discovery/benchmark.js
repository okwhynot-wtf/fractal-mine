import { evaluateConfig, mutate, seededRandom, descriptorDistance } from './novelty.js';

const mean = a => a.length ? a.reduce((s,x)=>s+x,0)/a.length : null;
const quantile = (a,p) => { if(!a.length)return null; const b=[...a].sort((x,y)=>x-y); const i=(b.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i); return b[lo]+(b[hi]-b[lo])*(i-lo); };
const usable = r => r.metrics?.analysis?.valid && r.metrics.analysis.contractive && !r.metrics.generation?.truncated;
const summarize = a => ({count:a.length,mean:mean(a),median:quantile(a,.5),p90:quantile(a,.9),maximum:a.length?Math.max(...a):null});
const nearest = (record,corpus) => {
  let distance=Infinity,id=null;
  for(const candidate of corpus){const d=descriptorDistance(record,candidate);if(d<distance){distance=d;id=candidate.id;}}
  return {distance:Number.isFinite(distance)?distance:null,id};
};
const compact = r => ({id:r.id,family:r.family,descriptor:r.descriptor,parameters:r.parameters,provenance:r.provenance,
  contractive:r.metrics.analysis.contractive,truncated:r.metrics.generation.truncated,
  grammar:r.metrics.grammar,seed:r.metrics.seed,geometry:r.metrics.geometry});

/**
 * One reproducible equal-evaluation-budget comparison, not a performance theorem.
 * Baseline starts from the identical systematic records, selects parents uniformly
 * from all prior baseline records, and calls the same mutation/evaluation routines.
 * Held-out probes use another PRNG stream and are never used for parent selection.
 * Lower held-out nearest-descriptor distance is better coverage under THIS metric.
 */
export function compareSearch(catalogue, {seed=20261207,budget,probeCount=96,onProgress=()=>{}}={}) {
  const systematic=catalogue.candidates.filter(r=>r.provenance?.stage==='systematic');
  if(!systematic.length)throw new Error('Benchmark requires the systematic starting population');
  const actualOffspring=catalogue.candidates.filter(r=>r.provenance?.stage==='novelty');
  const requested=budget??actualOffspring.length;
  if(!Number.isInteger(requested)||requested<0||requested>10000)throw new Error('Benchmark budget must be an integer from 0 to 10000');
  const n=Math.min(requested,actualOffspring.length);
  const probesRequested=Math.max(1,Math.min(150,Math.floor(probeCount)));
  const evaluation={...catalogue.metadata.evaluation};
  const random=seededRandom(seed),probeSeed=(seed^0x6A09E667)>>>0,probeRng=seededRandom(probeSeed);
  const pool=[...systematic],offspring=[],failures=[];
  for(let i=0;i<n;i++) {
    const parent=pool[Math.floor(random()*pool.length)],id=`BASE-${String(i+1).padStart(4,'0')}`;
    try {
      const record=evaluateConfig(mutate(parent,random,id),evaluation);
      record.provenance={stage:'uniform-parent baseline',evaluation:i+1,parent:parent.id};
      offspring.push(record);pool.push(record);
    } catch(error) { failures.push({id,parent:parent.id,error:error.message}); }
    if(i%25===0||i===n-1)onProgress({stage:'baseline',done:i+1,total:n});
  }
  const probes=[],probeFailures=[];let probeEvaluations=0;
  // Mutation chains of length 1–3 around uniformly selected systematic starts
  // probe the same accessible domain, rather than rewarding arbitrary distances.
  for(let i=0;i<probesRequested;i++) {
    let parent=systematic[Math.floor(probeRng()*systematic.length)];
    const start=parent.id,hops=1+Math.floor(probeRng()*3);
    try {
      for(let h=0;h<hops;h++){
        probeEvaluations++;
        const record=evaluateConfig(mutate(parent,probeRng,`PROBE-${String(i+1).padStart(3,'0')}-${h+1}`),evaluation);
        record.provenance={stage:'held-out probe',start,parent:parent.id,hops};parent=record;
      }
      probes.push(parent);
    } catch(error){probeFailures.push({probe:i+1,start,error:error.message});}
    if(i%25===0||i===probesRequested-1)onProgress({stage:'coverage probes',done:i+1,total:probesRequested});
  }
  const novelSet=[...systematic,...actualOffspring.slice(0,n)].filter(usable),randomSet=pool.filter(usable),startSet=systematic.filter(usable);
  const comparisons=probes.filter(usable).map(record=>({id:record.id,family:record.family,descriptor:record.descriptor,provenance:record.provenance,
    systematic:nearest(record,startSet),novelty:nearest(record,novelSet),random:nearest(record,randomSet)}));
  const distances=key=>comparisons.map(c=>c[key].distance).filter(Number.isFinite);
  const baseCoverage=summarize(distances('systematic')),noveltyCoverage=summarize(distances('novelty')),randomCoverage=summarize(distances('random'));
  const delta=noveltyCoverage.mean!==null&&randomCoverage.mean!==null?randomCoverage.mean-noveltyCoverage.mean:null;
  const relative=delta!==null&&randomCoverage.mean>0?delta/randomCoverage.mean:null;
  const eps=1e-10;
  const outcome=delta===null?'inconclusive':Math.abs(delta)<=eps?'tie under this probe metric':delta>0?'novelty search had lower mean probe distance':'uniform-parent random search had lower mean probe distance';
  return {
    schemaVersion:1,method:'Single-run, equal-offspring-evaluation-budget baseline with independent held-out descriptor probes',
    metadata:{baselineSeed:seed,probeSeed,searchSeed:catalogue.metadata.seed,requestedBudget:requested,offspringEvaluationBudget:n,
      systematicCount:systematic.length,randomEvaluated:offspring.length,randomFailed:failures.length,probeCount:probesRequested,
      probeValidCount:comparisons.length,probeEvaluationBudget:probeEvaluations,evaluation,
      parentSelection:'Uniform among all systematic and previously evaluated baseline offspring',mutation:'Same mutate() function as novelty search',
      heldOutDistribution:'Independent 1–3 step mutation chains from uniform systematic starting configurations',
      comparisonSets:{systematic:startSet.length,novelty:novelSet.length,random:randomSet.length}},
    coverage:{metric:'Mean weighted descriptor distance to nearest valid, contractive, untruncated evaluated configuration; lower is better',
      systematic:baseCoverage,novelty:noveltyCoverage,random:randomCoverage,
      randomMeanMinusNoveltyMean:delta,relativeMeanDistanceReduction:relative,
      noveltyCloserProbeCount:comparisons.filter(c=>c.novelty.distance<c.random.distance-eps).length,
      randomCloserProbeCount:comparisons.filter(c=>c.random.distance<c.novelty.distance-eps).length,
      tieProbeCount:comparisons.filter(c=>Math.abs(c.novelty.distance-c.random.distance)<=eps).length,outcome},
    baselineCandidates:offspring.map(compact),heldOutProbes:comparisons,failures,probeFailures,
    limitations:[
      'A single seeded run is a descriptive comparison, not statistical evidence of universal superiority.',
      'Held-out probes follow the implemented mutation distribution and can miss distant families.',
      'The descriptor metric is designed by this project; its coverage is not mathematical novelty or topological classification.',
      'Both algorithms receive the same systematic starting records, mutation operator, evaluation settings, and offspring evaluation budget; runtime and parent-selection overhead are not equalized.',
      'Candidates whose geometry is capped are excluded from coverage; valid-set counts are reported.',
      'Probe generation is extra diagnostic work, outside both search budgets, and never informs search selection.'
    ]
  };
}
