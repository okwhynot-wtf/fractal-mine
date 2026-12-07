/** Bounded, deterministic v3 construction survey; never rewrites historic runs. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {constructionEntries,createConstruction,constructionFamilies} from '../src/families/experimental-catalogue.js';
import {verifyPortConnections,verifyFamilySymmetry} from '../src/families/symmetry.js';
import {verifyPolyhedralAttachments} from '../src/families/attachment-witness.js';
import {verifyThreading} from '../src/families/threaded-grammar.js';
import {generate,applyAffine,compose,linkingNumber} from '../src/engine/index.js';
import {evaluateMiningConfig,descriptorDistance,miningGeometryKey} from '../src/mine/descriptor.js';
import {mine,MINING_EVALUATION,MINING_SEARCH_VERSION,MINING_DESCRIPTOR_VERSION} from '../src/mine/search.js';
import {previewDataURL} from '../src/mine/variations.js';
import {completePreview} from '../src/mine/complete-preview.js';
import {createRecord,buildShareURL} from '../src/mine/records.js';

const ROOT=fileURLToPath(new URL('../',import.meta.url)),OUT=path.join(ROOT,'public/research/construction-campaign');
export const SOURCE_PATHS=['src/mine/search.js','src/mine/search-v2.js','src/mine/descriptor.js','src/mine/descriptor-model.js','src/mine/descriptor-topology.js','src/mine/provenance.js','src/mine/complete-preview.js','src/mine/variations.js','src/mine/records.js','src/mine/sculpture.js','src/discovery/novelty.js','src/discovery/experiments.js','src/families/catalogue.js','src/families/experimental-catalogue.js','src/families/open-grammar.js','src/families/polyhedral-grammar.js','src/families/threaded-grammar.js','src/families/attachment-witness.js','src/families/symmetry.js','src/families/orbit-compiler.js','src/families/legacy.js','src/families/reference-data.js','src/engine/index.js','src/engine/generate.js','src/engine/math.js','src/engine/seeds.js','src/engine/topology.js','src/engine/analysis.js','src/engine/scaffold.js','scripts/construction-campaign.mjs','package.json','package-lock.json'];
export const SOURCE_HASH_ENCODING='sha256-utf8-lf-v1';
const safe=text=>String(text).replace(/[^a-z0-9-]/gi,'-').toLowerCase();
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hash=value=>createHash('sha256').update(value).digest('hex');
// Match Git's LF checkout/index representation while preserving all other text.
export const canonicalSourceHash=value=>hash(String(value).replace(/\r\n?/g,'\n'));
const bounds={depths:[0,1,2],samples:24,maxCurves:12000,maxPoints:250000,maxNodes:50000,endpointTolerance:1e-8,maxDepthTwoPairs:9};
const designs={
 'woven-edges':[
  ['One-stage diamond',{motif:'diamond',subdivisions:1,stages:1,symmetryOrder:2}],
  ['Three-stage split diamond',{motif:'diamond',subdivisions:3,stages:3,symmetryOrder:3}],
  ['Two-stage braid',{motif:'braid',subdivisions:1,stages:2,symmetryOrder:3}],
  ['Finely divided braid',{motif:'braid',subdivisions:3,stages:3,symmetryOrder:2}],
  ['Three-stage joined tiers',{motif:'double-loop',subdivisions:1,stages:3,symmetryOrder:2}],
  ['Fourfold loop tiers',{motif:'double-loop',subdivisions:2,stages:1,symmetryOrder:4}]
 ],
 'polyhedral-ports':[
  ['Tetrahedral edge sites',{solid:'tetrahedral',attachment:'edge',chamber:'frame',roll:0}],
  ['Nested tetrahedral faces',{solid:'tetrahedral',attachment:'face',chamber:'nested',roll:50}],
  ['Nested octahedral vertices',{solid:'octahedral',attachment:'vertex',chamber:'nested',roll:-35}],
  ['Small octahedral faces',{solid:'octahedral',attachment:'face',chamber:'frame',scale:.18,roll:-65}],
  ['Large nested vertex chambers',{solid:'tetrahedral',attachment:'vertex',chamber:'nested',scale:.42,roll:0}],
  ['Nested octahedral edges',{solid:'octahedral',attachment:'edge',chamber:'nested',scale:.18,roll:65}]
 ],
 'threaded-rings':[
  ['Separated threefold control',{symmetryOrder:'3',threading:'outside',recurrence:'single'}],
  ['Separated three-stage control',{symmetryOrder:'6',threading:'outside',recurrence:'three-stage'}],
  ['Tilted twofold threading',{symmetryOrder:'2',childSize:.75,lean:35,recurrence:'single'}],
  ['Alternating fourfold threading',{symmetryOrder:'4',childSize:.45,lean:-25,recurrence:'alternating'}],
  ['Eightfold stage relay',{symmetryOrder:'8',childSize:.5,lean:20,recurrence:'three-stage'}],
  ['Twelve small meridians',{symmetryOrder:'12',childSize:.3,lean:0,recurrence:'single'}]
 ]
};

/** Endpoint-only graph; crossings inside segments are deliberately not welded. */
export function endpointGraph(curves,{tolerance=1e-8}={}){
  const vertices=[],buckets=new Map(),parents=[],edges=new Set();
  const root=x=>{while(parents[x]!==x){parents[x]=parents[parents[x]];x=parents[x];}return x;};
  const vertex=point=>{
    const cell=point.map(x=>Math.floor(x/tolerance));
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++)for(const i of buckets.get([cell[0]+a,cell[1]+b,cell[2]+c].join(','))??[])if(Math.hypot(...point.map((x,k)=>x-vertices[i][k]))<=tolerance)return i;
    const i=vertices.length;vertices.push(point);parents.push(i);const key=cell.join(',');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(i);return i;
  };
  for(const curve of curves){let previous=null;for(const point of curve.points){const next=vertex(point);if(previous!==null&&next!==previous){edges.add([Math.min(previous,next),Math.max(previous,next)].join(','));parents[root(next)]=root(previous);}previous=next;}}
  const components=new Set(vertices.map((_,i)=>root(i))).size;
  return {vertices:vertices.length,edges:edges.size,components,cycleRank:edges.size-vertices.length+components,tolerance,scope:'Complete finite graph after endpoint welding at the stated tolerance; interior intersections are not noded. These counts are not infinite-attractor Betti numbers.'};
}

