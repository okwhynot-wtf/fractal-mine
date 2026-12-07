import './style.css';
import './viewer-fullscreen.css';
import {ViewNavigation} from './view-navigation.js';
import {ViewerFullscreen} from './viewer-fullscreen.js';
import { LoopViewer, palette } from './viewer.js';
import { experiments, makeExperiment } from './discovery/experiments.js';

const $=s=>document.querySelector(s);
const assetURL=path=>new URL(path.replace(/^\/?(public\/)?/,''),new URL('.',location.href)).href;
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>structuredClone(o);
const fmt=(v,d=3)=>v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v).toFixed(d):'—';
const icon='<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><ellipse cx="20" cy="20" rx="15" ry="7" transform="rotate(-38 20 20)"/><ellipse cx="20" cy="20" rx="15" ry="7" transform="rotate(38 20 20)"/></svg>';
let catalogue, viewer, active, config, geometry, analysis, fullscreen;
let requestId=0, selectedComponents=null, selectedPaths=null, modified=false, debounce, thicknessTimer;
let saved=[];try{saved=JSON.parse(localStorage.getItem('loop-lab-saved-v1')||'[]');if(!Array.isArray(saved))saved=[];}catch{}
let liveArchive=[];try{liveArchive=JSON.parse(localStorage.getItem('loop-lab-search-archive-v2')||'[]');if(!Array.isArray(liveArchive))liveArchive=[];}catch{}
const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
const searchWorker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
const pending=new Map();
worker.onmessage=searchWorker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;if(data.progress){const progress=data.progress;const message=progress.stage==='systematic'?`Systematic survey: ${progress.done} / ${progress.total}`:`Novelty generation ${progress.round} / ${progress.total} · archive ${progress.archiveSize}`;if($('#search-progress'))$('#search-progress').textContent=message;$('#search-status').textContent=message;return;}pending.delete(data.id);data.error?p.reject(new Error(data.error)):p.resolve(data.result);};
worker.onerror=e=>{for(const p of pending.values())p.reject(new Error(e.message||'Worker failed'));pending.clear();toast('The geometry worker could not run. Reload to retry.','error');};
searchWorker.onerror=worker.onerror;
function compute(type,config,options){return new Promise((resolve,reject)=>{const id=++requestId;pending.set(id,{resolve,reject});(type==='search'?searchWorker:worker).postMessage({id,type,config,options});});}

