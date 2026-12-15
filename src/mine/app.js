import './style.css';
import './loom.css';
import './studies/style.css';
import {startingPoints,studyKey,studySchema,readRecipe} from './studies/catalogue.js';
import {studyStrip,studyCard,setupStudies,collection as studyCollection} from './studies/integration.js';
import '../viewer-fullscreen.css';
import {ViewNavigation} from '../view-navigation.js';
import {ViewerFullscreen} from '../viewer-fullscreen.js';
import {LoopViewer} from '../viewer.js';
import {RecursiveJourney,listJourneyCycles} from './journey.js';
import {exportJourneyGif} from './gif-export.js';
import {createRecord,importRecord,loadCollection,saveRecord,removeRecord,migrateLegacy,buildShareURL,decodeShare,fingerprintConfig,COLLECTION_KEY,saveRecordIfAbsent} from './records.js';
import {CurationStore,CURATION_KEY} from './curation.js';
import {varyConfig,tagsFor,previewDataURL} from './variations.js';
import {validateScaffold} from '../engine/scaffold.js';
import {families as originalFamilies,createFamily,familyEntries,familyOf,legacyFamilyEntries,verifyFamilySymmetry,verifyPortConnections} from '../families/catalogue.js';
import {attachSculpture} from './sculpture.js';
import {createSessionView} from './session-view.js';
import {constructionFamilies,constructionEntries} from '../families/experimental-catalogue.js';
import {loomFamily,LOOM_ID} from '../families/hopf-loom.js';
import {graphEntry,graphPicks,parseGraphIndex,graphReport} from '../families/loom-atlas.js';
import {setupSweep,setupAtlas} from './loom-survey.js';
import {loomEntries,study,trialEntry,equalDimensionEntries} from '../families/hopf-catalogue.js';
import {wireLoom,showLoomFacts} from './loom-panel.js';
import {verifyThreading} from '../families/threaded-grammar.js';
import {verifyPolyhedralAttachments} from '../families/attachment-witness.js';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=structuredClone,asset=path=>new URL(path.replace(/^\/?(public\/)?/,''),new URL('.',location.href)).href;
const mark='<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="20" rx="16" ry="7" transform="rotate(-40 20 20)"/><ellipse cx="20" cy="20" rx="16" ry="7" transform="rotate(40 20 20)"/></svg>';
let catalogue,saved=[],mined=[],selected,baseConfig,config,viewer,journey;
let displayLimit=24,scope='loom',renderTicket=0,requestId=0,variationTimer,gifAbort,searchBusy=false,exportBusy=false,activeSettings={},sourceRecord=null;
let renderPromise=Promise.resolve(),variationDirty=false,gifURL,loadingShared=false;
let familyFilter='',fullscreen,returnView='catalogue',sessionView;
const graphs=graphPicks(),looms=loomEntries(),newTemplates=constructionEntries(),originalTemplates=familyEntries(),families=[loomFamily,...constructionFamilies,...originalFamilies];
const templates=[...looms,...graphs,...newTemplates,...originalTemplates],earlierTemplates=legacyFamilyEntries();
const cache=new Map(),pending=new Map();
const curation=new CurationStore(),entryKeys=new WeakMap(),keyRequests=new WeakMap(),curationBusy=new Set();
let curationReady=false;
const heartIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
const worker=new Worker(new URL('../worker.js',import.meta.url),{type:'module'});
worker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;pending.delete(data.id);data.error?p.reject(new Error(data.error)):p.resolve(data.result);};
worker.onerror=e=>{for(const p of pending.values())p.reject(new Error(e.message||'Geometry worker failed'));pending.clear();notify('The geometry worker failed. Reload to try again.');};
const compute=(config,options)=>new Promise((resolve,reject)=>{const id=++requestId;pending.set(id,{resolve,reject});worker.postMessage({id,type:'generate-complete',config,options});});
const safe=fn=>async(...args)=>{try{return await fn(...args);}catch(error){notify(error.message);console.error(error);}};
$('#app').innerHTML=`
<header class="topbar"><a class="brand" href="#catalogue">${mark}<span>FRACTAL MINE<small>Unfamiliar forms. Simple rules.</small></span></a><nav aria-label="Main navigation"><button data-nav="catalogue" class="active">Discover</button><button data-nav="explore">Explore</button><button data-nav="collection">My finds <span id="saved-count">0</span></button></nav><button id="import-button" class="quiet">Import recipe ↗</button><input id="import-file" type="file" accept=".json,application/json" hidden></header>
<main><section id="catalogue-view" class="page">
<div class="intro"><div><p class="eyebrow">FRACTAL MINE  /  HOPF LOOM</p><h1>Follow a loop.<br>Find a new world.</h1><p class="intro-copy">Follow a strand into a smaller copy of the whole. See how four loops form a necklace, then grow your own linked structures.</p><div class="intro-actions"><button id="start-exploring" class="primary">Explore Roundabout ↗</button><button id="open-mining" class="quiet">Mine new graphs ↓</button></div></div><button id="featured" class="featured"><img id="featured-art" alt="Four interlocked rectangular frames repeated at smaller scales"><span class="feature-caption"><span>HOPF LOOM  /  FOUR LINKED FRAMES<br><b id="featured-name">Roundabout</b></span><span>Enter the structure ↗</span></span></button></div>
${studyStrip(asset)}
<div class="loom-intro"><div><p class="eyebrow">THE LATTICE SEARCH</p><h2>Twelve new starting points.</h2><p>Explore a clasp made with 23 maps, a fourfold weave or a network with dimension above two.</p></div><div id="loom-tasters"></div><div class="graph-browse"><button id="loom-all" class="quiet">See the twelve ↓</button><button id="open-atlas" class="quiet">Graph atlas ↓</button></div></div>
<section class="family-section" aria-labelledby="families-heading"><div class="section-heading"><div><p class="eyebrow">THE FAMILY LIBRARY</p><h2 id="families-heading">Choose how space repeats.</h2><p class="small">Choose a family to see its recipes and set the starting point for mining.</p></div><button id="show-families" class="quiet">All family recipes ↓</button></div><div id="family-picker" class="family-picker"></div></section>
<div class="mine-panel" id="mine-panel"><div><p class="eyebrow">SEARCH BEYOND THE FAMILIAR</p><h2>What else could these rules become?</h2><p>The miner looks for differences from your archive. For Hopf Loom it compares connections, how the loops link, the routes through them and how the copies turn.</p></div><div class="mine-controls"><div id="mining-sessions"></div><label>Starting point<select id="mine-origin"><option value="new-rules">Woven, polyhedral and threaded</option><option value="families">Original eight families</option><option value="all-families">All visual families</option><option value="current">Around the current find</option><option value="broad">Across the original survey</option>${families.map(f=>`<option value="family:${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select></label><label>Search rules<select id="mine-rule-mode" aria-describedby="rule-mode-help"><option value="explore">Explore new construction rules</option><option value="family">Stay within the starting family</option><option value="graphs" hidden>Grow new lattice graphs</option></select></label><p id="rule-mode-help" class="small">Switch between the three new mechanisms, as well as changing their attachment and recurrence rules.</p><label>Symmetry<select id="mine-symmetry" aria-describedby="symmetry-help"><option value="prefer" selected>Prefer symmetry</option><option value="strict">Strict symmetry</option><option value="unrestricted">Unrestricted</option></select></label><p id="symmetry-help" class="small">Mostly balanced arrangements, with room for unexpected departures.</p><div class="field-pair"><label>Search seed<input id="mine-seed" type="number" value="104729" min="0" max="4294967295"></label><label>Search size<select id="mine-size"><option value="3">36 attempts</option><option value="6">72 attempts</option></select></label></div><div class="button-row"><button id="mine-button" class="primary" disabled>Mine new variations ↗</button><button id="cancel-mining" hidden>Stop</button></div><p id="mining-status" class="small" role="status">All accepted finds are available; recommendations appear first. Attempts can be filtered out as duplicates or unsuitable structures.</p></div></div>
<div class="section-heading"><div><p class="eyebrow">THE COLLECTION</p><h2 id="collection-heading">Places to begin</h2></div><div class="button-row"><span id="catalogue-count" class="small">Loading the catalogue…</span><button id="show-all-results" class="quiet" hidden>Show all results</button></div></div>
<div class="catalogue-tools"><div class="segments" aria-label="Catalogue selection"><button data-scope="loom" class="active">Hopf Loom</button><button data-scope="studies">Spatial studies</button><button data-scope="constructions">Three more families</button><button data-scope="families">All family recipes</button><button data-scope="sources">Earlier recipes</button><button data-scope="curated">Selected finds</button><button data-scope="all">All structures</button><button data-scope="mined">Newly mined <span id="mined-count">0</span></button><button data-scope="favourites">♥ Favourites <span id="favourite-count">0</span></button></div><input id="filter" type="search" placeholder="Search names, tags, families…" aria-label="Search catalogue"><select id="tag-filter" aria-label="Filter by structure"><option value="">Any structure</option>${['tilted lobes','matching shadows','curved maps','stochastic','linked loops','Lattice graphs','Separate frames','Brunnian triple','Alternating','new construction rules','threaded generations','polyhedral symmetry','three-stage recursion','spatial graphs','connected scaffold','mutual recursion','loops','linked seeds','knotted seeds','rotational symmetry','reflections'].map(t=>`<option>${t}</option>`).join('')}</select></div>
<div id="loom-browser" class="loom-browser"><div id="loom-choices" class="segments" aria-label="Hopf Loom groups"></div><span class="small" id="loom-scope-info"></span><button id="loom-method" class="quiet">How were these chosen?</button></div>
<p id="loom-comparison" class="small" hidden>All five have 28 edges, three independent cycles and one marked linked pair. Choose <strong>Bottlenecks</strong> in Shape and try steps 1, 2 and 3. Watch how much of the spine has no alternative route.</p>
<form id="graph-atlas" class="loom-filters" hidden aria-label="Filter the graph atlas"></form>
<form id="loom-sweep" class="loom-filters" hidden aria-label="Filter the full sweep"></form>
<div id="curation-toolbar" class="curation-toolbar" hidden><p class="small">♥ keeps a recipe in My finds. × hides it from these results. <span id="dismissed-count"></span></p><div class="button-row"><label class="check"><input id="show-dismissed" type="checkbox"> Show dismissed</label><button id="restore-dismissed" class="quiet" hidden>Restore dismissed</button></div></div>
<div id="catalogue-grid" class="cards"></div><button id="load-more" class="more" hidden>Show more structures ↓</button></section>
<section id="explore-view" class="page" hidden><div class="explore-heading"><div><button id="back-results" class="back-results quiet">← Back to results</button><p class="eyebrow" id="find-family">RECURSIVE SPATIAL STRUCTURE</p><h1 id="find-name">Choose a find</h1></div><div class="button-row"><button id="mine-this">Mine around this</button><button id="save-find" class="primary">Save variation</button><button id="share-find">Share ↗</button></div></div>
<div class="explore-layout"><div class="scene-column"><div class="stage" id="stage"><div id="viewer"></div><div class="stage-label"><span class="live-dot"></span><span id="stage-mode">EXPLORE / DRAG TO ORBIT</span></div><div class="stage-actions"><button id="fit-view" class="fit-button" aria-label="Fit entire structure">Fit view</button><button id="fullscreen-view" class="fit-button" aria-label="Open fullscreen viewer" aria-pressed="false">Fullscreen ↗</button></div><div id="stage-readout" class="stage-readout"></div></div><div class="playbar"><button id="play-journey" class="primary">▶ Recursive journey</button><input id="journey-seek" type="range" min="0" max="1000" value="0" aria-label="Journey position" disabled><button id="free-explore" class="quiet">Free explore</button></div><div id="stage-sequence" class="stage-sequence" aria-label="Recursive stages" hidden></div><p id="journey-status" class="small" role="status">Follow a repeating branch inward, then return to the whole.</p></div>
<aside class="inspector" aria-label="Fractal controls"><div class="control-tabs" role="tablist" aria-label="Explore controls">${[['shape','Shape'],['journey','Journey'],['inspect','Inspect'],['recipe','Recipe']].map(([id,label],i)=>`<button id="tab-${id}" role="tab" aria-controls="panel-${id}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-panel="${id}">${label}</button>`).join('')}<span class="controls-hint">Tweak below. Watch above.</span></div><div class="control-panels">
<section id="panel-shape" role="tabpanel" aria-labelledby="tab-shape" tabindex="0"><div class="detail-body"><div id="loom-bar" hidden></div><p id="variation-help" class="small"></p><div id="family-controls"></div><div id="generic-controls"><label>Twist <output id="twist-value">0°</output><input id="twist" type="range" min="-180" max="180" step="5" value="0"></label><label id="scale-label">Child scale <output id="scale-value">1.00×</output><input id="scale" type="range" min="70" max="125" value="100"></label><label id="spacing-label">Spacing <output id="spacing-value">1.00×</output><input id="spacing" type="range" min="60" max="140" value="100"></label></div><button id="reset-variation" class="quiet">Reset to source</button></div></section>
<section id="panel-journey" role="tabpanel" aria-labelledby="tab-journey" tabindex="0" hidden><div class="detail-body control-grid"><label class="route-control">Return route<select id="route"><option value="">Choose automatically</option></select></label><label>Return cycles<select id="cycles"><option>2</option><option selected>3</option><option>4</option><option>5</option></select></label><label>Duration<select id="duration"><option value="12">12 seconds</option><option value="24" selected>24 seconds</option><option value="36">36 seconds</option></select></label><label>Viewpoint<select id="viewpoint"><option value="iso">Three-quarter view</option><option value="front">Front</option><option value="top">Above</option><option value="side">Side</option></select></label><label class="check"><input id="portrait" type="checkbox"> Portrait frame · 9:16</label><div class="button-row"><button id="save-gif">Save GIF ↓</button><button id="cancel-gif" hidden>Cancel</button></div><progress id="gif-progress" max="1" value="0" hidden></progress><p id="gif-status" class="small">Portable preview · 360 × 640 · 12 seconds</p><p id="journey-notice" class="small notice" hidden></p></div></section>
<section id="panel-inspect" role="tabpanel" aria-labelledby="tab-inspect" tabindex="0" hidden><div class="detail-body control-grid"><label>Depth<select id="depth"><option>1</option><option selected>2</option><option>3</option><option>4</option></select></label><label>Show<select id="generations"><option value="all">All generations</option><option value="last">Last generation</option><option value="0">Seed only</option><option value="1">Generation 1</option></select></label><label>Material<select id="material"><option value="solid">Solid tubes</option><option value="wireframe">Wireframe</option><option value="sculpture">Sculpted envelope</option></select></label><label>Colour<select id="palette"><option value="generation">Generation</option><option value="component">Component</option><option value="uniform">Gold</option></select></label><label>Component<select id="component"><option value="">All components</option></select></label><button id="loom-png" hidden>Save 3200 px image ↓</button><p id="geometry-status" class="small"></p></div></section>
<section id="panel-recipe" role="tabpanel" aria-labelledby="tab-recipe" tabindex="0" hidden><div class="detail-body"><p id="find-description" class="find-description"></p><p id="find-tags" class="small"></p><p id="formula" class="formula"></p><p id="rule-description" class="small"></p><div id="math-facts" class="small"></div><div id="construction-facts" class="small" hidden></div><section id="novelty-explanation" class="novelty-explanation" hidden></section><button id="export-recipe">Download exact recipe ↓</button><p class="small">Matrices, seeds and animation settings included. A finite preview does not establish the topology of the infinite limit.</p></div></section></div></aside></div></section>
<section id="study-view" class="page" hidden></section>
<section id="collection-view" class="page" hidden><div class="section-heading"><div><p class="eyebrow">YOUR FIELD NOTES</p><h1>My finds</h1><p>Saved in this browser. Export recipes to keep a portable copy, or share a link to the animated structure.</p></div><button id="export-collection">Export all recipes ↓</button></div><div id="saved-grid" class="cards"></div><div id="saved-empty" class="empty">A place for things worth coming back to.<br><button data-nav="catalogue" class="primary">Discover a first find ↗</button></div></section></main>
<footer><span>FRACTAL MINE · SPATIAL RECURSION, OPEN ENDED</span><span><a href="./research/construction-campaign.html" target="_blank" rel="noopener">New family field guide ↗</a><a href="./lab.html">Advanced laboratory ↗</a><a href="./research/research-report.md" target="_blank" rel="noopener">Research & references ↗</a><a href="./about.html">About this project</a></span></footer>
<dialog id="dialog"><div class="dialog-heading"><h2 id="dialog-title"></h2><button id="close-dialog" aria-label="Close dialog">✕</button></div><div id="dialog-body"></div></dialog><div id="toast" role="status" aria-live="polite"></div>`;

function notify(message,{undo}={}){const toast=$('#toast');toast.replaceChildren(document.createTextNode(message));if(undo){const button=document.createElement('button');button.textContent='Undo';button.onclick=safe(async()=>{button.disabled=true;await undo();notify('Undone.');});toast.append(button);}toast.classList.add('visible');clearTimeout(notify.timer);notify.timer=setTimeout(()=>toast.classList.remove('visible'),undo?12000:6500);}
function dialog(title,html){$('#dialog-title').textContent=title;$('#dialog-body').innerHTML=html;$('#dialog').showModal();}
$('#close-dialog').onclick=()=>$('#dialog').close();
function download(data,name,type='application/json'){const blob=data instanceof Blob?data:new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);}
const filename=name=>(name||'discovery').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
const navigation=new ViewNavigation({views:['catalogue','explore','collection','study'],initialView:'catalogue',beforeChange(next){
  if(exportBusy){notify('Finish or cancel the GIF before leaving the explorer.');return false;}
  if(next!=='study'&&navigation.current==='study')studyView.leave();
  fullscreen?.exit();if(next!=='explore')journey?.pause();return true;
},show(next){
  document.body.dataset.view=next;
  for(const id of ['catalogue','explore','collection','study'])$(`#${id}-view`).hidden=id!==next;
  $$('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===(next==='study'?'explore':next)));
  if(next==='explore')viewer?.resize();if(next==='collection')renderSaved();
}});
const topbarObserver=new ResizeObserver(([entry])=>{document.documentElement.style.setProperty('--topbar-height',`${entry.target.getBoundingClientRect().height}px`);});topbarObserver.observe($('.topbar'));
function selectPanel(id,{focus=false}={}){const tabs=$$('[data-panel]');for(const tab of tabs){const active=tab.dataset.panel===id;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;$('#panel-'+tab.dataset.panel).hidden=!active;if(active&&focus)tab.focus();}$('.control-panels').scrollTop=0;}
$$('[data-panel]').forEach(tab=>{tab.onclick=()=>selectPanel(tab.dataset.panel);tab.onkeydown=event=>{const tabs=$$('[data-panel]'),index=tabs.indexOf(tab);let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;if(event.key==='Home')next=0;if(event.key==='End')next=tabs.length-1;if(next!==undefined){event.preventDefault();selectPanel(tabs[next].dataset.panel,{focus:true});}};});
function go(next,options={}){return navigation.go(next,{...options,...(next==='explore'&&location.hash.startsWith('#share=')?{hash:location.hash}:{})});}
$('#back-results').onclick=()=>go(returnView);