function depthTwoThreading(config){
  const byType=new Map(config.components.map(c=>[c.id,{points:c.seed.edges[0].map(i=>c.seed.vertices[i]),closed:true}]));
  const initial=config.initial[0],outer=config.rules.filter(r=>r.from===initial.type),select=items=>[...new Set([0,Math.floor(items.length/2),items.length-1])].map(i=>items[i]);
  const pairs=[];
  for(const first of select(outer))for(const second of select(config.rules.filter(r=>r.from===first.to))){
    const parentMap=compose(initial,first),childMap=compose(parentMap,second),parent={closed:true,points:byType.get(first.to).points.map(p=>applyAffine(parentMap,p))},child={closed:true,points:byType.get(second.to).points.map(p=>applyAffine(childMap,p))};
    const evidence=linkingNumber(parent,child,{tolerance:1e-8,maxSegmentPairs:10000});
    pairs.push({parentAddress:[first.id],childAddress:[first.id,second.id],linkNumber:evidence.value,reliable:evidence.reliable,minimumDistance:evidence.minDistance??evidence.minDistanceLowerBound??null,projectionValues:evidence.projectionValues??[],reason:evidence.reason??null});
  }
  return {pairs,scope:'At most nine complete parent-generation-1 / child-generation-2 polygon pairs, selected evenly across actual addresses. No claim of global descendant separation or complete link classification.'};
}

function evidence(config){
  const levels=bounds.depths.map(depth=>{const drawn=generate(config,{depth,samples:bounds.samples,maxCurves:bounds.maxCurves,maxPoints:bounds.maxPoints,maxNodes:bounds.maxNodes});return {depth,generation:drawn.stats,endpointGraph:drawn.stats.truncated?null:endpointGraph(drawn.curves,{tolerance:bounds.endpointTolerance})};});
  const witness=config.family==='woven-edges'?verifyPortConnections(config):config.family==='polyhedral-ports'?verifyPolyhedralAttachments(config):verifyThreading(config);
  return {levels,witness,...(config.family==='threaded-rings'?{depthTwoThreading:depthTwoThreading(config)}:{})};
}