$('#app').innerHTML=`
<header class="topbar">
  <a class="brand" href="#explore" aria-label="Loop Lab home">${icon}<span>LOOP LAB<small>Recursive spatial discovery</small></span></a>
  <nav aria-label="Main navigation"><button class="nav active" data-view="explore">Explore</button><button class="nav" data-view="catalogue">Catalogue <span id="catalogue-count">20</span></button><button class="nav" data-view="research">Research</button></nav>
  <div class="header-end"><span class="edition">RESEARCH EDITION <b>01</b></span><button id="save" class="button small">Save configuration</button></div>
</header>
<main id="explore" class="workspace view">
  <aside class="left-panel panel">
    <div class="section-label">CONSTRUCTION FAMILIES <span id="family-count">12</span></div>
    <p class="intro">Simple rules.<br><em>Unexpected structures.</em></p>
    <label class="field">Experiment<select id="family"></select></label>
    <p id="family-description" class="muted description"></p>
    <div class="section-heading"><h2>Field notes</h2><span id="candidate-number"></span></div>
    <div id="candidate-list" class="candidate-list"></div>
    <button id="new-variation" class="button full">Explore a variation</button>
    <div class="divider"></div>
    <div class="section-heading"><h2>Discovery engine</h2><span class="badge">k-NN</span></div>
    <p class="muted">Search for structural differences across the archive: rule graphs, seed topology, spatial occupancy and scale.</p>
    <button id="novelty-search" class="button accent full">Run novelty search</button>
    <p class="tiny" id="search-status">Deterministic seed · archive-based novelty</p>
    <div class="divider"></div>
    <button id="saved-button" class="text-button">My saved configurations <span id="saved-count">${saved.length}</span></button>
    <button id="import-button" class="text-button">Import configuration JSON</button><input type="file" id="import-file" accept=".json,application/json" hidden />
  </aside>
  <section class="stage" aria-label="3D exploration">
    <div class="stage-heading"><div><span class="eyebrow" id="candidate-id">LOADING THE ARCHIVE</span><h1 id="candidate-title">Recursive spatial loops</h1><p id="candidate-subtitle">A laboratory for mathematical possibility.</p></div><span class="status-tag" id="mode-tag">Retained seed</span></div>
    <div id="viewport"></div>
    <div class="stage-tools"><button id="fit" title="Fit structure to view" aria-label="Fit structure to view">Fit</button><button id="front" title="Front view">Front</button><button id="top" title="Top view">Top</button><span></span><button id="rotate" aria-pressed="false">Orbit</button><button id="axes" aria-pressed="false">Axes</button><button id="export-image">Export PNG</button><button id="fullscreen-view" aria-label="Open fullscreen viewer" aria-pressed="false">Fullscreen ↗</button></div>
    <div class="stage-bottom"><div class="legend" id="generation-legend"></div><div class="mouse-help">Drag to orbit <span>·</span> Scroll to zoom <span>·</span> Right-drag to pan</div></div>
    <div class="stage-loading" id="loading"><span class="spinner"></span><span>Constructing geometry</span></div>
    <div class="depth-strip"><div class="depth-title"><span>RECURSION DEPTH</span><strong id="depth-value">3</strong></div><input type="range" id="depth" min="0" max="5" step="1" value="3" aria-label="Recursion depth" /><div class="depth-ticks"><span>Seed</span><span>Five levels</span></div><label class="generation-select"><span>Show</span><select id="generations"><option value="all">All generations</option><option value="last">Final generation</option><option value="0">Seed only</option><option value="1">Generation 1</option><option value="2">Generation 2</option><option value="3">Generation 3</option><option value="4">Generation 4</option><option value="5">Generation 5</option></select></label></div>
  </section>
  <aside class="right-panel panel">
    <div class="inspector-tabs"><button class="active" data-inspector="parameters">Parameters</button><button data-inspector="evidence">Evidence</button><button data-inspector="rules">Rules</button></div>
    <div id="parameters" class="inspector-page">
      <div class="section-label">SEED & RECURSION</div>
      <label class="field">Seed geometry<select id="seed-type"><option value="circle">Circular loops</option><option value="ellipse">Elliptical loops</option><option value="polygon">Polygonal loops</option><option value="spline">Spline loops</option><option value="torus-knot">Torus knots</option></select></label>
      <label class="field">Construction semantics<select id="construction-mode"><option value="condensation">Retain seed at every scale</option><option value="replacement">Replace with child copies</option></select></label>
      <p class="tiny" id="semantic-note">The compact retained-seed set contains its original loops. The homogeneous replacement attractor can have different topology.</p>
      <div class="slider-field"><label for="scale">Contraction scale <output id="scale-value">0.43</output></label><input id="scale" type="range" min=".15" max=".72" step=".01" value=".43" /></div>
      <div class="slider-field"><label for="twist">Rotation / twist <output id="twist-value">34°</output></label><input id="twist" type="range" min="-180" max="180" step="1" value="34" /></div>
      <div class="slider-field"><label for="offset">Spatial offset <output id="offset-value">0.72</output></label><input id="offset" type="range" min="0" max="1.5" step=".01" value=".72" /></div>
      <div class="slider-field"><label for="count">Rotational order / count <output id="count-value">3</output></label><input id="count" type="range" min="2" max="12" step="1" value="3" /></div>
      <div class="slider-field"><label for="anisotropy">Anisotropy <output id="anisotropy-value">0.00</output></label><input id="anisotropy" type="range" min="0" max=".65" step=".01" value="0" /></div>
      <p class="tiny" id="parameter-note">Changing these controls rebuilds this experiment family. Edit Rules for arbitrary matrices, custom curves or individual component changes.</p>
      <div class="divider"></div><div class="section-label">DISPLAY</div>
      <div class="two-fields"><label class="field">Geometry<select id="render-mode"><option value="solid">Solid tubes</option><option value="wireframe">Wireframe</option></select></label><label class="field">Colour by<select id="color-by"><option value="generation">Generation</option><option value="component">Component</option><option value="uniform">Uniform gold</option></select></label></div>
      <div class="slider-field"><label for="thickness">Tube radius <output id="thickness-value">0.012</output></label><input id="thickness" type="range" min=".002" max=".035" step=".001" value=".012" /></div>
      <div class="section-label">ISOLATE COMPONENTS</div><div id="components" class="component-list"></div>
    </div>
    <div id="evidence" class="inspector-page" hidden>
      <div class="section-label">MATHEMATICAL STATUS</div><div id="evidence-content"></div>
      <button id="analyze-finite" class="button full">Inspect finite geometry</button><p class="tiny">A bounded depth-2 polygonal sample. Tube thickness does not define curve intersections.</p><div id="finite-results"></div>
    </div>
    <div id="rules" class="inspector-page" hidden><div class="section-label">GENERATING SYSTEM</div><p class="muted">A directed rule maps a child type into its parent’s coordinates: <span class="math">x ↦ Ax + t</span>.</p><div id="rules-content"></div><button id="edit-json" class="button full">Edit full configuration</button><button id="export-config" class="text-button">Download configuration JSON</button></div>
  </aside>
</main>
<section id="catalogue" class="page view" hidden><div class="page-heading"><div><span class="eyebrow">THE DISCOVERY ARCHIVE</span><h1>Families, not just forms.</h1><p>Twenty starting points selected for structural diversity. Each is a reproducible experiment, not a claim of mathematical novelty.</p></div><button id="download-catalogue" class="button">Download catalogue</button></div><div class="catalogue-toolbar"><label>Family <select id="catalogue-family"><option value="all">All families</option></select></label><label>Rank by <select id="catalogue-sort"><option value="shortlist">Curated order</option><option value="novelty">Archive novelty</option><option value="topologicalComplexity">Seed / graph complexity</option><option value="geometricComplexity">Geometric complexity</option><option value="symmetry">Declared symmetry</option><option value="visualDistinctiveness">Geometric distinctiveness</option></select></label><span id="catalogue-summary"></span></div><div id="catalogue-grid" class="catalogue-grid"></div></section>
<section id="research" class="page view" hidden><div class="page-heading"><div><span class="eyebrow">MATHEMATICS BEFORE APPEARANCE</span><h1>What survives the limit?</h1><p>Reconstructing the references, defining the search space, and separating evidence from conjecture.</p></div></div><div class="research-grid"><article class="research-feature"><span class="badge">THE CENTRAL DISTINCTION</span><h2>A closed approximation is not a proof of a closed limit curve.</h2><p>Contractive maps guarantee a unique compact attractor. They do not guarantee that a loop-shaped seed remains in it. Endpoint alignment, seed inclusion, and connectivity require their own arguments.</p><div class="equation">Kᵢ = Cᵢ ∪ ⋃ fₑ(Kⱼ)</div><p>In retained-seed mode, Cᵢ is kept at every scale. In replacement mode, Cᵢ is omitted. These are different mathematical constructions.</p><a href="https://okwhynot-wtf.github.io/upright-loops/" target="_blank" rel="noreferrer">Upright Loops reference</a><a href="https://okwhynot-wtf.github.io/rotational-seed-fractals/" target="_blank" rel="noreferrer">Rotational seed reference</a></article><div class="research-notes"><article><span class="section-label">01 / RECONSTRUCTION</span><h2>Read the rules behind the image</h2><p>Source-level reconstruction of the supplied examples, with affine maps, scale factors, topology and limitations.</p><button class="text-button" id="open-research">Open research report</button></article><article><span class="section-label">02 / STRUCTURAL NOVELTY</span><h2>Difference is the search signal</h2><p>Nearest-neighbour distance in a fixed descriptor space rewards candidates unlike the archive. Diversity of grammar, seed topology and spatial distribution matters alongside geometry.</p><button class="text-button" id="open-discovery">Open discovery report</button></article><article><span class="section-label">03 / REPRODUCIBILITY</span><h2>Every family has a recipe</h2><p>Save the exact components, row-major affine matrices, translations and recursion semantics. Finite measurements and limiting-set statements are recorded separately.</p><button class="text-button" id="open-api">Read the engine API</button></article></div></div><div class="research-bottom"><h2>Evidence language</h2><div><p><b>Established by the model</b> Contractivity, compactness, finite closure, and explicit seed retention when their assumptions hold.</p><p><b>Numerical evidence</b> Polygonal intersection tests, linking estimates, occupancy descriptors and dimension estimates.</p><p><b>Open question</b> Infinite topology, equivalence to prior work and mathematical novelty without further proof.</p></div></div></section>
<footer class="statusbar"><span><i></i><span id="geometry-status">Initialising the laboratory</span></span><span id="performance-status">AFFINE SYSTEMS / ℝ³</span><span class="footer-note">Finite geometry · limit claims require evidence</span></footer>
<dialog id="modal"><div class="modal-heading"><h2 id="modal-title"></h2><button id="modal-close" aria-label="Close dialog">✕</button></div><div id="modal-content"></div></dialog><div id="toast" role="status" aria-live="polite"></div>`;