const studyView=setupStudies({root:$('#study-view'),navigation,go,notify,dialog,download,asset,esc,safe,refresh:refreshCuration,
  browse(){ $('#filter').value=$('#tag-filter').value='';setScope('studies');$('#collection-heading').scrollIntoView({behavior:'smooth',block:'start'}); }
});
$$('[data-nav]').forEach(b=>b.onclick=safe(()=>b.dataset.nav==='explore'&&studyView.resume()||go(b.dataset.nav)));$('.brand').onclick=e=>{e.preventDefault();go('catalogue');};
function entryTags(entry){if(entry.study)return entry.tags;const design=entry.config.design,newRules=design?.schema==='fractal-family-v3';return [...new Set([...(entry.tags??[]),...tagsFor(entry.config),...(design?[design.familyId]:[]),...(newRules?['new construction rules',...(entry.config.components.length===3?['three-stage recursion']:[]),...(design.familyId==='polyhedral-ports'?['polyhedral symmetry']:[]),...(design.familyId==='threaded-rings'&&design.parameters.threading==='through'?['threaded generations']:[])]:[])])];}
function art(entry){if(entry.preview)return asset(entry.preview);if(!cache.has(entry.id)){if(cache.size>=120)cache.delete(cache.keys().next().value);cache.set(entry.id,previewDataURL(entry.config));}return cache.get(entry.id);}
const knownKey=entry=>entry.contentHash??entryKeys.get(entry.config);
function entryKey(entry){if(knownKey(entry))return Promise.resolve(knownKey(entry));if(!keyRequests.has(entry.config))keyRequests.set(entry.config,fingerprintConfig(entry.config).then(key=>{entryKeys.set(entry.config,key);return key;}));return keyRequests.get(entry.config);}
const isDismissed=entry=>!!knownKey(entry)&&curation.isDismissed(knownKey(entry));
function card(entry,index,savedCard=false,dismissible=false){if(entry.study)return studyCard(entry,savedCard,asset,heartIcon);return `<article class="card" data-card="${esc(entry.id)}"><div class="card-media"><button class="card-art" data-open="${esc(entry.id)}"><img src="${esc(art(entry))}" loading="lazy" alt="Spatial preview of ${esc(entry.name)}"><span class="card-index">${entry.graphTrial?'Graph '+Number(entry.graphTrial):entry.trial?'Trial '+entry.trial:String(index+1).padStart(2,'0')}${entry.miningRecommended?' · PICK':''}</span><span class="card-enter">Explore ↗</span></button><div class="card-actions"><button class="card-action heart" data-favourite="${esc(entry.id)}" aria-label="Favourite ${esc(entry.name)}" aria-pressed="false" title="Favourite and save recipe" disabled>${heartIcon}</button>${dismissible?`<button class="card-action dismiss" data-dismiss="${esc(entry.id)}" aria-label="Dismiss ${esc(entry.name)}" title="Dismiss from these results" disabled>×</button>`:''}</div><span class="dismissed-badge" hidden>Dismissed</span></div><div class="card-body"><p class="eyebrow">${esc(entry.config.family?.replaceAll('-',' ')||'spatial structure')}</p><h3><button data-open="${esc(entry.id)}">${esc(entry.name)}</button></h3><div class="tags">${entryTags(entry).slice(0,3).map(t=>`<span>${esc(t)}</span>`).join('')}</div><div class="card-meta"><span>${entry.config.components.length} type${entry.config.components.length===1?'':'s'} · ${entry.config.rules.length} maps</span>${savedCard?`<button data-remove="${esc(entry.id)}" aria-label="Remove ${esc(entry.name)}">Remove</button>`:`<span>${entry.noveltyScore?`${entry.miningDescriptorVersion?'Difference':'Survey distance'} ${entry.noveltyScore.toFixed(3)}`:entry.graphTrial?'70° child roll':'Recursive spatial form'}</span>`}</div>${entry.graphTrial?`<p class="graph-note">${esc(entry.description)}</p>`:''}</div></article>`;}
const isFavouriteKey=key=>curation.isFavourite(key)&&saved.some(r=>r.contentHash===key);
function updateCardActions(article,entry,key){
  const favourite=isFavouriteKey(key),dismissed=curation.isDismissed(key),heart=article.querySelector('[data-favourite]'),dismiss=article.querySelector('[data-dismiss]');
  heart.disabled=!curationReady||curationBusy.has(key);heart.setAttribute('aria-pressed',String(favourite));heart.setAttribute('aria-label',`${favourite?'Unfavourite':'Favourite'} ${entry.name}`);heart.title=favourite?'Unfavourite (keep saved recipe)':'Favourite and save recipe';
  if(dismiss){dismiss.disabled=!curationReady||curationBusy.has(key);dismiss.textContent=dismissed?'↶':'×';dismiss.setAttribute('aria-label',`${dismissed?'Restore':'Dismiss'} ${entry.name}`);dismiss.title=dismissed?'Restore to results':'Dismiss from these results';}
  article.classList.toggle('dismissed',!!dismiss&&dismissed);article.querySelector('.dismissed-badge').hidden=!dismiss||!dismissed;
}
function refreshCuration(){
  // Replacing cards must not reset the catalogue position or keyboard focus.
  const focused=document.activeElement,grid=focused?.closest('.cards'),cards=grid?[...grid.querySelectorAll('[data-card]')]:[],index=cards.indexOf(focused?.closest('[data-card]')),action=focused?.hasAttribute('data-dismiss')?'[data-dismiss]':focused?.hasAttribute('data-favourite')?'[data-favourite]':null,scroll=window.scrollY;
  renderSaved();renderCatalogue();window.scrollTo({top:scroll,behavior:'instant'});
  if(grid&&action){const next=[...grid.querySelectorAll('[data-card]')],replacement=(next.find(c=>c.dataset.card===focused.closest('[data-card]')?.dataset.card)??next[Math.min(index,next.length-1)])?.querySelector(action);(replacement??(scope==='mined'?$('#show-dismissed'):$('[data-scope].active')))?.focus({preventScroll:true});}
}
async function toggleFavourite(entry){
  const key=await entryKey(entry);if(curationBusy.has(key))return;curationBusy.add(key);
  try{
    const wasFavourite=isFavouriteKey(key);
    if(!wasFavourite){
      const record=await createRecord({config:entry.config,name:entry.name,tags:entry.tags??tagsFor(entry.config),notes:typeof entry.notes==='string'?entry.notes:'',parentId:entry.provenance?.parentId??entry.id,journeySettings:entry.journeySettings??{}});
      saved=await saveRecordIfAbsent(record);
    }
    curation.setFavourite(key,!wasFavourite);
    notify(wasFavourite?'Unfavourited. The recipe is still in My finds.':'Favourited and saved to My finds.',{undo:()=>{curation.setFavourite(key,wasFavourite);refreshCuration();}});
  }finally{curationBusy.delete(key);refreshCuration();}
}
async function toggleDismissed(entry){const key=await entryKey(entry),previous=curation.isDismissed(key);curation.setDismissed(key,!previous);refreshCuration();notify(previous?'Restored to mining results.':'Dismissed from mining results.',{undo:()=>{curation.setDismissed(key,previous);refreshCuration();}});}
function bindCards(container,entries){
  const byId=new Map(entries.map(e=>[e.id,e]));container.querySelectorAll('[data-open]').forEach(b=>b.onclick=safe(()=>openEntry(byId.get(b.dataset.open))));
  container.querySelectorAll('[data-card]').forEach(article=>{const entry=byId.get(article.dataset.card);if(entry.study)return studyView.bind(article,entry);const heart=article.querySelector('[data-favourite]'),dismiss=article.querySelector('[data-dismiss]');heart.onclick=safe(()=>toggleFavourite(entry));if(dismiss)dismiss.onclick=safe(()=>toggleDismissed(entry));const key=knownKey(entry);if(key)updateCardActions(article,entry,key);else entryKey(entry).then(key=>{if(article.isConnected)updateCardActions(article,entry,key);}).catch(error=>{heart.title=error.message;});});
}
const loomGroups={
  'Original 20':()=>true,'One layout':e=>e.config.components.length===1,'Alternating':e=>e.config.components.length===2,
  'Symmetric':e=>e.config.symmetry.order>1,'Three-way links':e=>e.tags.includes('Brunnian triple')
};
const getSweepPage=setupSweep($('#loom-sweep'),renderCatalogue);
let atlasRows,loadingAtlas;
const getAtlasPage=setupAtlas($('#graph-atlas'),renderCatalogue,()=>atlasRows);
async function loadAtlas(){
  if(atlasRows)return atlasRows;
  if(!loadingAtlas)loadingAtlas=fetch(asset('research/loom-index.csv')).then(async response=>{
    if(!response.ok)throw Error('Could not open the graph atlas. Please try again.');
    atlasRows=parseGraphIndex(await response.text());return atlasRows;
  }).finally(()=>{loadingAtlas=null;});
  return loadingAtlas;
}
let loomGroup='New graphs';
function resetLoomGroup(value='New graphs'){
  loomGroup=value;
  for(const b of $$('[data-loom-group]')){b.classList.toggle('active',b.dataset.loomGroup===value);b.setAttribute('aria-pressed',b.dataset.loomGroup===value);}
}
$('#loom-choices').innerHTML=['New graphs','Graph atlas',...Object.keys(loomGroups),'Same dimension','Roll sweep'].map(name=>`<button data-loom-group="${name}">${name}</button>`).join('');
resetLoomGroup();
for(const b of $$('[data-loom-group]'))b.onclick=safe(async()=>{
  if(b.dataset.loomGroup==='Graph atlas'&&!atlasRows){
    b.disabled=true;b.textContent='Opening…';
    try{await loadAtlas();}finally{b.disabled=false;b.textContent='Graph atlas';}
  }
  resetLoomGroup(b.dataset.loomGroup);renderCatalogue();
});
async function openAtlas(params){
  await loadAtlas();
  if(!go('catalogue'))return;
  const panel=$('#graph-atlas');
  if(params){
    for(const field of panel.querySelectorAll('select'))field.value=params.get(field.name)??'';
    panel.dispatchEvent(new Event('change'));
  }
  resetLoomGroup('Graph atlas');setScope('loom');
  $('#collection-heading').scrollIntoView({block:'start'});
}
$('#open-atlas').onclick=safe(()=>openAtlas());
$('#loom-all').onclick=()=>{
  $('#filter').value=$('#tag-filter').value='';
  resetLoomGroup();setScope('loom');$('#collection-heading').scrollIntoView({behavior:'smooth'});
};
const graphGroup=()=>['New graphs','Graph atlas'].includes(loomGroup);
$('#loom-method').onclick=()=>graphGroup()?dialog('Growing a graph',`
  <p>A new rectangle threads an existing frame. The miner adds more frames, rotates the group if requested and joins it to a straight spine. Each edge then receives a smaller copy of the whole network.</p>
  <p>We tried 810 systematic placements and 18,000 seeded growth attempts. ${graphReport.tooLarge.toLocaleString()} needed more than 80 edges, ${graphReport.invalidGrowth} could not grow and ${graphReport.repeated.toLocaleString()} repeated an earlier shape after ignoring end padding, reflections and quarter turns.</p>
  <p>The twelve picks show different ways of linking frames at the same 70° roll. In Graph atlas, sort by distance to compare each layout with its closest original using the routes, junctions and linked pairs. Separate frames share no boundary points. Other graphs can have shared edges outside a linked pair.</p>
  <p>These are differences within this search. Other equivalences and historical examples may exist.</p>
  <p><a href="./research/loom-graphs.md" target="_blank" rel="noopener">Read the graph study ↗</a></p>`):dialog('Inside the Loom study',`
  <p>We started with twelve linked layouts, tried four ways of turning each child and lengthened the spine in even steps. We also tried every ordered pair of different layouts.</p>
  <p>Of ${study.attempted.toLocaleString()} recipes, ${study.duplicates} repeated a rule we already had after accounting for rotational symmetry. The remaining ${study.retained.toLocaleString()} may still include other equivalent forms.</p>
  <p>The first thirteen examples introduce the layouts and the original Simple and Fourfold designs. For the last seven, each pick maximises the distance to its closest previous pick among eligible compact pairs. Each layout gets one turn in each role at most.</p>
  <p>What counts as different? We compare how loops share partners, how many routes cross the spine, how current divides between them and how the copies turn at each stage. This measures variation within the search. Historical novelty is unverified.</p>
  <p><a href="./research/loom-study.md" target="_blank" rel="noopener">Study guide and recipe ↗</a> · <a href="./research/loom-triple.md" target="_blank" rel="noopener">Read the three-loop argument ↗</a></p>`);