function compactRecord(record){
  const a=record.metrics.analysis,s=verifyFamilySymmetry(record.config);
  return {descriptor:record.descriptor,descriptorValidity:record.descriptorValidity,evaluation:MINING_EVALUATION,grammar:record.metrics.grammar,generation:record.metrics.generation,contraction:{valid:a.valid,contractive:a.contractive,maximum:a.maxContraction,upper:a.maxContractionUpper,allInvertible:a.allInvertible,scope:a.evidence?.contraction},symmetry:{verified:s.verified,order:s.order,status:s.status,maxResidual:s.maxResidual},noveltyScore:record.noveltyScore??null,provenance:record.provenance??null};
}
const keyCache=new WeakMap();
function keyOf(record){if(!keyCache.has(record))keyCache.set(record,miningGeometryKey(record.config));return keyCache.get(record);}
function nearest(record,reference){const key=keyOf(record),choices=reference.filter(r=>keyOf(r)!==key).map(r=>({id:r.id,distance:descriptorDistance(record,r)})).sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));return {nearest:choices[0]??null,scope:'Distance to another explicit starting/survey recipe under frozen spatial-mining-v2 finite measurements. This is neither a literature search nor proof of geometric inequivalence.'};}

export async function runConstructionCampaign(){
  const sourceHashes={};for(const source of SOURCE_PATHS)sourceHashes[source]=canonicalSourceHash(await fs.readFile(path.join(ROOT,source),'utf8'));
  await fs.mkdir(OUT,{recursive:true});
  const presets=constructionEntries().map(entry=>({...entry,category:'preset'}));
  const variants=Object.entries(designs).flatMap(([family,rows])=>rows.map(([name,parameters],i)=>{const config=createConstruction(family,parameters),id=`SURVEY-V3-${family.toUpperCase()}-${i+1}`;config.id=id;config.name=name;return {id,name,config,category:parameters.threading==='outside'?'unlinked control':'systematic variation'};}));
  const survey=[...presets,...variants],evaluated=survey.map(entry=>evaluateMiningConfig(entry.config,MINING_EVALUATION));
  const options={parents:presets.map(({id,name,config})=>({id,name,config})),archive:{records:evaluated,evaluation:MINING_EVALUATION,cacheTrusted:false},seed:104729,rounds:3,population:12,ruleMode:'explore',familyMode:'preserve',symmetryMode:'prefer'};
  const mined=mine(options),recommended=new Set(mined.candidates.map(record=>record.id));
  const entries=[...survey.map((entry,i)=>({...entry,record:evaluated[i]})),...mined.discoveries.map(record=>({id:record.id,name:record.config.name,config:record.config,record,category:recommended.has(record.id)?'mined recommendation':'other accepted find'}))],rows=[];
  for(const [index,entry] of entries.entries()){
    const filename=safe(entry.id),configFile=`construction-campaign/${filename}.json`,previewFile=`construction-campaign/${filename}.svg`;
    await fs.writeFile(path.join(OUT,filename+'.json'),JSON.stringify(entry.config)+'\n');
    const dataURL=previewDataURL(entry.config);await fs.writeFile(path.join(OUT,filename+'.svg'),decodeURIComponent(dataURL.slice(dataURL.indexOf(',')+1)));
    const preview=completePreview(entry.config,{depth:1,generations:'all',samples:24,maxCurves:600,maxPoints:16000,maxNodes:2000});
    const saved=await createRecord({config:entry.config,name:entry.name,createdAt:'2026-12-07T00:00:00.000Z',tags:['construction campaign v3',entry.config.family],notes:'Numerical construction survey; no historical novelty claim.'});
    let exploreURL=null,shareError=null;try{const absolute=await buildShareURL(saved,'https://okwhynot-wtf.github.io/fractal-mine/');exploreURL='../'+new URL(absolute).hash;}catch(error){shareError=error.message;}
    rows.push({id:entry.id,name:entry.name,category:entry.category,mechanism:entry.config.family,parameters:entry.config.design.parameters,configFile,configSha256:hash(JSON.stringify(entry.config)+'\n'),previewFile,preview:{...preview.preview,generations:'all',scope:'Complete stored polygons at the indicated finite generation(s), projected for comparison. Crossings in this image do not establish contact or linking.'},exploreURL,shareError,measurements:compactRecord(entry.record),comparison:nearest(entry.record,evaluated),evidence:evidence(entry.config)});
    if(index%5===0)process.stdout.write(`Measured ${index+1}/${entries.length} recipes\n`);
  }
  for(const source of SOURCE_PATHS)if(sourceHashes[source]!==canonicalSourceHash(await fs.readFile(path.join(ROOT,source),'utf8')))throw new Error(`Campaign source changed while the evidence was being generated: ${source}. Freeze it and rerun; no new report was committed.`);
  const {parents,archive,...settings}=options;
  const report={schema:'construction-campaign-v1',generatedAt:new Date().toISOString(),searchVersion:MINING_SEARCH_VERSION,evaluatorVersion:MINING_DESCRIPTOR_VERSION,sourceHashEncoding:SOURCE_HASH_ENCODING,sourceHashes,bounds,counts:{presets:presets.length,systematicVariations:variants.length,miningAttempts:36,accepted:mined.discoveries.length,recommended:mined.candidates.length},reproduction:{command:'node scripts/construction-campaign.mjs',settings,parentIds:presets.map(e=>e.id),archiveIds:survey.map(e=>e.id),inputFingerprint:mined.receipt.inputFingerprint,contextFingerprint:mined.metadata.contextFingerprint,note:'Compact audit, not a portable session backup. Recipes are stored once; this versioned runner reconstructs the bounded evaluated reference. The application session format retains complete exact replay receipts.'},mining:{counts:mined.metadata.counts,rejected:mined.metadata.rejected,failures:mined.metadata.failures,familyCoverage:mined.metadata.familyCoverage,mechanismCoverage:mined.metadata.mechanismCoverage,symmetryCoverage:mined.metadata.symmetryCoverage,history:mined.metadata.history,lineage:mined.metadata.lineage,warnings:mined.metadata.warnings},entries:rows,scope:'Finite numerical witnesses and archive-relative descriptor comparisons only. No claim of historical novelty, complete ambient-isotopy classification, infinite-set Betti numbers or global disjointness.'};
  await fs.writeFile(path.join(ROOT,'public/research/construction-campaign.json'),JSON.stringify(report)+'\n');
  await fs.writeFile(path.join(ROOT,'public/research/construction-campaign.html'),html(report));
  await fs.writeFile(path.join(ROOT,'public/research/construction-campaign.md'),markdown(report));
  return report;
}