function toast(message,type='info'){const el=$('#toast');el.textContent=message;el.dataset.type=type;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),6000);}
$('.research-feature').insertAdjacentHTML('beforeend',`<div class="divider"></div><div class="section-label">LOAD A RECONSTRUCTED BASELINE</div><div class="reference-buttons"><button class="button small" data-reference="reference-upright-loops">Upright Loops · 16 maps</button><button class="button small" data-reference="reference-three-rings">Three Rings · 117 maps</button><button class="button small" data-reference="reference-open-counterflow">Open Counterflow · 29 maps</button><button class="button small" data-reference="reference-nested-infinities">Nested Infinities · mutual types</button></div><p class="tiny">Open Counterflow is a public comparison recipe. The exact Gold video recipe was not available and has not been substituted silently.</p>`);
document.querySelectorAll('[data-reference]').forEach(button=>button.onclick=async()=>{try{const response=await fetch(assetURL(`research/reference-configs/${button.dataset.reference}.json`));if(!response.ok)throw new Error('Reference configuration unavailable');const cfg=await response.json();$('#generations').value='last';await selectCandidate({id:cfg.id,name:cfg.name,config:cfg,depth:cfg.depth,verifiedReference:true});changeView('explore');}catch(e){toast(e.message,'error');}});
$('#saved-button').insertAdjacentHTML('afterend',`<button id="local-archive" class="text-button">Local search archive <span id="local-archive-count">${liveArchive.length}</span></button>`);
$('#seed-type').insertAdjacentHTML('beforeend','<option value="graph">Spatial graph with junctions</option>');
$('#seed-type').parentElement.insertAdjacentHTML('afterend','<p id="seed-summary" class="tiny"></p>');
$('.catalogue-toolbar').insertAdjacentHTML('afterbegin','<label>Show <select id="catalogue-scope"><option value="shortlist">Twenty shortlisted</option><option value="archive">Novelty archive</option><option value="all">All evaluated candidates</option></select></label>');
$('#catalogue-grid').insertAdjacentHTML('afterend','<button id="catalogue-more" class="button" hidden>Show more candidates</button>');
$('#open-discovery').insertAdjacentHTML('afterend','<br><button id="open-assessments" class="text-button">Read the twenty novelty assessments</button>');
$('#open-assessments').onclick=()=>openReport('/research/novelty-assessment.md','Candidate novelty and mathematical findings');
let catalogueLimit=40;
$('#catalogue-scope').onchange=()=>{catalogueLimit=40;renderCatalogue();};$('#catalogue-more').onclick=()=>{catalogueLimit+=40;renderCatalogue();};
$('#local-archive').onclick=()=>{showModal('Local search archive',liveArchive.length?`<p>Selected discoveries from completed searches are retained in this browser. Their novelty was evaluated against the archive available in that run.</p><div class="search-results">${liveArchive.map((c,i)=>`<button data-archived="${i}"><b>${escapeHTML(c.name)}</b><span>${escapeHTML(c.id)} · novelty ${fmt(c.noveltyScore,3)}</span></button>`).join('')}</div><button id="export-local-archive" class="button">Export local archive</button>`:'<p>Run a novelty search to populate this archive. Selected configurations are saved here automatically.</p>');$('#modal-content').querySelectorAll('[data-archived]').forEach(b=>b.onclick=()=>{$('#modal').close();selectCandidate(liveArchive[+b.dataset.archived]);});if($('#export-local-archive'))$('#export-local-archive').onclick=()=>download(liveArchive,'loop-lab-local-archive.json');};
function showModal(title,content){$('#modal-title').textContent=title;$('#modal-content').innerHTML=content;$('#modal').showModal();}
$('#modal-close').onclick=()=>$('#modal').close();$('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))$('#modal').close();});
function download(data,name,mime='application/json'){const blob=new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type:mime});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
const navigation=new ViewNavigation({views:['explore','catalogue','research'],initialView:'explore',beforeChange(){fullscreen?.exit();},show(view){document.querySelectorAll('.view').forEach(e=>e.hidden=e.id!==view);document.querySelectorAll('[data-view]').forEach(e=>e.classList.toggle('active',e.dataset.view===view));if(view==='catalogue')renderCatalogue();if(view==='explore')viewer?.resize();}});
function changeView(view){navigation.go(view);}
document.querySelectorAll('[data-view]').forEach(e=>e.onclick=()=>changeView(e.dataset.view));
$('.brand').onclick=e=>{e.preventDefault();changeView('explore');};
document.querySelectorAll('[data-inspector]').forEach(e=>e.onclick=()=>{document.querySelectorAll('.inspector-page').forEach(p=>p.hidden=p.id!==e.dataset.inspector);document.querySelectorAll('[data-inspector]').forEach(p=>p.classList.toggle('active',p===e));});