function renderLoomTasters(){
  const teasers=[[3,'Small clasp','23 maps'],[5,'Crossweave','12 linked pairs'],[2,'Star chamber','Dimension 2.08']];
  $('#loom-tasters').innerHTML=teasers.map(([i,name,caption])=>`<button data-taster="${i}"><img src="${esc(art(graphs[i]))}" alt=""><strong>${name}</strong><span>${caption} ↗</span></button>`).join('');
  for(const b of $$('[data-taster]'))b.onclick=safe(()=>openEntry(graphs[+b.dataset.taster]));
}
const loomPanel=wireLoom({getViewer:()=>viewer,stop:()=>journey.stop(),render:()=>renderGeometry(true),flush:flushVariation,safe});

function renderCatalogue(){
  if(!catalogue)return;
  // Keep both independent pagers in sync when switching studies.
  $('#loom-browser').hidden=scope!=='loom';
  const sweep=scope==='loom'&&loomGroup==='Roll sweep';
  const atlas=scope==='loom'&&loomGroup==='Graph atlas';
  const picks=scope==='loom'&&loomGroup==='New graphs';
  $('#loom-scope-info').textContent=graphGroup()?graphReport.kept.toLocaleString()+' graphs · 70° child roll':study.attempted.toLocaleString()+' roll trials · '+study.duplicates+' repeats filtered';
  $('#graph-atlas').hidden=!atlas;
  const compare=scope==='loom'&&loomGroup==='Same dimension';
  $('#loom-comparison').hidden=!compare;
  $('#loom-sweep').hidden=!sweep;
  $('#filter').hidden=$('#tag-filter').hidden=sweep||atlas;
  const rollPage=getSweepPage(sweep),page=getAtlasPage(atlas)??rollPage;
  let entries=scope==='studies'?startingPoints:page?page.entries:picks?graphs:compare?equalDimensionEntries():scope==='loom'?looms.filter(loomGroups[loomGroup]):scope==='constructions'?newTemplates:scope==='families'?templates.filter(e=>!familyFilter||e.config.design.familyId===familyFilter):scope==='sources'?earlierTemplates:scope==='mined'?mined.filter(e=>$('#show-dismissed').checked||!isDismissed(e)):scope==='favourites'?[...studyCollection.favourites,...saved.filter(e=>curation.isFavourite(e.contentHash))]:scope==='all'?[...startingPoints,...templates,...earlierTemplates,...catalogue.candidates]:catalogue.shortlist.map(id=>catalogue.candidates.find(c=>c.id===id)).filter(Boolean);
  const query=$('#filter').value.toLowerCase().trim(),tag=$('#tag-filter').value;
  if(!page)entries=entries.filter(c=>(!tag||entryTags(c).includes(tag))&&(!query||`${c.name} ${c.id} ${c.config?.family??c.detail} ${entryTags(c).join(' ')}`.toLowerCase().includes(query)));
  $('#collection-heading').textContent=scope==='studies'?'Spatial studies · six families':atlas?'Hopf Loom · graph atlas':picks?'The first twelve graphs':sweep?'Hopf Loom · roll sweep':compare?'Same dimension, different routes':scope==='loom'?'Hopf Loom · field selection':scope==='constructions'?'Three new ways to build a world':scope==='families'?(families.find(f=>f.id===familyFilter)?.name??`${families.length} families, ${templates.length} starting points`):scope==='sources'?'Earlier recipes · original shapes':scope==='curated'?'Places to begin':scope==='mined'?'Fresh from the mine':scope==='favourites'?'Your favourites':'The wider survey';$('#catalogue-count').textContent=page?`${page.total.toLocaleString()} ${atlas?'graphs':'recipes'}`:scope==='mined'?`Showing ${Math.min(displayLimit,entries.length)} of ${entries.length} finds`:`${entries.length} structures`;$('#mined-count').textContent=mined.filter(e=>!isDismissed(e)).length;$('#favourite-count').textContent=studyCollection.favourites.length+saved.filter(e=>curation.isFavourite(e.contentHash)).length;
  const dismissedCount=mined.filter(isDismissed).length;$('#curation-toolbar').hidden=scope!=='mined';$('#dismissed-count').textContent=dismissedCount?`${dismissedCount} dismissed.`:'';$('#restore-dismissed').hidden=!dismissedCount;
  $('#catalogue-grid').innerHTML=entries.slice(0,displayLimit).map((c,i)=>card(c,i,false,scope==='mined')).join('')||`<div class="empty">${scope==='favourites'?'Heart a card to keep it here and in My finds.':scope==='mined'&&dismissedCount?'No visible finds match. Show dismissed to review hidden results.':'No structures here yet. Try another filter or start a mining run.'}</div>`;
  const remaining=Math.max(0,entries.length-displayLimit);$('#load-more').hidden=!remaining;$('#load-more').textContent=`Show next ${Math.min(24,remaining)} · ${remaining} remaining ↓`;$('#show-all-results').hidden=scope!=='mined'||!remaining||entries.length>500;$('#show-all-results').textContent=`Show all ${entries.length} finds`;bindCards($('#catalogue-grid'),entries);
}
function setScope(value){scope=value;displayLimit=24;$$('[data-scope]').forEach(b=>b.classList.toggle('active',b.dataset.scope===scope));renderCatalogue();}
$$('[data-scope]').forEach(b=>b.onclick=()=>setScope(b.dataset.scope));$('#filter').oninput=renderCatalogue;$('#tag-filter').onchange=renderCatalogue;$('#load-more').onclick=()=>{displayLimit+=24;renderCatalogue();};
$('#show-all-results').onclick=()=>{displayLimit=Math.max(displayLimit,mined.length);renderCatalogue();};
$('#show-dismissed').onchange=renderCatalogue;$('#restore-dismissed').onclick=safe(()=>{curation.restoreAllDismissed();refreshCuration();notify('Dismissed finds restored.');});
window.addEventListener('storage',safe(async event=>{
  if(event.key===null||event.key===studyKey){studyCollection.load();refreshCuration();}
  if(![null,COLLECTION_KEY,CURATION_KEY].includes(event.key))return;
  saved=[...await loadCollection()];curation.load();curationReady=true;refreshCuration();
}));
function renderSaved(){
  const all=[...studyCollection.items,...saved];
  $('#saved-count').textContent=all.length;$('#saved-empty').hidden=!!all.length;$('#export-collection').disabled=!all.length;
  $('#saved-grid').innerHTML=all.map((c,i)=>card(c,i,true)).join('');bindCards($('#saved-grid'),all);
  $$('[data-remove]').forEach(b=>b.onclick=()=>{const entry=saved.find(r=>r.id===b.dataset.remove);dialog('Remove this find?',`<p>${esc(entry.name)} will be removed from this browser’s collection.</p><button id="confirm-remove">Remove saved find</button>`);$('#confirm-remove').onclick=safe(async()=>{saved=await removeRecord(entry.id);refreshCuration();$('#dialog').close();notify('Saved find removed.',{undo:async()=>{saved=await saveRecord(entry);refreshCuration();}});});});
}
function updateHeading(){const family=familyOf(config);$('#find-name').textContent=sourceRecord?.name??selected?.name??config.name;$('#find-family').textContent=family?.name??config.family?.replaceAll('-',' ')??'RECURSIVE SPATIAL STRUCTURE';$('#find-tags').textContent=tagsFor(config).join(' · ');$('#find-description').textContent=family?.description??selected?.description??'';renderStageSequence();renderNoveltyExplanation();}
function describeDifference(d){
  const labels={
    'planarity':['More spread through three dimensions','A flatter arrangement'],
    'elongation':['A rounder overall spread','A more elongated arrangement'],
    'mean-contraction':['Smaller child copies','Larger child copies'],
    'scale-variation':['More even copy sizes','More variation in copy sizes'],
    'anisotropy':['Less stretching within each copy','More stretching within each copy'],
    'reflection-fraction':['Fewer reflected copies','More reflected copies'],
    'mean-branching':['Fewer descendants per type','More descendants per type'],
    'branching-variation':['More even branching','More uneven branching'],
    'retained-seed-cycles':['Fewer loops in the retained seed graph','More loops in the retained seed graph'],
    'retained-seed-junctions':['Fewer seed junctions','More seed junctions'],
    'observed-linked-cycle-pairs':['Fewer detected linked seed pairs','More detected linked seed pairs'],
    'observed-root-linked-cycle-pairs':['Fewer linked pairs at the initial placements','More linked pairs at the initial placements'],
    'retained-seed-components':['Fewer separate seed pieces','More separate seed pieces'],
    'effective-type-count':['Fewer distinct recursive types','More distinct recursive types'],
    'radial-variation':['A more even spread around the centre','A more varied spread around the centre'],
    'radial-fourth-moment':['Less weight in the outer regions','More weight in the outer regions'],
    'radial-sixth-moment':['Less weight at the farthest reaches','More weight at the farthest reaches'],
  };
  return labels[d.name]?.[d.difference>0?1:0]??d.label??d.name;
}
function renderNoveltyExplanation(){
  const box=$('#novelty-explanation'),e=selected?.noveltyExplanation;
  box.hidden=!e;if(!e)return;
  const original=JSON.stringify(config)===JSON.stringify(baseConfig);
  box.innerHTML=`<h3>What made this find different?</h3><p class="small">${original?'Compared with the recipes in the archive and starting set before this batch.':'These measurements describe the source find, before your edits.'} A search guide, not a claim that nobody has seen it before.</p>${e.nearest?`<p class="small">Closest measured neighbour: ${esc(e.nearest.name??e.nearest.id)} · distance ${Number(e.nearest.distance).toFixed(3)}.</p>`:''}<ul>${(e.differences??[]).slice(0,3).map(d=>`<li>${esc(describeDifference(d))}</li>`).join('')}</ul><p class="small">Evaluator: ${esc(e.evaluator??selected.miningDescriptorVersion??'unversioned')}${e.unassessedFeatures?.length?` · ${e.unassessedFeatures.length} measurements unassessed`:''}. Linking checks describe finite seed curves, not the infinite fractal.</p>`;
}
async function openEntry(entry){
  if(!entry)throw new Error('This structure could not be found.');if(exportBusy)return notify('Finish or cancel the GIF before changing structure.');
  if(entry.study)return studyView.open(entry.study);
  studyView.clearCurrent();
  if(navigation.current!=='explore')returnView=navigation.current==='study'?'catalogue':navigation.current;$('#back-results').textContent=returnView==='collection'?'← Back to My finds':'← Back to results';
  if(!loadingShared&&location.hash.startsWith('#share='))history.replaceState(null,'','#explore');
  if(gifURL){URL.revokeObjectURL(gifURL);gifURL=null;}$('#gif-status').textContent='Portable preview · 360 × 640 · 12 seconds';clearTimeout(variationTimer);variationDirty=false;++renderTicket;journey?.stop();selected=entry;sourceRecord=entry.schema?entry:null;baseConfig=clone(entry.config);config=clone(baseConfig);activeSettings=clone(entry.journeySettings??{});
  for(const [id,value]of [['twist',0],['scale',100],['spacing',100]])$('#'+id).value=value;updateVariationLabels();updateHeading();
  const connected=!!validateScaffold(config)?.valid;$('#scale-label').hidden=$('#spacing-label').hidden=connected;renderFamilyControls();
  const selectedFamily=familyOf(config);if(selectedFamily?.id===LOOM_ID)selectPanel('shape');$('#variation-help').textContent=selectedFamily?(selectedFamily.version==='v1'?'An earlier recipe, preserved with its original controls and rules.':selectedFamily.version==='v3'?`${selectedFamily.description} Change attachment or recurrence controls to explore its rules; Unrestricted permits departures from symmetry.`:'Symmetry keeps corresponding copies moving together, including both alternating stages. Choose Unrestricted to break that balance.'):connected?'Roll the smaller copies around their shared edges. Their joining points stay aligned.':'Change child orientation, scale and spacing. The original recipe stays available.';
  $('#component').innerHTML='<option value="">All components</option>'+config.components.map(c=>`<option value="${esc(c.id)}">${esc(c.label??c.id)}</option>`).join('');$('#route').innerHTML='<option value="">Choose automatically</option>';
  selectValue('#cycles',activeSettings.requestedCycles??activeSettings.cycles??3);selectValue('#duration',activeSettings.seconds??24);$('#viewpoint').value=activeSettings.view??config.presentation?.view??'iso';$('#palette').value=activeSettings.palette??config.presentation?.palette??'generation';
  $('#material option[value="sculpture"]').disabled=config.constructionMode==='condensation'||selectedFamily?.id===LOOM_ID;$('#material').value=activeSettings.material??(['solid','wireframe','sculpture'].includes(config.presentation?.material)?config.presentation.material:config.presentation?.kind==='sculpture'?'sculpture':'solid');if($('#material option[value="sculpture"]').disabled&&$('#material').value==='sculpture')$('#material').value='solid';selectValue('#depth',activeSettings.loomDepth??config.presentation?.depth??($('#material').value==='sculpture'?5:2));$('#generations').value=config.presentation?.generations??'all';if(selectedFamily?.id===LOOM_ID){$('#generations').value=activeSettings.loomGenerations??'last';prepareLoomControls();}else loomPanel.configure(config);$('#portrait').checked=!!activeSettings.portrait;$('#stage').classList.toggle('portrait',$('#portrait').checked);go('explore',{top:true,...(entry.graphTrial?{hash:'#graph-'+entry.graphTrial}:entry.trial?{hash:'#trial-'+entry.trial}:Number.isInteger(entry.studyIndex)?{hash:'#loom-'+(entry.studyIndex+1)}:{})});await renderGeometry(true);
}
function selectValue(selector,value){const el=$(selector),text=String(value);if(![...el.options].some(o=>o.value===text)){const option=document.createElement('option');option.value=text;option.textContent=selector==='#duration'?`${text} seconds`:text;el.append(option);}el.value=text;}
function updateVariationLabels(){$('#twist-value').textContent=$('#twist').value+'°';$('#scale-value').textContent=(+$('#scale').value/100).toFixed(2)+'×';$('#spacing-value').textContent=(+$('#spacing').value/100).toFixed(2)+'×';}
function renderFamilyPicker(){
  $('#family-picker').innerHTML=families.map((family,i)=>`<button class="family-choice" data-family="${esc(family.id)}"><span class="family-number">${family.version==='v4'?'NEW · ':''}${String(i+1).padStart(2,'0')}${family.id==='alternating'?' · A → B → A':''}</span><strong>${esc(family.name)}</strong><span>${esc(family.description)}</span><b>Explore recipes ↗</b></button>`).join('');
  $$('[data-family]').forEach(button=>button.onclick=()=>{familyFilter=button.dataset.family;$('#filter').value='';$('#tag-filter').value='';if(familyFilter===LOOM_ID)resetLoomGroup();setScope(familyFilter===LOOM_ID?'loom':'families');$$('[data-family]').forEach(b=>b.classList.toggle('active',b===button));$('#mine-origin').value='family:'+familyFilter;sessionView?.changedOrigin();$('#collection-heading').scrollIntoView({behavior:'smooth',block:'start'});});
  $('#show-families').onclick=()=>{familyFilter='';$('#filter').value='';$('#tag-filter').value='';$$('[data-family]').forEach(b=>b.classList.remove('active'));setScope('families');$('#collection-heading').scrollIntoView({behavior:'smooth',block:'start'});};
}
function prepareLoomControls(){
  loomPanel.configure(config);
  const routes=listJourneyCycles(config).routes;
  $('#route').innerHTML=routes.map((r,i)=>`<option value="${i}" data-cycle="${esc(r.cycleId)}" data-root="${r.rootIndex}" ${activeSettings.cycleId===r.cycleId?'selected':''}>${esc(r.label)}</option>`).join('');
}
function renderFamilyControls(){
  const family=familyOf(baseConfig);$('#generic-controls').hidden=!!family;$('#family-controls').hidden=!family;
  $('#family-controls').innerHTML=family?family.controls.map(control=>{
    const value=family.parameters[control.key]??control.default??family.defaults?.[control.key];
    return control.type==='select'?`<label>${esc(control.label)}<select aria-label="${esc(control.label)}" data-family-control="${esc(control.key)}">${control.options.map(option=>`<option value="${esc(option.value)}" ${String(option.value)===String(value)?'selected':''}>${esc(option.label)}</option>`).join('')}</select></label>`:`<label>${esc(control.label)} <output data-family-value="${esc(control.key)}">${esc(value)}${family.version==='v4'&&/roll/i.test(control.key)?'°':''}</output><input aria-label="${esc(control.label)}" data-family-control="${esc(control.key)}" type="range" min="${control.min}" max="${control.max}" step="${control.step??.01}" value="${value}"></label>`;
  }).join(''):'';
  $$('[data-family-control]').forEach(input=>input.oninput=()=>{variationDirty=true;
    if(family.id===LOOM_ID){
      // A child's roll becomes visible only after that child is replaced.
      const depth={returnRoll:3,roll:2,pattern:2,alternate:2}[input.dataset.familyControl];
      if(depth&&+$('#depth').value<depth){$('#depth').value=String(depth);$('#generations').value='last';}
    }
    const output=$$('[data-family-value]').find(o=>o.dataset.familyValue===input.dataset.familyControl);if(output)output.textContent=input.value+(family.version==='v4'&&/roll/i.test(input.dataset.familyControl)?'°':'');clearTimeout(variationTimer);variationTimer=setTimeout(safe(applyVariation),180);});
}
function readFamilyParameters(family){
  const parameters={...family.parameters};
  for(const input of $$('[data-family-control]')){const control=family.controls.find(c=>c.key===input.dataset.familyControl);parameters[control.key]=control.type==='select'?(control.options.find(o=>String(o.value)===input.value)?.value??input.value):Number(input.value);}
  return parameters;
}
function updateComponentOptions(){const current=$('#component').value;$('#component').innerHTML='<option value="">All components</option>'+config.components.map(c=>`<option value="${esc(c.id)}">${esc(c.label??c.id)}</option>`).join('');if(config.components.some(c=>c.id===current))$('#component').value=current;}
function renderStageSequence(){
  const stages=Array.isArray(config.stages)?config.stages.filter(s=>s&&config.components.some(c=>c.id===s.type)):[];$('#stage-sequence').hidden=stages.length<2;
  $('#stage-sequence').innerHTML=stages.length>1?`<span class="sequence-label">AT SUCCESSIVE SCALES</span>${[...stages,stages[0]].map((stage,i)=>`${i?'<span aria-hidden="true">→</span>':''}<span class="stage-chip ${i===0?'active':''}" data-stage-type="${esc(stage.type)}">${esc(stage.label??`Stage ${stage.type}`)}</span>`).join('')}`:'';
}
function highlightStage(frame){$$('[data-stage-type]').forEach(chip=>chip.classList.toggle('active',chip.dataset.stageType===frame.stage?.type));}
async function applyVariation(){variationDirty=false;if(/^#(share=|loom-|trial-|graph-)/.test(location.hash))history.replaceState(null,'','#explore');const previousLayout=config.design?.parameters?.layout;const family=familyOf(baseConfig);config=family?createFamily(family.id,readFamilyParameters(family),{version:family.version}):varyConfig(baseConfig,{twist:+$('#twist').value*Math.PI/180,scale:+$('#scale').value/100,spacing:+$('#spacing').value/100});delete activeSettings.cycleId;delete activeSettings.rootIndex;$('#route').innerHTML='<option value="">Choose automatically</option>';updateComponentOptions();if(family?.id===LOOM_ID){$('#component').value='';prepareLoomControls();}sourceRecord=null;updateHeading();$('#find-name').textContent=`${family?.id===LOOM_ID?config.name:family&&config.stages?.length>1?config.stages.map(stage=>(stage.label??('Stage '+stage.type)).replace(/^Stage [A-Z] · /,'')).join(' → '):selected.name} · variation`;await renderGeometry(family?.id===LOOM_ID&&config.design.parameters.layout!==previousLayout);}
async function flushVariation(){clearTimeout(variationTimer);if(variationDirty)await applyVariation();else await renderPromise;}
for(const id of ['twist','scale','spacing'])$('#'+id).oninput=()=>{variationDirty=true;updateVariationLabels();clearTimeout(variationTimer);variationTimer=setTimeout(safe(applyVariation),160);};
$('#reset-variation').onclick=safe(()=>openEntry(selected));
function renderGeometry(fit=false){return renderPromise=buildGeometry(fit);}
async function buildGeometry(fit=false){
  if(!config)return;
  const leavingLinks=loomPanel.active;
  loomPanel.exit();loomPanel.syncDepth();
  if(leavingLinks)fit=true;
  const sculpted=$('#material').value==='sculpture';$('#generations').disabled=sculpted;$('#palette').disabled=sculpted;const ticket=++renderTicket;journey.stop();$('#geometry-status').textContent='Building the finite generations…';$('#journey-status').textContent='Follow a repeating branch inward, then return to the whole.';$('#journey-notice').hidden=true;
  const loom=config.family===LOOM_ID&&config.components.length===2;
  // Name each final interval by the layout that produced it in the viewer.
  const layout=loom?$('#component').value:'';
  const g=$('#generations').value,result=await compute(clone(config),{depth:sculpted?0:+$('#depth').value,generations:sculpted?'all':['all','last'].includes(g)?g:[+g],samples:32,maxCurves:3000,maxPoints:95000,maxNodes:30000});if(ticket!==renderTicket)return;
  if(loom&&result.curves.kind==='loom-instances'){
    const packed=result.curves;
    for(const b of packed.batches)b.component=packed.types[Math.max(0,b.generation-1)%2];
    if(layout){
      packed.batches=packed.batches.filter(b=>b.generation>0&&b.component===layout);
      packed.length=packed.batches.reduce((n,b)=>n+b.length,0);
    }
  }
  const analysis=result.analysis;let sculptureStats;if($('#material').value==='sculpture'){sculptureStats=attachSculpture(viewer,config,{fit:false,resolution:56,radiusVoxels:1,color:'#bd956a',depth:+$('#depth').value,type:$('#component').value||undefined,colorBy:$('#palette').value});}else viewer.setCurves(result.curves,{mode:$('#material').value,colorBy:$('#palette').value,thickness:config.presentation?.thickness??(config.family==='edge-scaffold'?.035:.025),components:$('#component').value?new Set([$('#component').value]):null});if(fit)viewer.fit($('#viewpoint').value);
  $('#geometry-status').textContent=sculptureStats?`Finite sampled envelope · ${sculptureStats.pointCount?.toLocaleString()??''} samples · depth ${sculptureStats.effectiveDepth??$('#depth').value} · surface thickness is a display choice`:`${result.curves.length.toLocaleString()} paths · complete depth ${result.preview?.effectiveDepth??$('#depth').value}${result.preview?.reduced?' · depth reduced to keep every copy':''}`;$('#stage-readout').textContent=`${config.components.length} TYPE${config.components.length===1?'':'S'} / ${config.rules.length} MAPS`;
  $('#formula').textContent=config.constructionMode==='condensation'?'Kᵢ = Cᵢ ∪ ⋃ (AᵢⱼKⱼ + tᵢⱼ)':'Kᵢ = ⋃ (AᵢⱼKⱼ + tᵢⱼ)';
  $('#rule-description').textContent=`${config.components.length} seed types, ${config.rules.length} affine maps. ${config.constructionMode==='condensation'?'Seed curves remain at each generation.':'Each generation replaces the previous one; showing all levels adds context to the preview.'} Each A is a 3 × 3 matrix and t is a translation.`;
  const symmetry=verifyFamilySymmetry(config),connections=verifyPortConnections(config);
  $('#math-facts').textContent=`${analysis.contractive?'Contraction checked numerically.':'Contraction not certified.'} ${symmetry.valid?`Symmetry checked numerically across seeds, maps and starting placements (${symmetry.order} group actions). `:''}${connections.valid&&connections.allEdgesCovered?'Every graph edge has an endpoint-aligned child copy.':analysis.connectivity?.pathConnected?'Port-aligned construction: connected limit under the construction assumptions.':'Limit connectivity remains unassessed.'}`;
  const family=familyOf(config),facts=$('#construction-facts');facts.hidden=family?.version!=='v3';facts.textContent='';
  if(family?.id===LOOM_ID){
    showLoomFacts(config);
    $('#geometry-status').textContent=result.curves.length.toLocaleString()+' segments · complete depth '+result.preview.effectiveDepth;
  }
  if(family?.id==='woven-edges')facts.textContent=`${family.parameters.subdivisions} child intervals per original edge · ${config.components.length} recursive stage${config.components.length===1?'':'s'}. ${connections.valid?'Every child joins the actual endpoints of its interval.':'Endpoint attachment checks did not pass.'} Changing subdivisions rebuilds the joins as well as the copy sizes.`;
  if(family?.id==='polyhedral-ports'){
    const attachment=verifyPolyhedralAttachments(config);
    facts.textContent=attachment.valid?'Child attachments checked against the stored spatial frame. Copies grow from multiple spatial sites, with the parent frame retained. This does not classify all tunnels or intersections.':'The stored child attachments could not be verified. The explicit recipe still defines the displayed structure.';
  }
  if(family?.id==='threaded-rings'){
    const threading=verifyThreading(config),pairs=threading.pairs??[],linked=pairs.filter(pair=>pair.reliable&&Math.abs(pair.linkNumber??pair.value)>0).length;
    facts.textContent=`${threading.verified?`${linked} of ${pairs.length} checked parent–child pairs have nonzero linking.`:'Parent–child linking checks are incomplete.'} These checks use the actual polygonal loops. They do not prove that every deeper loop is disjoint from every other loop.`;
  }
}
for(const id of ['depth','generations','material','palette','component'])$('#'+id).onchange=safe(async()=>{
  if(config.family===LOOM_ID){
    if(id==='component'&&$('#component').value){
      $('#generations').value='all';
      if(+$('#depth').value<2)$('#depth').value='2';
    }
    if(id==='depth'||id==='generations')$('#component').value='';
  }
  await renderGeometry(false);
});$('#fit-view').onclick=()=>{journey.stop();viewer.fit($('#viewpoint').value);};
function loomSettings(){
  return config?.family===LOOM_ID?{loomDepth:+$('#depth').value,loomGenerations:$('#generations').value}:{};
}
function journeyOptions(){const route=$('#route').selectedOptions[0];return {...activeSettings,...loomSettings(),cycles:+$('#cycles').value,requestedCycles:+$('#cycles').value,seconds:+$('#duration').value,palette:$('#palette').value,view:$('#viewpoint').value,material:$('#material').value,...(route?.dataset.cycle?{cycleId:route.dataset.cycle,rootIndex:+route.dataset.root}:{})};}
async function prepareJourney(){
  await flushVariation();if(!config)throw new Error('Choose a structure first.');if(loomPanel.active)await renderGeometry(true);const result=await journey.prepare(config,journeyOptions());if(!result.supported)return result;activeSettings=journey.getSettings();
  $('#route').innerHTML=result.cycles.map((route,i)=>`<option value="${i}" data-cycle="${esc(route.cycleId)}" data-root="${route.rootIndex}" ${route.cycleId===activeSettings.cycleId&&route.rootIndex===activeSettings.rootIndex?'selected':''}>${esc(route.label)}</option>`).join('');return result;
}
$('#play-journey').onclick=safe(async()=>{await flushVariation();if(journey.isPlaying)journey.pause();else{if(!journey.isReady)await prepareJourney();journey.play();}});$('#free-explore').onclick=()=>{journey.stop();viewer.resize();};$('#journey-seek').oninput=()=>journey.seek(+$('#journey-seek').value/1000);
for(const id of ['route','cycles','duration','viewpoint'])$('#'+id).onchange=safe(async()=>{if(journey.isReady){const playing=journey.isPlaying;await prepareJourney();if(playing)journey.play();}else if(id==='viewpoint')viewer.fit($('#viewpoint').value);});
$('#portrait').onchange=safe(async()=>{$('#stage').classList.toggle('portrait',$('#portrait').checked);viewer.resize();if(journey.isReady){const playing=journey.isPlaying;await prepareJourney();if(playing)journey.play();}else viewer.fit($('#viewpoint').value);});
function onJourneyState(state){const ready=['ready','playing','paused'].includes(state.status);$('#journey-seek').disabled=exportBusy||!ready;$('#play-journey').textContent=state.status==='playing'?'Ⅱ Pause journey':ready?'▶ Play journey':'▶ Recursive journey';$('#stage-mode').textContent=ready?'RECURSIVE JOURNEY / INWARD + RETURN':'EXPLORE / DRAG TO ORBIT';if(!ready)$('#journey-seek').value='0';if(!ready&&config)$('#stage-readout').textContent=`${config.components.length} TYPE${config.components.length===1?'':'S'} / ${config.rules.length} MAPS`;$('#journey-status').textContent=state.message;$('#journey-notice').hidden=!state.notices?.length;$('#journey-notice').textContent=(state.notices??[]).join(' ');}
async function currentRecord(metadata={}){await flushVariation();if(!config)throw new Error('Choose a structure first.');return createRecord({config,name:sourceRecord?.name??$('#find-name').textContent,tags:sourceRecord?.tags??tagsFor(config),notes:sourceRecord?.notes??'',parentId:sourceRecord?sourceRecord.parentId:selected.id,createdAt:sourceRecord?.createdAt,journeySettings:{...(journey.isReady?journey.getSettings():journeyOptions()),...loomSettings(),portrait:$('#portrait').checked,material:$('#material').value},...metadata});}
$('#save-find').onclick=safe(async()=>{
  await flushVariation();
  journey.pause();dialog('Keep this discovery',`<form id="save-form"><label>Name<input id="save-name" maxlength="160" required value="${esc(sourceRecord?.name??$('#find-name').textContent)}"></label><label>Tags, separated by commas<input id="save-tags" value="${esc((sourceRecord?.tags??tagsFor(config)).join(', '))}"></label><label>Field notes<textarea id="save-notes" maxlength="8000" rows="3" placeholder="What caught your eye?">${esc(sourceRecord?.notes??'')}</textarea></label><p class="small">Saved in this browser with its exact rules and recursive journey. Download JSON for a portable backup.</p><button class="primary" type="submit">Save to My finds</button></form>`);
  $('#save-form').onsubmit=e=>{e.preventDefault();safe(async()=>{const record=await currentRecord({name:$('#save-name').value,tags:$('#save-tags').value.split(',').map(t=>t.trim()).filter(Boolean),notes:$('#save-notes').value});const savingConfig=config;saved=await saveRecord(record);if(config===savingConfig){sourceRecord=record;updateHeading();}refreshCuration();$('#dialog').close();notify('Saved to My finds. The source recipe is unchanged.');})();};
});
$('#export-recipe').onclick=safe(async()=>{const record=await currentRecord();download(record,filename(record.name)+'.json');});
$('#share-find').onclick=safe(async()=>{
  await flushVariation();
  journey.pause();if(!journey.isReady)await prepareJourney();const record=await currentRecord(),url=await buildShareURL(record,location.href);
  dialog('Share the recursive journey',`<p>This link contains the exact recipe and viewing settings. Anyone with the link can explore it and make a variation. ${journey.isReady?'Its recursive animation is ready to play.':'A recursive camera route is unavailable for this structure; it opens in free exploration.'}</p><label>Discovery link<textarea id="share-url" rows="4" readonly>${esc(url)}</textarea></label><div class="button-row"><button id="copy-link" class="primary">Copy link</button><a class="button" id="open-share" href="${esc(url)}" target="_blank" rel="noopener">Open shared view ↗</a><button id="share-json">Save JSON</button></div><p class="small">No account or video upload needed. Sharing does not add this find to the public catalogue.</p>`);
  $('#copy-link').onclick=safe(async()=>{try{await navigator.clipboard.writeText(url);notify('Discovery link copied.');}catch{$('#share-url').select();notify('Select and copy the link shown here.');}});$('#share-json').onclick=()=>download(record,filename(record.name)+'.json');
});
function exportLock(locked){exportBusy=locked;$$('.inspector input,.inspector select,.explore-heading button,.playbar button,.playbar input,#fit-view,#import-button,#loom-bar button,#loom-bar select,#reset-variation,#loom-png').forEach(el=>el.disabled=locked);$('#save-gif').disabled=locked;$('#cancel-gif').hidden=!locked;$('#gif-progress').hidden=!locked;if(!locked){$('#generations').disabled=$('#palette').disabled=$('#material').value==='sculpture';}}
$('#save-gif').onclick=safe(async()=>{
  await flushVariation();
  if(!journey.isReady){const result=await prepareJourney();if(!result.supported)throw new Error(result.message);}gifAbort=new AbortController();exportLock(true);
  try{const blob=await exportJourneyGif(journey,{seconds:12,fps:10,width:360,height:640,signal:gifAbort.signal,onProgress:p=>{$('#gif-progress').value=p.fraction;$('#gif-status').textContent=`${p.phase} · ${p.completed} / ${p.total} frames`;}});download(blob,filename($('#find-name').textContent)+'.gif');$('#gif-status').textContent=`GIF ready · ${(blob.size/1048576).toFixed(1)} MB · 360 × 640 · 12 seconds`;if(gifURL)URL.revokeObjectURL(gifURL);gifURL=URL.createObjectURL(blob);const again=document.createElement('a');again.href=gifURL;again.download=filename($('#find-name').textContent)+'.gif';again.textContent='Download GIF again';again.className='button';$('#gif-status').append(document.createElement('br'),again);notify('Animated GIF downloaded.');}
  catch(error){$('#gif-status').textContent=error.name==='AbortError'?'GIF cancelled. Preview restored.':error.message;if(error.name!=='AbortError')throw error;}
  finally{exportLock(false);gifAbort=null;$('#journey-seek').disabled=!journey.isReady;}
});$('#cancel-gif').onclick=()=>gifAbort?.abort();
$('#import-button').onclick=()=>$('#import-file').click();
$('#import-file').onchange=safe(async()=>{const file=$('#import-file').files[0];$('#import-file').value='';if(!file)return;if(file.size>8*1024*1024)throw new Error('Import is limited to 8 MiB.');const parsed=JSON.parse(await file.text());if(parsed.schema===studySchema)return studyView.open(readRecipe(parsed));if(parsed.schema==='fractal-mine-export-v1'&&Array.isArray(parsed.records)){if(parsed.records.length>256)throw new Error('Import is limited to 256 records.');const records=await Promise.all(parsed.records.map(r=>r?.schema===studySchema?{...readRecipe(r),favourite:r.favourite===true}:importRecord(r,{allowRawConfig:false})));for(const record of records){if(record.schema===studySchema)studyCollection.change(record);else saved=await saveRecord(record);}refreshCuration();go('collection');notify(`Imported ${records.length} recipes.`);}else{const record=await importRecord(parsed);await openEntry(record);notify('Recipe opened. Save it to keep it in My finds.');}});
$('#export-collection').onclick=()=>download({schema:'fractal-mine-export-v1',records:[...saved,...studyCollection.records]},'fractal-mine-collection.json');
$('#open-mining').onclick=()=>{$('#mine-origin').value='family:'+LOOM_ID;sessionView.changedOrigin();$('#mine-panel').scrollIntoView({behavior:'smooth',block:'center'});};$('#mine-this').onclick=safe(async()=>{await flushVariation();go('catalogue');sessionView?.useCurrentFind();const mode=familyOf(config)?.parameters.symmetryMode;if(mode){$('#mine-symmetry').value=mode;$('#symmetry-help').textContent=symmetryHelp[mode];}$('#mine-panel').scrollIntoView({behavior:'smooth',block:'center'});});
const symmetryHelp={prefer:'Mostly balanced arrangements, with room for unexpected departures.',strict:'Only candidates that pass the rotational symmetry checks enter the results.',unrestricted:'Explore freely, with no symmetry requirement.'};
$('#mine-symmetry').onchange=()=>{$('#symmetry-help').textContent=symmetryHelp[$('#mine-symmetry').value];};
sessionView=createSessionView({
  getContext(origin){
    const parents=origin==='family:'+LOOM_ID?($('#mine-rule-mode').value==='graphs'?graphs:looms):origin==='current'?(selected&&config?[{id:selected.id,name:selected.name,config:clone(config)}]:[]):origin==='new-rules'?newTemplates:origin==='families'?originalTemplates:origin==='all-families'?families.flatMap(f=>templates.filter(e=>e.config.design.familyId===f.id).slice(0,2)):origin.startsWith('family:')?templates.filter(e=>e.config.design.familyId===origin.slice(7)):catalogue.shortlist.map(id=>catalogue.candidates.find(c=>c.id===id)).filter(Boolean);
    return {catalogue,saved,parents};
  },
  flushVariation,onBusy:busy=>{searchBusy=busy;},
  async onFinds(finds){mined=finds;await Promise.all(mined.map(entryKey));renderCatalogue();},
  onComplete(){$('#filter').value='';$('#tag-filter').value='';setScope('mined');$('#collection-heading').scrollIntoView({behavior:'smooth',block:'start'});},
  notify,download,dialog,
});
async function loadShared(){if(!location.hash.startsWith('#share='))return false;const record=await decodeShare(location.hash);loadingShared=true;try{await openEntry(record);await prepareJourney();notify('Shared discovery opened. Explore its structure or play an available recursive journey.');return true;}finally{loadingShared=false;}}
async function linkedLoom(){
  const graph=/^#graph-(\d{1,5})$/.exec(location.hash);
  if(graph){
    const n=Number(graph[1]),pick=graphs.find(e=>e.graphTrial===n);
    if(pick)return pick;
    const row=(await loadAtlas()).find(r=>r.trial===n);
    if(!row){notify('This trial was filtered out of the graph survey.');return null;}
    return graphEntry(row);
  }
  const trial=/^#trial-(\d{1,5})$/.exec(location.hash);
  if(trial)return trialEntry(Number(trial[1]));
  const match=/^#loom-(\d{1,2})$/.exec(location.hash);
  return match?looms[Number(match[1])-1]:null;
}
const atlasLink=()=>/^#atlas(?:\?|$)/.test(location.hash);
const atlasParams=()=>new URLSearchParams(location.hash.split('?')[1]??'');
window.addEventListener('hashchange',safe(async()=>{if(await studyView.linked(location.hash))return;if(atlasLink())await openAtlas(atlasParams());else if(location.hash.startsWith('#share='))await loadShared();else {const e=await linkedLoom();if(e)await openEntry(e);}}));document.addEventListener('visibilitychange',()=>{if(document.hidden&&!exportBusy)journey?.pause();});
try{
  const requestedView=location.hash.slice(1);
  viewer=new LoopViewer($('#viewer'));fullscreen=new ViewerFullscreen($('.scene-column'),$('#fullscreen-view'),{onResize:()=>viewer.resize()});journey=new RecursiveJourney(viewer,{onState:onJourneyState,onFrame:frame=>{$('#journey-seek').value=String(Math.round(frame.progress*1000));$('#stage-readout').textContent=`GENERATION ${frame.generation.toFixed(1)} / ${frame.zoom.toFixed(1)}×`;highlightStage(frame);}});
  const response=await fetch(asset('catalogue.json'));if(!response.ok)throw new Error('The catalogue could not be loaded.');catalogue=await response.json();
  try{const migrated=await migrateLegacy();saved=[...migrated.records];if(migrated.migrated)notify(`Brought ${migrated.migrated} earlier discoveries into My finds.`);}catch(error){notify(error.message);try{saved=[...await loadCollection()];}catch{}}
  try{studyCollection.load();}catch(error){notify(error.message);}
  try{curation.load();curationReady=true;}catch(error){notify(error.message);}
  try{await sessionView.init();}catch(error){notify(error.message);}
  renderSaved();renderCatalogue();renderFamilyPicker();renderLoomTasters();const first=graphs[0];$('#featured-name').textContent=first.name;$('#featured-art').src=art(first);$('#featured').onclick=$('#start-exploring').onclick=safe(()=>openEntry(first));
  const preset=atlasLink()?atlasParams():null,target=await linkedLoom();
  if(target)await openEntry(target);else if(!await loadShared()){await openEntry(first);go(['explore','collection'].includes(requestedView)?requestedView:'catalogue');}navigation.start();
  if(preset)await openAtlas(preset);
  if(requestedView.startsWith('study-'))await safe(()=>studyView.linked('#'+requestedView,'replace'))();
}catch(error){notify(error.message);$('#catalogue-count').textContent='Could not open the project. '+error.message;console.error(error);}
