import {openSessionStore} from './sessions.js';
import {SESSION_LIMITS} from './session-data.js';
import {studySchema,studies} from './studies/catalogue.js';
import {searchArchive,sessionFinds,nextBatchSettings} from './session-results.js';

const ACTIVE_KEY='fractal-mine-active-session-v1';
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const compact=records=>records.map(({id,name,config})=>({id,name,config:structuredClone(config)}));
const parentsFrom=options=>options?.parents??options?.replayInput?.parents?.map(config=>({id:config.id,name:config.name,config}));

/** All durable writes happen before a worker starts or a completed batch is announced. */
export function createSessionView({getContext,onOrigin,onBrowse,flushVariation,onFinds,onComplete,onBusy,notify,download,dialog}) {
  let store,session,headers=[],worker,operation=false,running=null,unsaved=null,resumedParents=null,backedUpRunId=null,activationEpoch=0;
  const status=message=>{$('#mining-status').textContent=message;};
  const guarded=fn=>async(...args)=>{try{await fn(...args);}catch(error){notify(error.message);console.error(error);}};
  const exclusive=fn=>guarded(async(...args)=>{if(operation||running||unsaved)return;operation=true;lock();try{await fn(...args);}finally{operation=false;lock();}});
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('fractal-mine-sessions-v1'):null;
  $('#mining-sessions').innerHTML=`<div class="session-switch"><label>Mining session<select id="session-select" disabled><option>Opening saved sessions…</option></select></label><button id="session-new" disabled>New session</button></div><p id="session-summary" class="small" role="status">Opening browser storage…</p><details class="session-tools"><summary>Session history & backup</summary><div class="session-tool-body"><label>Session name<input id="session-name" maxlength="160" placeholder="Name this search"></label><div class="button-row"><button id="session-rename">Rename</button><button id="session-export">Export session ↓</button><button id="session-import">Import session ↗</button></div><input id="session-file" type="file" accept=".json,application/json" hidden><label>Browse batches<select id="session-run"><option value="">All batches</option></select></label><div class="button-row"><button id="session-repeat" disabled>Repeat in a new session</button><button id="session-receipt" disabled>Export batch receipt</button></div><p id="session-run-detail" class="small"></p><p class="small">Sessions stay in this browser. Export a backup to move computers or protect against cleared browser data. My finds and heart / dismiss preferences have their own browser storage.</p></div></details><div id="session-recovery" class="session-recovery" hidden><p class="small">This batch finished but could not be saved. Keep this page open until you have downloaded its recovery file or saved it.</p><div class="button-row"><button id="session-save-retry">Retry saving</button><button id="session-save-download">Download recovery file</button></div></div>`;
  const recoveryActions=$('#session-recovery .button-row');
  recoveryActions.insertAdjacentHTML('beforeend','<button id="session-save-fork">Save as a new session</button><button id="session-leave-unsaved" disabled>Leave batch with backup</button>');
  $('#mine-origin').closest('label').insertAdjacentHTML('afterend','<p id="mine-parent-context" class="small" hidden></p>');
  function parentContext(){
    const current=$('#mine-origin').value==='current',label=$('#mine-parent-context');label.hidden=!current;
    label.textContent=resumedParents?.length?`Continuing around ${resumedParents[0].name??resumedParents[0].config?.name??'the saved starting recipe'}. Use “Mine around this” in Explore to switch finds.`:'Starting from '+(getContext('current').parents[0]?.name??'the current find')+' in Explore.';
  }
  function ruleContext(){
    const origin=$('#mine-origin').value;
    const current=origin==='current'?(resumedParents?.[0]?.config??getContext(origin).parents[0]?.config):null;
    const family=current?.schema===studySchema?current.kind:current?.design?.familyId??(origin.startsWith('family:')?origin.slice(7):'');
    const loom=family==='hopf-loom'||current?.family==='hopf-loom';
    const spatial=Object.hasOwn(studies,family),symmetry=$('#mine-symmetry');
    onOrigin?.(family);
    const el=$('#mine-rule-mode');
    el.options[0].textContent=loom?'Mix layouts and alternate':'Explore new construction rules';
    el.options[1].textContent=loom?'Keep the starting layouts':'Stay within the starting family';
    el.options[2].hidden=!loom;
    if(!loom&&el.value==='graphs')el.value='family';
    symmetry.closest('label').hidden=$('#symmetry-help').hidden=spatial&&(family!=='sixfold'||el.value!=='explore');
    if(spatial){
      el.options[0].textContent='Explore the whole family';
      el.options[1].textContent='Vary the starting design';
      const [wide,near]={
        lobes:['Try joined tips, varying heights and free arrangements.','Keep the lobe rule and count. The original follows its height curve.'],
        sixfold:['Explore 160 placements and turn the inserts.','Keep the starting placements and vary the insert roll.'],
        parallax:['Try seeded routes, cycle counts and matching tips.','Keep the route type and mask order. Original masks vary by matching tips.'],
        compass:['Change the spoke count, radius and child roll.','Keep the spoke count and vary the radius and roll.'],
        borromean:['Change spine length and turn the ring copies.','Keep the spine length and vary the ring roll.'],
        bloom:['Change copy size, bend and rotation at all twelve vertices.','Make smaller changes to size, bend and rotation.']
      }[family];
      $('#rule-mode-help').textContent=(el.value==='explore'?wide:near)+' Compare shapes with previous finds in this family.';
      if(family==='sixfold')$('#symmetry-help').textContent=symmetry.value==='strict'?'Use only the ten placements with rotational symmetry.':symmetry.value==='prefer'?'Favour the ten symmetric placements.':'Use all 160 placements without preference.';
      return;
    }
    $('#symmetry-help').textContent={
      prefer:'Mostly balanced arrangements, with room for unexpected departures.',
      strict:'Only candidates that pass the rotational symmetry checks enter the results.',
      unrestricted:'Explore freely, with no symmetry requirement.'
    }[symmetry.value];
    if(loom&&el.value==='graphs'){
      $('#rule-mode-help').textContent='Grow linked frames on a grid. Try several placements per find and favour wiring that differs from earlier graphs. Each result starts with one layout.';
      return;
    }
    if(loom){
      $('#rule-mode-help').textContent=el.value==='explore'?'Try different linked layouts and pair them across generations. Every child keeps both attachment points.':'Keep the chosen layouts and vary the child rolls, turning patterns and spine lengths.';
      return;
    }
    $('#rule-mode-help').textContent=$('#mine-rule-mode').value==='explore'?'Switch between the three new mechanisms, as well as changing their attachment and recurrence rules. Earlier families keep their own compiler.':'Keep the starting mechanism while exploring its shape, attachment and recurrence choices.';
  }
  function lock() {
    const busy=operation||!!running||!!unsaved,remote=!!session?.activeRunId&&!running;
    onBusy(busy);
    for(const id of ['mine-origin','mine-rule-mode','mine-symmetry','mine-seed','mine-size','session-rename','session-name'])$('#'+id).disabled=!store||busy||remote;
    for(const id of ['session-select','session-new','session-import'])$('#'+id).disabled=!store||busy;
    $('#mine-button').disabled=!store||!session||busy||remote;
    $('#mine-button').textContent=session?.completedRunCount?'Mine another batch ↗':$('#mine-rule-mode').value==='graphs'?'Mine new graphs ↗':'Mine new variations ↗';
    $('#cancel-mining').hidden=!running;
    $('#session-export').disabled=!store||!session||operation;
    const selectedRun=session?.runs?.find(run=>run.id===$('#session-run').value);
    $('#session-repeat').disabled=busy||remote||!selectedRun||selectedRun.state==='running';
    $('#session-receipt').disabled=!selectedRun||!selectedRun.result?.receipt;
    $('#session-recovery').hidden=!unsaved;
    $('#session-save-retry').disabled=operation||!!unsaved&&session?.activeRunId!==unsaved.run.id;
    $('#session-leave-unsaved').disabled=operation||!unsaved||backedUpRunId!==unsaved.run.id;
    $('#session-save-download').disabled=$('#session-save-fork').disabled=operation;
  }
  function applySettings() {
    const settings=session?.settings??{};
    $('#mine-origin').value=settings.origin??'family:hopf-loom';
    if(!$('#mine-origin').value)$('#mine-origin').value='families';
    $('#mine-rule-mode').value=settings.ruleMode??(settings.origin?'family':'graphs');
    $('#mine-symmetry').value=settings.symmetryMode??'prefer';
    $('#mine-seed').value=settings.seed??104729;
    $('#mine-size').value=settings.rounds??3;
    const prior=session?.runs.at(-1),parents=parentsFrom(prior?.replayOptions);
    resumedParents=parents?.length?structuredClone(parents):null;
    ruleContext();parentContext();
  }
  function renderSelector(){
    $('#session-select').innerHTML=headers.map(header=>`<option value="${esc(header.id)}">${esc(header.name)} · ${header.completedRunCount} batches</option>`).join('');
    $('#session-select').value=session.id;
  }
  async function render({settings=false,knownHeaders}={}) {
    headers=knownHeaders??await store.list();renderSelector();$('#session-name').value=session.name;
    const nearLimit=((session.historyBytes??0)+(session.checkpointBytes??0))>SESSION_LIMITS.bytes*.75||((session.historyConfigurations??0)+(session.checkpointConfigurations??0))>SESSION_LIMITS.configurations*.75;
    $('#session-summary').textContent=`${session.completedRunCount} completed batches · ${session.discoveryCount} saved finds${session.activeRunId?' · a batch is running or awaiting recovery':''}. ${nearLimit?'This session is nearing its storage limit; export a backup and begin another session.':'Results and search history survive reloads.'}`;
    const selectedRun=$('#session-run').value;
    $('#session-run').innerHTML='<option value="">All batches</option>'+[...session.runs].reverse().map(run=>`<option value="${esc(run.id)}">Batch ${run.sequence} · ${esc(run.state)}${run.result?` · ${(run.result.discoveries??run.result.candidates??[]).length} finds`:''} · seed ${run.replayOptions?.seed??run.settings?.seed??'—'}</option>`).join('');
    if(session.runs.some(run=>run.id===selectedRun))$('#session-run').value=selectedRun;
    if(settings)applySettings();
    await showRuns();lock();
  }
  async function showRuns() {
    const run=session?.runs.find(item=>item.id===$('#session-run').value),metadata=run?.result?.metadata;
    $('#session-run-detail').textContent=run?`Batch ${run.sequence}: ${run.state}. ${metadata?`${metadata.attemptedOffspring} attempts; ${(run.result.discoveries??run.result.candidates??[]).length} accepted. ${run.result.receipt?.evaluatorVersion??''}. `:''}${run.error?.message??run.error??''}${run.state==='interrupted'?' The previous tab closed before this batch finished. Repeat it to retry the saved inputs.':''}`:'All completed batches in this session, newest first. Repeating a batch opens a separate session and preserves this search.';
    await onFinds(sessionFinds(session,$('#session-run').value));lock();
  }
  async function refresh() {
    if(!store||operation||running||unsaved)return;
    const id=session.id,epoch=activationEpoch,source=store;
    await store.recoverInterrupted();
    const latest=await source.get(id),latestHeaders=await source.list();
    if(operation||running||unsaved||epoch!==activationEpoch||session.id!==id||store!==source)return;
    if(latest.revision!==session.revision){operation=true;session=latest;try{await render({settings:true,knownHeaders:latestHeaders});}finally{operation=false;lock();}}
    else{headers=latestHeaders;renderSelector();}
  }
  async function activate(id) {
    ++activationEpoch;
    session=await store.get(id);$('#session-run').value='';
    try{localStorage.setItem(ACTIVE_KEY,id);}catch{/* Only this convenience pointer uses localStorage. */}
    await render({settings:true});
    if(session.completedRunCount)onBrowse();
    status(session.completedRunCount?'Session restored. Continue with the saved archive and next search seed.':session.activeRunId?'This session has a running batch. It will unlock after completion or recovery.':'Ready. Each batch is saved automatically in this session.');
  }
  async function create(name,settings={}) {
    const created=await store.create({name,settings});await activate(created.id);channel?.postMessage({id:created.id});
  }
  function stopWorker(){worker?.terminate();worker=null;running=null;operation=false;lock();}
  async function failed(message,state='failed') {
    const current=running;if(!current)return;
    const sessionId=session.id,revision=session.revision;worker?.terminate();worker=null;running=null;operation=true;lock();
    try{await store.endRun(sessionId,current.id,{state,error:message},{expectedRevision:revision});session=await store.get(sessionId);}
    catch(error){
      store.close();store=await openSessionStore();
      try{await store.recoverInterrupted();}catch{/* Keep the pending input available when storage is full. */}
      session=await store.get(session.id);message='Worker stopped, but its status could not be saved: '+error.message;
    }
    finally{stopWorker();await render();status(message);channel?.postMessage({id:session.id});}
  }
  async function saveCompleted() {
    if(!unsaved)return;operation=true;lock();
    let committed;
    try{
      committed=await store.completeRun(session.id,unsaved.run.id,unsaved.result,{expectedRevision:unsaved.revision,settings:nextBatchSettings(unsaved.settings)});
    }catch(error){operation=false;stopWorker();await onFinds([...sessionFinds({runs:[{id:unsaved.run.id,state:'completed',result:unsaved.result}]}),...sessionFinds(session)]);lock();status('Batch finished, but storage failed: '+error.message);throw error;}
    const result=unsaved.result;unsaved=null;backedUpRunId=null;
    session={...session,...committed.session,runs:session.runs.map(run=>run.id===committed.run.id?committed.run:run),archiveCheckpoint:committed.run.archiveCheckpoint};$('#session-run').value='';
    try{
      await render({settings:true});channel?.postMessage({id:session.id});
      const finds=result.discoveries??result.candidates;
      const summary=result.metadata.graphSearch;
      if(!finds.length&&result.metadata.evaluation?.kind){
        status('No unseen variations found here. Choose “Explore the whole family” or a different starting design.');
        return;
      }
      status(summary?`Saved ${finds.length} graphs from ${summary.proposals} proposed arrangements · ${summary.scored} compared · ${result.candidates.length} recommended. Next seed ${session.settings.seed}.`:`Saved batch ${session.completedRunCount} · ${result.metadata.attemptedOffspring} attempts → ${finds.length} finds · ${result.candidates.length} recommended. Next batch uses the updated archive and seed ${session.settings.seed}.`);onComplete();
    }catch(error){status('The batch is saved. Reload to restore the display. '+error.message);throw error;}
    finally{operation=false;lock();}
  }
  async function startSearch(replayOptions) {
    if(!store||operation||running||unsaved||session?.activeRunId)return;
    ++activationEpoch;operation=true;lock();
    try{
      await flushVariation();
      const seed=Number($('#mine-seed').value);
      if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw new Error('Use a search seed from 0 to 4,294,967,295.');
      const origin=$('#mine-origin').value,{catalogue,saved,parents,spatialSaved}=getContext(origin);
      const sources=resumedParents??compact(parents);
      const settings={origin,seed,symmetryMode:$('#mine-symmetry').value,ruleMode:$('#mine-rule-mode').value,rounds:+$('#mine-size').value};
      const options=replayOptions??{parents:sources,familyMode:'preserve',ruleMode:settings.ruleMode,symmetryMode:settings.symmetryMode,archive:searchArchive(session,sources[0]?.config,catalogue,saved,spatialSaved),seed,rounds:settings.rounds,population:12,evaluation:catalogue.metadata.evaluation};
      if(!replayOptions&&[...options.parents,...(options.archive?.records??[])].some(r=>r.config?.family==='hopf-loom'))
        options.evaluation={...options.evaluation,maxCurves:10000};
      if(replayOptions)Object.assign(settings,{seed:options.seed,rounds:options.rounds,symmetryMode:options.symmetryMode,ruleMode:options.ruleMode??'family'});
      const begun=await store.beginRun(session.id,{replayOptions:options,settings},{expectedRevision:session.revision});
      session={...session,...begun.session,runs:[...session.runs,begun.run]};running=begun.run;resumedParents=structuredClone(parentsFrom(options));operation=false;
      await render();status('Evaluating the saved reference archive…');channel?.postMessage({id:session.id});
      if(running?.id!==begun.run.id)return;
      worker=new Worker(new URL('./search-worker.js',import.meta.url),{type:'module'});
      worker.onerror=guarded(event=>failed('Search failed: '+(event.message||'Worker could not start')));
      worker.onmessage=guarded(async({data})=>{
        if(!running||data.id!==running.id)return;
        if(data.progress){const p=data.progress;status(`${p.phase} · ${p.completed??0} / ${p.total??0} · searching for structural differences`);return;}
        if(data.error){await failed('Search failed: '+data.error);return;}
        if(!data.result)return;
        worker.terminate();worker=null;unsaved={run:running,result:data.result,revision:session.revision,settings};backedUpRunId=null;running=null;
        await saveCompleted();
      });
      worker.postMessage({id:running.id,options});
    }catch(error){if(running)await failed('Search failed: '+error.message);else{operation=false;lock();}throw error;}
  }
  $('#mine-button').onclick=guarded(()=>startSearch());
  $('#cancel-mining').onclick=guarded(()=>failed('Batch stopped. Its inputs and all earlier results are saved.','stopped'));
  function defaultMode(){
    const origin=$('#mine-origin').value;
    return origin==='family:hopf-loom'?'graphs':origin==='new-rules'||origin.startsWith('family:')&&Object.hasOwn(studies,origin.slice(7))?'explore':'family';
  }
  $('#mine-origin').addEventListener('change',()=>{resumedParents=null;$('#mine-rule-mode').value=defaultMode();ruleContext();parentContext();lock();});
  $('#mine-symmetry').onchange=ruleContext;
  $('#mine-rule-mode').onchange=()=>{
    if($('#mine-origin').value==='family:hopf-loom')resumedParents=null;
    ruleContext();lock();
  };
  $('#session-select').onchange=exclusive(()=>activate($('#session-select').value));
  $('#session-new').onclick=exclusive(()=>create(`Mining session ${headers.length+1}`));
  $('#session-rename').onclick=exclusive(async()=>{await store.rename(session.id,$('#session-name').value,{expectedRevision:session.revision});session=await store.get(session.id);await render();channel?.postMessage({id:session.id});notify('Session renamed.');});
  $('#session-export').onclick=guarded(async()=>{download(await store.export(session.id),`${session.name.replace(/[^a-z0-9]+/gi,'-').slice(0,80)}.mining-session.json`);notify('Session backup downloaded, including batches and the search archive.');});
  $('#session-import').onclick=()=>$('#session-file').click();
  $('#session-file').onchange=exclusive(async()=>{
    const file=$('#session-file').files[0];$('#session-file').value='';if(!file)return;
    if(file.size>64*1024*1024)throw new Error('Session imports are limited to 64 MiB.');
    status('Checking and restoring the session…');
      const restored=await store.import(await file.text());await activate(restored.id);
      notify('Session restored. Earlier sessions and My finds are unchanged.');channel?.postMessage({id:session.id});
  });
  $('#session-run').onchange=guarded(async()=>{await showRuns();onBrowse();});
  $('#session-receipt').onclick=()=>{const run=session.runs.find(item=>item.id===$('#session-run').value);download(run.result.receipt,`mining-batch-${run.sequence}-receipt.json`);};
  $('#session-repeat').onclick=guarded(async()=>{
    if(operation||running||unsaved)return;
    const run=session.runs.find(item=>item.id===$('#session-run').value);if(!run)return;
    const options=run.result?.replayOptions??run.replayOptions,name=`${session.name} · repeat ${run.sequence}`.slice(0,160);
    operation=true;lock();try{await create(name,run.settings);}finally{operation=false;lock();}await startSearch(options);
  });
  const recoveryBundle=()=>store.exportRecovery({name:(session.name+' · recovered batch').slice(0,160),settings:nextBatchSettings(unsaved.settings),replayOptions:unsaved.run.replayOptions,result:unsaved.result});
  async function releaseUnsaved(message){
    try{await store.endRun(session.id,unsaved.run.id,{state:'failed',error:message},{expectedRevision:unsaved.revision});}
    catch{/* A closed/full store must not block a recovery already saved elsewhere. */}
    unsaved=null;backedUpRunId=null;store.close();store=await openSessionStore();
    try{await store.recoverInterrupted();}catch{/* Existing data remains available to export if quota is exhausted. */}
  }
  $('#session-save-retry').onclick=guarded(saveCompleted);
  $('#session-save-download').onclick=guarded(async()=>{
    if(operation||!unsaved)return;const runId=unsaved.run.id;operation=true;lock();
    try{download(await recoveryBundle(),'mining-batch-recovery.json');backedUpRunId=runId;}finally{operation=false;lock();}
  });
  $('#session-save-fork').onclick=guarded(async()=>{
    if(operation)return;operation=true;lock();
    try{const restored=await store.importRecovery(await recoveryBundle());await releaseUnsaved('Completed result recovered into a separate session.');await activate(restored.id);notify('Batch recovered in a new session.');}
    finally{operation=false;lock();}
  });
  $('#session-leave-unsaved').onclick=()=>{
    if(!unsaved||backedUpRunId!==unsaved.run.id)return;
    dialog('Keep the downloaded backup',`<p>Check that <b>mining-batch-recovery.json</b> is in your downloads. You can import it later. Leaving this batch removes the temporary copy from this page; earlier completed batches stay saved.</p><button id="confirm-leave-batch">I have the backup · leave this batch</button>`);
    $('#confirm-leave-batch').onclick=guarded(async()=>{if(operation||!unsaved||backedUpRunId!==unsaved.run.id)return;operation=true;lock();try{await releaseUnsaved('Completed result exported to a recovery file.');await activate(session.id);$('#dialog').close();}finally{operation=false;lock();}});
  };
  channel?.addEventListener('message',guarded(refresh));
  window.addEventListener('focus',guarded(refresh));
  setInterval(()=>{if(session?.activeRunId&&!running&&!document.hidden)guarded(refresh)();},20000);
  window.addEventListener('pagehide',()=>{worker?.terminate();store?.close();});
  window.addEventListener('pageshow',guarded(async event=>{if(event.persisted){worker=null;running=null;operation=false;store=await openSessionStore();await store.recoverInterrupted();await activate(session.id);}}));
  window.addEventListener('beforeunload',event=>{if(unsaved){event.preventDefault();event.returnValue='';}});
  return {
    async init(){
      try{
        store=await openSessionStore();await store.recoverInterrupted();headers=await store.list();
        let last;try{last=localStorage.getItem(ACTIVE_KEY);}catch{}
        if(headers.length)await activate(headers.find(header=>header.id===last)?.id??headers[0].id);
        else await create('First expedition');
      }catch(error){status('Mining sessions could not be opened: '+error.message);$('#session-summary').textContent='Browser storage is unavailable. Existing saved recipes are unchanged.';lock();throw error;}
    },
    useCurrentFind(){resumedParents=compact(getContext('current').parents);$('#mine-origin').value='current';$('#mine-rule-mode').value='family';ruleContext();parentContext();lock();},
    changedOrigin(){resumedParents=null;$('#mine-rule-mode').value=defaultMode();ruleContext();parentContext();lock();},
    isBusy:()=>operation||!!running||!!unsaved,
  };
}