function allCandidates(){return catalogue?.candidates||[];}
function shortlist(){const ids=catalogue?.shortlist||[];return ids.map(id=>typeof id==='string'?allCandidates().find(c=>c.id===id):id).filter(Boolean);}
function familyId(c){return typeof c.family==='object'?c.family.id:c.family;}
function familyName(id){return (catalogue?.families||experiments).find(e=>e.id===id)?.name||id||'Custom construction';}
function previewUrl(c){return c.preview?assetURL(c.preview):null;}
function renderCandidateList(){
  const family=$('#family').value;let candidates=allCandidates().filter(c=>familyId(c)===family);const preferred=shortlist().filter(c=>familyId(c)===family);const ordered=[...preferred,...candidates.filter(c=>!preferred.some(p=>p.id===c.id))].slice(0,5);
  $('#candidate-number').textContent=`${candidates.length} trials`;
  $('#candidate-list').innerHTML=ordered.map(c=>`<button class="candidate-card ${active?.id===c.id?'selected':''}" data-candidate="${escapeHTML(c.id)}"><span class="mini-art">${previewUrl(c)?`<img src="${escapeHTML(previewUrl(c))}" alt="" loading="lazy"/>`:icon}</span><span><b>${escapeHTML(c.name)}</b><small>${escapeHTML(c.id)}</small></span>${preferred.includes(c)?'<i title="Shortlisted">◇</i>':''}</button>`).join('')||'<p class="muted">Choose this family to start a new configuration.</p>';
  $('#candidate-list').querySelectorAll('[data-candidate]').forEach(el=>el.onclick=()=>selectCandidate(allCandidates().find(c=>c.id===el.dataset.candidate)));
}
function updateKnobs(params={}){
  const defaults={scale:.43,twist:.6,offset:.72,count:3,anisotropy:0,seedType:'circle',...params};
  for(const id of ['scale','offset','count','anisotropy'])$('#'+id).value=defaults[id];
  $('#twist').value=Math.round(defaults.twist*180/Math.PI);$('#seed-type').value=defaults.seedType;
  updateOutputs();
}
function updateOutputs(){for(const id of ['scale','offset','anisotropy'])$('#'+id+'-value').textContent=fmt(+$('#'+id).value,2);$('#twist-value').textContent=$('#twist').value+'°';$('#count-value').textContent=$('#count').value;$('#depth-value').textContent=$('#depth').value;$('#thickness-value').textContent=fmt(+$('#thickness').value,3);}
function params(){return{scale:+$('#scale').value,twist:+$('#twist').value*Math.PI/180,offset:+$('#offset').value,count:+$('#count').value,anisotropy:+$('#anisotropy').value,seedType:$('#seed-type').value};}
async function selectCandidate(candidate){
  if(!candidate)return;active=candidate;modified=false;
  try{
    config=clone(candidate.config||await(await fetch(assetURL(candidate.configuration))).json());
    config.constructionMode=config.constructionMode??config.mode??'replacement';
    if(config.reference&&!candidate.verifiedReference){config.derivedFrom=config.id;config.reference=false;}
    const family=familyId(candidate);if([...$('#family').options].some(e=>e.value===family))$('#family').value=family;
    updateKnobs(candidate.parameters||config.parameters||{});
    $('#depth').value=Math.min(5,candidate.recursionDepth??candidate.depth??config.depth??3);
    $('#construction-mode').value=config.constructionMode;$('#generations').value=config.constructionMode==='replacement'?'last':'all';selectedComponents=null;selectedPaths=null;
    $('#finite-results').innerHTML='';renderCandidateList();renderHeading();await rebuild(true);
  }catch(e){toast(e.message,'error');}
}
function renderHeading(){
  $('#candidate-id').textContent=active?.id||'CUSTOM EXPERIMENT';$('#candidate-title').textContent=(active?.name||config?.name||familyName($('#family').value))+(modified?' · variation':'');
  $('#candidate-subtitle').textContent=config.reference?'Exact source reconstruction · known baseline':familyName($('#family').value);
  const family=experiments.find(e=>e.id===$('#family').value);$('#family-description').textContent=config.reference?'A reconstructed reference system. Select a family below to return to the discovery experiments.':config.exactScaffold&&!config.scaffoldConstraintsBroken?'Each graph edge receives a copy of the whole graph, with matching endpoints. Inspect the connectivity argument in Evidence.':config.grammarMutated?'A graph-mutated descendant of this family. Its explicit rules are available in the Rules tab.':family?.description||'An editable graph-directed affine construction.';
  $('#mode-tag').textContent=config.constructionMode==='replacement'?'Replacement':'Retained seed';
  $('#seed-summary').textContent='Actual seed types: '+[...new Set(config.components.map(c=>c.seed.type||'circle'))].join(', ')+'.';
  $('#semantic-note').textContent=config.constructionMode==='replacement'?'Finite curves here approximate a homogeneous attractor. Their closure does not prove loops survive in the limit.':'The compact retained-seed set contains its original curves. Linking of an embedded seed does not classify the whole limit set.';
  const reference=!!config.reference||!!config.grammarMutated||!!config.exactScaffold||!!config.manuallyEdited||!config.parameters;
  for(const id of ['scale','twist','offset','count','anisotropy','seed-type','new-variation'])$('#'+id).disabled=reference;
  if(!reference){
    const current=$('#family').value;
    $('#count').disabled=!['pentagonal','screw','shared-vertex','broken-symmetry'].includes(current);
    $('#seed-type').disabled=['shared-vertex','disjoint-nesting','linked-pair-inside'].includes(current);
    $('#anisotropy').disabled=current!=='broken-symmetry';
    $('#offset').disabled=['shared-vertex','disjoint-nesting'].includes(current);
  }
  $('#parameter-note').textContent=reference?'These explicit rule matrices are preserved. Use Edit full configuration to create a variation, or select another family to rebuild its parameter recipe.':"Changing enabled controls rebuilds this experiment family. Rules accepts arbitrary matrices, sampled curves and component-specific changes.";
}
let generationRequest=0;
async function rebuild(fit=false){
  if(!config)return;const ticket=++generationRequest;$('#loading').classList.add('visible');updateOutputs();config.depth=+$('#depth').value;
  $('#finite-results').innerHTML='';
  for(const option of $('#generations').options)option.disabled=!['all','last'].includes(option.value)&&+option.value>config.depth;
  if(!['all','last'].includes($('#generations').value)&&+$('#generations').value>config.depth)$('#generations').value='last';
  try{
    const graphs=config.components.every(c=>c.seed.type==='graph');
    const gen=$('#generations').value;const result=await compute('generate',config,{depth:config.depth,generations:gen==='all'||gen==='last'?gen:[+gen],maxCurves:graphs?100000:4500,maxPoints:graphs?500000:260000,samples:48});
    if(ticket!==generationRequest)return;geometry=result;analysis=result.analysis;renderGeometry();if(fit)viewer.fit();renderEvidence();renderRules();renderComponents();
    const pts=result.curves.reduce((n,c)=>n+c.points.length,0);const visible=result.curves.filter(c=>(!selectedComponents||selectedComponents.has(c.component))&&(!selectedPaths||selectedPaths.has(`${c.component}:${c.pathIndex}`))).length;$('#geometry-status').textContent=`${visible.toLocaleString()}${selectedComponents||selectedPaths?' / '+result.curves.length.toLocaleString():''} curves · ${pts.toLocaleString()} vertices · depth ${config.depth}`;
    $('#performance-status').textContent=result.stats?.truncated?'DISPLAY BUDGET REACHED · PARTIAL GEOMETRY':'FINITE APPROXIMATION / ℝ³';
    if(result.stats?.truncated)toast('Display budget reached. Reduce depth or isolate a smaller system to inspect the full generation.');
  }catch(e){if(ticket===generationRequest)toast(e.message,'error');}finally{if(ticket===generationRequest)$('#loading').classList.remove('visible');}
}
function renderGeometry(){
  if(!geometry)return;
  const colorBy=$('#color-by').value,pointCount=geometry.stats?.pointCount??geometry.curves.reduce((n,c)=>n+c.points.length,0);
  if($('#render-mode').value==='solid'&&pointCount>180000){$('#render-mode').value='wireframe';toast('Using wireframe for this large display. Reduce depth to return to solid tubes.');}
  const visible=viewer.setCurves(geometry.curves,{mode:$('#render-mode').value,colorBy,thickness:+$('#thickness').value,components:selectedComponents,paths:selectedPaths});
  let entries;
  if(colorBy==='generation')entries=[...new Set(geometry.curves.map(c=>c.generation))].sort((a,b)=>a-b).map(i=>({index:i,label:i===0?'Seed':'Gen '+i}));
  else if(colorBy==='component')entries=[...new Set(geometry.curves.map(c=>c.component))].map((id,i)=>({index:i,label:config.components.find(c=>c.id===id)?.label||id}));
  else entries=[{index:0,label:'Uniform gold'}];
  $('#generation-legend').innerHTML=entries.map(e=>`<span><i style="background:${palette[e.index%palette.length]}"></i>${escapeHTML(e.label)}</span>`).join('');
  if(selectedComponents||selectedPaths)$('#geometry-status').textContent=`${visible.visibleCurves.toLocaleString()} / ${geometry.curves.length.toLocaleString()} curves visible · depth ${config.depth}`;
}
function renderComponents(){
  const ids=[...new Set(geometry.curves.map(c=>c.component))];
  $('#components').innerHTML=ids.map(id=>{
    const paths=[...new Map(geometry.curves.filter(c=>c.component===id).map(c=>[c.pathIndex,c])).values()];
    return `<div><label><input type="checkbox" data-type value="${escapeHTML(id)}" ${!selectedComponents||selectedComponents.has(id)?'checked':''}/><span>${escapeHTML(config.components.find(c=>c.id===id)?.label||id)}</span></label>${paths.length>1&&paths.length<=12?`<div class="path-options">${paths.map(c=>`<label><input type="checkbox" data-path value="${escapeHTML(`${id}:${c.pathIndex}`)}" ${!selectedPaths||selectedPaths.has(`${id}:${c.pathIndex}`)?'checked':''}/><span>${escapeHTML(c.label||'Path '+c.pathIndex)}</span></label>`).join('')}</div>`:''}</div>`;
  }).join('');
  $('#components').querySelectorAll('[data-type]').forEach(el=>el.onchange=()=>{selectedComponents=new Set([...$('#components').querySelectorAll('[data-type]:checked')].map(c=>c.value));renderGeometry();});
  $('#components').querySelectorAll('[data-path]').forEach(el=>el.onchange=()=>{const unchecked=new Set([...$('#components').querySelectorAll('[data-path]:not(:checked)')].map(c=>c.value));selectedPaths=new Set(geometry.curves.map(c=>`${c.component}:${c.pathIndex}`).filter(key=>!unchecked.has(key)));renderGeometry();});
}
function scalarFrom(obj,keys){for(const key of keys){const v=key.split('.').reduce((a,b)=>a?.[b],obj);if(v!==undefined&&v!==null)return v;}return null;}
function renderEvidence(){
  const contraction=scalarFrom(analysis,['maxOperatorNorm','contraction.maxNorm','maxContraction','contractionFactor','maxNorm']);
  const contractive=scalarFrom(analysis,['contractive','contraction.contractive','isContractive']);
  const dimension=scalarFrom(analysis,['dimension.similarityExponent','dimension.value','dimension.similarityDimension','similarityDimension','dimensionEstimate.value']);
  const novelty=active?.novelty;
  const exact=analysis.dimension?.exact;
  const topology=analysis.connectivity?.status||'unresolved';
  const noveltyText=config.reference?'A known construction reconstructed from the public source recipe. This is a comparison baseline.':typeof novelty==='object'?(novelty.summary||novelty.description||novelty.distinction||novelty.assessment):novelty;
  $('#evidence-content').innerHTML=`<div class="metric-grid"><div><small>Affine rules</small><strong>${config.rules.length}</strong></div><div><small>Component types</small><strong>${config.components.length}</strong></div><div><small>Max operator norm</small><strong>${fmt(contraction)}</strong></div><div><small>${exact!=null?'Certified model dimension':'Similarity exponent'}</small><strong>${fmt(exact??dimension)}</strong></div></div>
  <div class="evidence-card"><span class="badge ${contractive?'good':''}">${contractive?'CONTRACTIVE':'CHECK CONDITIONS'}</span><p>${contractive?'Every reachable rule passes a sufficient Euclidean contraction test. The compact fixed set is bounded. Floating-point checks are distinguished from exact algebraic proofs.':'Inspect the complete analysis before making convergence claims.'}</p><p>Invariant radius bound: ${fmt(analysis.boundedness?.radius)}.</p></div>
  <div class="evidence-card"><span class="badge">${escapeHTML(topology.toUpperCase())}</span><p>${escapeHTML(analysis.connectivity?.description||'Infinite topology remains unresolved.')}</p></div>
  <div class="evidence-card"><span class="badge">DIMENSION & CLOSURE</span><p>${escapeHTML(analysis.dimension?.description||'Dimension equality requires additional conditions.')}</p><p>Closed seed paths remain closed at finite levels. A pressure exponent alone is not a Hausdorff dimension certificate.</p></div>
  <div class="evidence-card"><span class="badge">${config.reference?'KNOWN REFERENCE':'NOVELTY: PROVISIONAL'}</span><p>${escapeHTML(noveltyText||'An exploratory combination in an established mathematical framework. Equivalence to prior work has not been ruled out.')}</p>${active?.novelty?.nearestKnownMechanism?`<p>Compare: ${escapeHTML(active.novelty.nearestKnownMechanism)}.</p>`:''}</div>
  <details><summary>Complete model analysis</summary><pre>${escapeHTML(JSON.stringify(analysis,null,2))}</pre></details>`;
}
function renderRules(){
  $('#rules-content').innerHTML=`<p class="tiny">${config.rules.length} maps · matrices use row-major order · local child-to-parent coordinates${config.rules.length>80?' · first 80 shown; full system in JSON':''}</p><div class="rule-list">${config.rules.slice(0,80).map((r,i)=>`<details><summary><span>${escapeHTML(r.from)} <b>←</b> ${escapeHTML(r.to)}</span><small>${escapeHTML(r.id||'map '+(i+1))}</small></summary><div class="matrix">${[0,1,2].map(row=>`<div>${(r.matrix||[1,0,0,0,1,0,0,0,1]).slice(row*3,row*3+3).map(v=>fmt(v)).join('   ')}</div>`).join('')}</div><p class="tiny">t = (${(r.translation||[0,0,0]).map(v=>fmt(v)).join(', ')})</p></details>`).join('')}</div>`;
}
function reconstruct(){
  try{config=makeExperiment($('#family').value,params());config.constructionMode=$('#construction-mode').value;modified=true;selectedComponents=null;selectedPaths=null;renderHeading();clearTimeout(debounce);debounce=setTimeout(()=>rebuild(false),180);}catch(e){toast(e.message,'error');}
}
for(const id of ['scale','twist','offset','count','anisotropy'])$('#'+id).oninput=()=>{updateOutputs();reconstruct();};
$('#seed-type').onchange=reconstruct;$('#construction-mode').onchange=()=>{if(config.reference){config.derivedFrom=config.id;config.reference=false;config.manuallyEdited=true;}config.constructionMode=$('#construction-mode').value;$('#generations').value=config.constructionMode==='replacement'?'last':'all';modified=true;renderHeading();rebuild();};
$('#depth').oninput=()=>{updateOutputs();clearTimeout(debounce);debounce=setTimeout(()=>rebuild(false),180);};$('#generations').onchange=()=>rebuild();
for(const id of ['render-mode','color-by'])$('#'+id).onchange=renderGeometry;$('#thickness').oninput=()=>{updateOutputs();clearTimeout(thicknessTimer);thicknessTimer=setTimeout(renderGeometry,100);};
$('#family').onchange=()=>{const candidate=shortlist().find(c=>familyId(c)===$('#family').value)||allCandidates().find(c=>familyId(c)===$('#family').value);if(candidate)selectCandidate(candidate);else{active=null;updateKnobs();reconstruct();renderCandidateList();}};
$('#new-variation').onclick=()=>{const current=+$('#twist').value;$('#twist').value=current>=150?-120:current+30;reconstruct();};
$('#fit').onclick=()=>viewer.fit();$('#front').onclick=()=>viewer.fit('front');$('#top').onclick=()=>viewer.fit('top');
$('#rotate').onclick=e=>{viewer.controls.autoRotate=!viewer.controls.autoRotate;e.currentTarget.setAttribute('aria-pressed',viewer.controls.autoRotate);};
$('#axes').onclick=e=>{viewer.axes.visible=!viewer.axes.visible;e.currentTarget.setAttribute('aria-pressed',viewer.axes.visible);};
$('#export-image').onclick=()=>{viewer.exportImage(`${config.id||'loop-lab'}-depth-${config.depth}.png`);toast('Exporting a 3,200-pixel PNG of the current view.');};
$('#export-config').onclick=()=>download(config,`${config.id||'loop-configuration'}.json`);
$('#save').onclick=()=>{if(!config)return;const record={id:`saved-${Date.now()}`,name:$('#candidate-title').textContent,family:$('#family').value,parameters:params(),config:clone(config),savedAt:new Date().toISOString()};saved.unshift(record);try{localStorage.setItem('loop-lab-saved-v1',JSON.stringify(saved));$('#saved-count').textContent=saved.length;toast('Configuration saved in this browser. Export JSON for a portable copy.');}catch(e){saved.shift();toast('Browser storage is full. Download the configuration JSON instead.','error');}};
$('#saved-button').onclick=()=>{showModal('Saved configurations',saved.length?`<div class="saved-list">${saved.map(c=>`<div><button data-saved="${c.id}"><b>${escapeHTML(c.name)}</b><small>${escapeHTML(c.savedAt)}</small></button><button data-delete="${c.id}" aria-label="Delete ${escapeHTML(c.name)}">Delete</button></div>`).join('')}</div>`:'<p>No saved configurations yet. Use Save configuration while exploring.</p>');$('#modal-content').querySelectorAll('[data-saved]').forEach(b=>b.onclick=()=>{$('#modal').close();selectCandidate(saved.find(c=>c.id===b.dataset.saved));changeView('explore');});$('#modal-content').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{saved=saved.filter(c=>c.id!==b.dataset.delete);localStorage.setItem('loop-lab-saved-v1',JSON.stringify(saved));$('#saved-count').textContent=saved.length;b.parentElement.remove();});};
$('#import-button').onclick=()=>$('#import-file').click();$('#import-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>8e6)throw new Error('Configuration must be smaller than 8 MB.');const imported=JSON.parse(await file.text());await compute('generate',imported,{depth:0,maxCurves:100,maxPoints:10000,samples:24});selectCandidate({id:imported.id||'imported',name:imported.name||file.name,config:imported,family:imported.family});toast('Configuration imported. Save it to retain it in this browser.');}catch(error){toast('Import failed: '+error.message,'error');}e.target.value='';};
$('#edit-json').onclick=()=>{
  showModal('Edit the generating system',`<p class="muted">Complete configuration: components, seed paths, affine maps and placements. Input is validated before use.</p><textarea id="json-editor" spellcheck="false" aria-label="Configuration JSON">${escapeHTML(JSON.stringify(config,null,2))}</textarea><div class="modal-actions"><span id="json-error" role="alert"></span><button id="apply-json" class="button accent">Apply configuration</button></div>`);
  $('#apply-json').onclick=async()=>{
    try{
      const edited=JSON.parse($('#json-editor').value);edited.constructionMode=edited.constructionMode??edited.mode??'replacement';
      await compute('generate',edited,{depth:0,maxCurves:100,maxPoints:10000,samples:24});
      if(JSON.stringify(edited)!==JSON.stringify(config)){if(config.reference||edited.reference)edited.derivedFrom=config.id;edited.reference=false;edited.manuallyEdited=true;}
      config=edited;active={...active,id:edited.id||active?.id,name:edited.name||active?.name};modified=true;selectedComponents=null;selectedPaths=null;
      if([...$('#family').options].some(o=>o.value===config.family))$('#family').value=config.family;
      updateKnobs(config.parameters||{});$('#depth').value=Math.max(0,Math.min(5,Number.isInteger(config.depth)?config.depth:3));
      $('#construction-mode').value=config.constructionMode;$('#generations').value=config.constructionMode==='replacement'?'last':'all';
      renderHeading();await rebuild(true);$('#modal').close();
    }catch(e){$('#json-error').textContent=e.message;}
  };
};
$('#analyze-finite').onclick=async()=>{
  const b=$('#analyze-finite'),ticket=generationRequest,snapshot=clone(config);b.disabled=true;b.textContent='Inspecting polygonal geometry…';
  try{
    const data=await compute('analyze',snapshot,{depth:+$('#depth').value,generations:$('#generations').value});if(ticket!==generationRequest)return;
    const f=data.finite,links=(f.linking||[]).filter(l=>l.reliable&&l.value!==0),complete=!data.stats.truncated&&f.coverage?.completeContactSearch;
    $('#finite-results').innerHTML=`<div class="evidence-card"><span class="badge">${complete?'SAMPLED CONTACT CHECK COMPLETE':'PARTIAL FINITE SAMPLE'}</span><p>${f.curveCount} sampled paths. ${f.closedCurveCount} closed. ${data.stats.truncated?'The geometry budget omits part of this depth.':''}</p><div class="metric-grid"><div><small>Sample graph β₀</small><strong>${f.betti0}</strong></div><div><small>Sample graph β₁</small><strong>${f.betti1}</strong></div></div><p>${complete?'These are invariants of the tolerance-welded polygonal graph.':'Untested contacts may change these provisional graph counts.'}</p><p>${links.length} tested pairs have nonzero reliable polygonal linking. ${f.coverage?.linkPairsComplete?'All sample pairs were covered.':'Linking coverage is partial.'}</p>${links.length?`<p>${links.slice(0,12).map(l=>`Paths ${l.a}, ${l.b}: Lk = ${l.value}`).join('<br>')}</p>`:''}</div><details><summary>Full finite measurements & limitations</summary><pre>${escapeHTML(JSON.stringify(data,null,2))}</pre></details><button id="download-finite" class="text-button">Download these measurements</button>`;
    $('#finite-results').insertAdjacentHTML('afterbegin',`<p class="tiny">Measured depth ${data.stats.depth}; generation selection: ${escapeHTML(JSON.stringify(data.stats.generations))}. This can be shallower than the displayed structure.</p>`);
    $('#download-finite').onclick=()=>download({configuration:snapshot,...data},`${snapshot.id}-finite-analysis.json`);
  }catch(e){toast(e.message,'error');}finally{b.disabled=false;b.textContent='Inspect finite geometry';}
};

function renderCatalogue(){
  const family=$('#catalogue-family').value,sort=$('#catalogue-sort').value,scope=$('#catalogue-scope').value;let list=(scope==='all'?allCandidates():scope==='archive'?(catalogue.archive||[]).map(id=>allCandidates().find(c=>c.id===id)).filter(Boolean):shortlist()).filter(c=>family==='all'||familyId(c)===family);
  if(sort!=='shortlist')list.sort((a,b)=>(sort==='novelty'?b.noveltyScore-a.noveltyScore:(b.rankings?.[sort]||0)-(a.rankings?.[sort]||0)));
  $('#catalogue-summary').textContent=`${list.length} matches · ${allCandidates().length} evaluated`;$('#catalogue-more').hidden=list.length<=catalogueLimit;list=list.slice(0,catalogueLimit);
  $('#catalogue-grid').innerHTML=list.map((c,i)=>`<article class="catalogue-card"><button class="catalogue-image" data-open="${escapeHTML(c.id)}">${previewUrl(c)?`<img src="${escapeHTML(previewUrl(c))}" alt="Projected geometry of ${escapeHTML(c.name)}" loading="lazy"/>`:icon}<span>${String(i+1).padStart(2,'0')}</span><small>Explore in 3D</small></button><div class="catalogue-card-body"><span class="eyebrow">${escapeHTML(familyName(familyId(c)))}</span><h2>${escapeHTML(c.name)}</h2><p>${escapeHTML(Array.isArray(c.notes)?c.notes.join(' '):c.notes||'A reproducible member of a recursive spatial family.')}</p><div class="card-meta"><span>${escapeHTML(c.id)}</span><span>Novelty ${fmt(c.noveltyScore,2)}</span></div></div></article>`).join('');
  $('#catalogue-grid').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{selectCandidate(allCandidates().find(c=>c.id===b.dataset.open));changeView('explore');});
}
$('#catalogue-family').onchange=renderCatalogue;$('#catalogue-sort').onchange=renderCatalogue;$('#download-catalogue').onclick=()=>download(catalogue,'loop-lab-catalogue.json');
async function openReport(path,title){
  try{
    const response=await fetch(assetURL(path));if(!response.ok)throw new Error('Report not available.');const content=await response.text();
    const [{marked},{default:DOMPurify}]=await Promise.all([import('marked'),import('dompurify')]);
    const safe=DOMPurify.sanitize(marked.parse(content),{USE_PROFILES:{html:true}});
    const doc=new DOMParser().parseFromString(safe,'text/html');
    for(const a of doc.querySelectorAll('a[href]')){a.href=new URL(a.getAttribute('href'),new URL(path,location.href)).href;a.target='_blank';a.rel='noreferrer';}
    for(const img of doc.querySelectorAll('img[src]')){img.src=new URL(img.getAttribute('src'),new URL(path,location.href)).href;img.loading='lazy';}
    showModal(title,`<div class="report-tools"><a class="button small" href="${path}" download>Download Markdown</a></div><article class="report">${doc.body.innerHTML}</article>`);
  }catch(e){toast(e.message,'error');}
}
$('#open-research').onclick=()=>openReport('/research/research-report.md','Reference reconstruction & literature');$('#open-discovery').onclick=()=>openReport('/discovery-report.md','Systematic discovery & novelty search');$('#open-api').onclick=()=>openReport('/engine-api.md','Mathematical engine API');