function card(row){
  const m=row.measurements,w=row.evidence.witness,linked=row.mechanism==='threaded-rings'?`${w.classification}; ${w.coverage.parentChildPairsReliable}/${w.coverage.parentChildPairsTotal} local pairs reliable`:`${w.valid?'verified':'unresolved'} local attachment check`,componentCounts=row.evidence.levels.map(level=>level.endpointGraph?.components??'capped').join(' → ');
  return `<article><img src="${esc(row.previewFile)}" alt="Finite projection of ${esc(row.name)}" loading="lazy"><div class="body"><p class="tag">${esc(row.category)} · ${esc(row.mechanism)}</p><h3>${esc(row.name)}</h3><p>${m.grammar.types} effective types · ${m.grammar.maps} maps · period ${m.grammar.period}<br>${m.symmetry.verified?`Verified ${m.symmetry.order}-action symmetry`:'Symmetry unverified'} · max contraction ${m.contraction.maximum.toFixed(3)}</p><p>${esc(linked)}<br>Finite endpoint components, depth 0 → 1 → 2: ${esc(componentCounts)}</p><p>Nearest survey distance: ${row.comparison.nearest?.distance.toFixed(4)??'n/a'}${m.noveltyScore!==null?` · search novelty ${m.noveltyScore.toFixed(4)}`:''}</p><p class="scope">Complete preview: generations 0–${row.preview.effectiveDepth}. Numerical evidence only.</p><details><summary>Exact parameter choices</summary><pre>${esc(JSON.stringify(row.parameters,null,2))}</pre></details><p>${row.exploreURL?`<a href="${esc(row.exploreURL)}">Explore in 3D ↗</a> · `:''}<a href="${esc(row.configFile)}">Recipe JSON</a></p></div></article>`;
}
function html(report){
  const groups=[['Starting recipes',report.entries.filter(r=>r.category==='preset')],['Systematic variations and controls',report.entries.filter(r=>['systematic variation','unlinked control'].includes(r.category))],['Novelty-search recommendations',report.entries.filter(r=>r.category==='mined recommendation')],['Other accepted search results',report.entries.filter(r=>r.category==='other accepted find')]];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>New construction rules · comparison campaign</title><style>body{margin:0;background:#101716;color:#e9eee9;font:16px/1.5 system-ui,sans-serif}main{max-width:1450px;margin:auto;padding:32px}h1{font-size:clamp(30px,5vw,58px);line-height:1.05;max-width:950px}h2{margin-top:54px}a{color:#f1ce8f}p{max-width:950px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}article{background:#18221f;border:1px solid #34443a;border-radius:14px;overflow:hidden}article img{width:100%;height:220px;background:#0e1412;object-fit:contain}.body{padding:20px}.tag,.scope{font-size:12px;color:#b4c1b5}.tag{text-transform:uppercase;letter-spacing:.06em}h3{font-size:22px;line-height:1.15;margin:8px 0 18px}pre{white-space:pre-wrap;font-size:12px}article p{font-size:14px}.notice{border-left:3px solid #dcbd7c;padding-left:18px;color:#c6d0c6}</style></head><body><main><p><a href="../">← Fractal Mine</a> · <a href="construction-campaign.json">Full numerical evidence</a> · <a href="construction-campaign.md">Research notes</a></p><h1>Three new ways for recursive structures to grow</h1><p>Compare subdivided edge replacements, polyhedral attachment arrangements and rings threaded by their descendants. Nine starting recipes and eighteen systematic variations feed a 36-attempt novelty search. These are experimental combinations of established mathematical ingredients.</p><p class="notice">The drawings are complete finite previews, not pictures of the infinite topology. Symmetry and contacts are numerical checks. Endpoint component counts do not weld crossings inside edges. Threading evidence covers local pairs and selected depth-two pairs, not global separation. Scores describe differences within this survey and do not establish historical novelty.</p><p>${report.counts.accepted} accepted search variations; ${report.mining.lineage.filter(r=>r.mutation==='registered-mechanism-switch'&&!r.rejected).length} accepted mechanism switches; ${report.mining.lineage.filter(r=>r.structuralChanges?.length&&!r.rejected).length} accepted discrete rule changes. No complexity objective or additional score for symmetry.</p>${groups.map(([title,rows])=>`<section><h2>${title}</h2><div class="grid">${rows.map(card).join('')}</div></section>`).join('')}<p class="scope">Generated ${esc(report.generatedAt)} · ${esc(report.searchVersion)} · ${esc(report.evaluatorVersion)}. Recipes and source hashes accompany this report.</p></main></body></html>\n`;
}
function rawMarkdown(report){
  const base=report.entries.filter(r=>!r.category.includes('mined')&&r.category!=='other accepted find'),threaded=base.filter(r=>r.mechanism==='threaded-rings'),joined=base.filter(r=>r.mechanism!=='threaded-rings');
  return `# Construction-rule campaign\n\n[Open the visual comparison sheet](construction-campaign.html). [Inspect the complete numerical evidence](construction-campaign.json).\n\nThe survey records nine public presets, eighteen deliberate parameter variations and a bounded 36-attempt novelty search. All explicit seed graphs and affine maps are saved as individual recipe JSON files. This report adds construction mechanisms; it does not claim mathematical novelty. The existing evaluator remains ${report.evaluatorVersion}.\n\n## What changed structurally\n\n- **Woven edges:** real edge subdivision changes the number and placement of replacement maps. One, two and three distinct types can follow a directed stage cycle. Children align their ports with each stored subdivided edge.\n- **Polyhedral chambers:** tetrahedral or octahedral rotations act on vertex, edge-centre or face-centre attachment sites. Retained connected frames and optional nested frames are part of the defining condensation equation.\n- **Threaded rings:** the seed is one closed polygon per type. Linking is generated between successive generations by meridian placements, rather than being inserted as a linked-pair seed. An explicitly separated outside-placement mode is the control.\n\nThese use established graph-directed IFS, spatial-graph substitution, polyhedral symmetry and Hopf-link ingredients. See the [earlier literature review](research-report.md) for the research context; absence of an identified equivalent is not evidence of priority.\n\n## Finite cross-scale evidence\n\nThe full stored polygon graphs were generated at depths 0, 1 and 2 with budgets of ${bounds.maxCurves} paths, ${bounds.maxPoints} points and ${bounds.maxNodes} addressed nodes per level. The report marks any cap explicitly. Endpoint welding uses tolerance ${bounds.endpointTolerance}; interior edge crossings are not welded. ${joined.filter(r=>r.evidence.levels.every(level=>level.endpointGraph?.components===1)).length}/${joined.length} non-threaded survey recipes have one endpoint-connected component at every inspected level. This is a numerical finite-graph observation, not an exact connected-attractor proof.\n\nAll symmetric chamber survey recipes also have independently checked child-vertex/parent-vertex identities. Unrestricted mined variations may deliberately break these attachments; their failed witnesses remain explicit in the evidence. Woven replacement witnesses check every stored edge is covered by the appropriate child port image. For exact ideal equations, these identities support an induction on connected finite approximants; the report's rounded coefficients remain floating-point witnesses.\n\nFor threaded recipes, every local parent/child pair is independently tested when within the verifier budget, and up to nine actual generation-one/generation-two pairs are checked after composing their address maps. ${threaded.filter(r=>r.evidence.witness.threaded).length} survey recipes pass the local threaded-pair check; ${threaded.filter(r=>r.evidence.witness.classification==='separated-unlinked').length} are independently verified separated controls. Inspect reliable flags, pair counts and sibling-clearance coverage. Nonzero linking of a particular disjoint pair does not establish global disjointness from other branches, limit-set homology or higher-order linking. Invertible affine maps preserve the local linking relation up to orientation, conditional on the checked ideal pair; the finite calculations here do not establish a globally embedded infinite link.\n\n## Search results and limits\n\nThe search uses seed 104729, three rounds of twelve attempts and ruleMode=explore. It accepted ${report.counts.accepted} variations and recommends ${report.counts.recommended}. ${report.mining.lineage.filter(r=>r.mutation==='registered-mechanism-switch'&&!r.rejected).length} accepted results switch registered mechanisms; ${report.mining.lineage.filter(r=>r.structuralChanges?.length&&!r.rejected).length} make an explicit discrete rule change. All acceptance/rejection counts and lineage are recorded, including unsuccessful switches. Selection uses descriptor novelty tournaments and measured diversity; it does not reward sheer map count, symmetry or visual complexity.\n\nMechanism switches are a seeded 25% choice only for validated v3 recipes when the user opts in. A destination control is changed in the same attempt to avoid merely rediscovering its default preset. Within a mechanism, a declared structural control receives first priority in 60% of mutation attempts. The independent Prefer symmetry branch remains a seeded 90% choice. These are mutation probabilities, not guaranteed accepted proportions.\n\nThe twelve recommendations represent source families and successful mechanisms where possible. They are a visual inspection set, not a mathematical novelty shortlist. Nearest-survey distances compare finite descriptors against the 27 explicit starting/survey recipes, not against all known mathematics. The linking witnesses are separate evidence and do not silently change the frozen descriptor or its scores.\n\n## Reproduction\n\nRun \`node scripts/construction-campaign.mjs\`. The JSON includes source hashes, exact evaluation settings, parent/archive identifiers, search input/context fingerprints, and individual recipe file hashes. This compact report is not the application's portable session bundle: it avoids duplicating full records, checkpoints and receipts. Existing v2 receipts still dispatch to the frozen search-v2.js implementation. New runs record ${report.searchVersion} receipts with explicit ruleMode.\n`;
}

function markdown(report){return rawMarkdown(report)+'\nSource hashes use SHA-256 of UTF-8 text after normalizing CRLF or lone CR line endings to LF (sha256-utf8-lf-v1). No other whitespace or byte-order mark is removed. The manifest covers the catalogue dispatcher, compiler/evaluator helpers, and dependency lockfiles. Individual recipe hashes remain checks of the exact saved file bytes.\n';}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const report=await runConstructionCampaign();console.log(JSON.stringify({counts:report.counts,failures:report.mining.failures,output:'public/research/construction-campaign.html'}));}