$('#novelty-search').onclick=()=>{showModal('Search for structural novelty',`<p>Run a seeded exploration of the twelve experiment families. Candidates are compared in descriptor space against a growing archive; the objective is difference, not increasing visual complexity.</p><div class="two-fields"><label class="field">Random seed<input id="search-seed" type="number" value="20261206" /></label><label class="field">Generations<select id="search-rounds"><option value="2">2 · quick exploration</option><option value="4" selected>4 · broader exploration</option><option value="8">8 · extended exploration</option></select></label></div><p class="tiny">Search novelty is relative to the descriptor archive. It is not evidence that a construction is mathematically new.</p><button class="button accent" id="start-search">Start novelty search</button><div id="search-progress"></div>`);$('#start-search').onclick=runLiveSearch;};
async function runLiveSearch(){
  const button=$('#start-search');button.disabled=true;$('#search-progress').textContent='Evaluating systems and updating the archive…';$('#search-status').textContent='Novelty search running in a background worker';
  try{
    const evaluation=catalogue.metadata?.evaluation||{depth:2,samples:24,maxCurves:2400,maxPoints:80000};
    const measurementSignature=JSON.stringify(evaluation);
    const priorArchive=[...liveArchive.filter(c=>c.measurementSignature===measurementSignature),...(catalogue.archive||[]).map(id=>allCandidates().find(c=>c.id===id)).filter(Boolean)];
    const result=await compute('search',null,{seed:+$('#search-seed').value,rounds:+$('#search-rounds').value,population:16,priorArchive,evaluation});
    const records=result.candidates||result.records||[],ids=result.shortlist||[];
    const newDiscoveries=records.filter(c=>c.provenance?.stage==='novelty'&&c.metrics?.analysis?.contractive&&!c.metrics?.generation?.truncated).sort((a,b)=>b.noveltyScore-a.noveltyScore).slice(0,12);
    const selected=ids.map(x=>typeof x==='string'?records.find(r=>r.id===x):x).filter(Boolean);
    const chosen=[...newDiscoveries,...selected].filter((c,i,a)=>a.findIndex(x=>x.id===c.id)===i).slice(0,20).map(c=>({...c,measurementSignature}));
    liveArchive=[...chosen,...liveArchive].filter((c,i,a)=>a.findIndex(x=>x.id===c.id)===i).slice(0,80);
    try{localStorage.setItem('loop-lab-search-archive-v2',JSON.stringify(liveArchive));$('#local-archive-count').textContent=liveArchive.length;}catch{toast('Search completed. Browser storage is full; download the search record to retain it.');}
    $('#search-status').textContent=`${records.length} candidates evaluated · ${(result.archive||[]).length} archive entries`;
    if(!$('#search-progress')){toast('Novelty search complete. Results are available in Local search archive.');return;}
    $('#search-progress').innerHTML=`<p>${records.length} candidates evaluated. ${(result.archive||[]).length} retained in the novelty archive.</p><button id="download-search" class="button small">Download search record</button><div class="search-results">${chosen.map((c,i)=>`<button data-result="${i}"><b>${escapeHTML(c.name||c.id)}</b><span>${escapeHTML(familyName(familyId(c)))} · novelty ${fmt(c.noveltyScore,2)}</span></button>`).join('')}</div>`;
    $('#download-search').onclick=()=>download(result,'novelty-search.json');$('#search-progress').querySelectorAll('[data-result]').forEach(b=>b.onclick=()=>{$('#modal').close();selectCandidate(chosen[+b.dataset.result]);});
  }catch(e){if($('#search-progress'))$('#search-progress').textContent=e.message;toast('Search failed: '+e.message,'error');}finally{button.disabled=false;}
}

async function init(){
  try{
    viewer=new LoopViewer($('#viewport'));fullscreen=new ViewerFullscreen($('.stage'),$('#fullscreen-view'),{onResize:()=>viewer.resize()});
    const response=await fetch(assetURL('catalogue.json'));
    if(response.ok&&response.headers.get('content-type')?.includes('application/json'))catalogue=await response.json();
    else {const candidates=experiments.map(f=>({id:f.id,name:f.name,family:f.id,config:makeExperiment(f.id),parameters:makeExperiment(f.id).parameters}));catalogue={candidates,shortlist:candidates.map(c=>c.id)};toast('Using built-in families. The generated research catalogue is not available in this build.');}
    const families=[...experiments,...(catalogue.families||[]).filter(f=>!experiments.some(e=>e.id===f.id))];
    $('#family').innerHTML=families.map(e=>`<option value="${escapeHTML(e.id)}">${escapeHTML(e.name)}</option>`).join('');
    $('#catalogue-family').innerHTML+=$('#family').innerHTML;$('#family-count').textContent=families.length;$('#catalogue-count').textContent=shortlist().length;
    const first=shortlist().find(c=>c.config?.exactScaffold&&!c.config.scaffoldConstraintsBroken)||shortlist().find(c=>/tetra/i.test(c.name+' '+familyId(c)))||shortlist()[0]||allCandidates()[0];await selectCandidate(first);
    const view=location.hash.slice(1);if(['catalogue','research'].includes(view))changeView(view);navigation.start();
  }catch(e){$('#loading').classList.remove('visible');$('#geometry-status').textContent='Unable to initialise';toast(e.message,'error');$('#candidate-subtitle').textContent=e.message;}
}
init();
