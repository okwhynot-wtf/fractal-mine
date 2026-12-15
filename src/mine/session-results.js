import {constructionKey,readRecipe,studySchema,studyEntry,spatialParent,startingPoints} from './studies/catalogue.js';

// Each descriptor space has its own checkpoint. Switching miners must never
// discard a previous search or feed a curved map into the affine compiler.
export function searchArchive(session,parent,catalogue,saved,spatialSaved=[]){
  const kind=parent?.schema===studySchema?parent.kind:null;
  const prior=session.runs.findLast(run=>run.archiveCheckpoint&&
    (run.archiveCheckpoint.records[0]?.config?.schema===studySchema?run.archiveCheckpoint.records[0].config.kind:null)===kind);
  if(!kind)return prior?.archiveCheckpoint??bootstrapArchive(catalogue,saved);
  const records=[...startingPoints,...spatialSaved.slice(0,48)].filter(e=>e.study.kind===kind).map(spatialParent);
  const seen=new Set();
  for(const run of session.runs)for(const {config} of run.result?.discoveries??[]){
    if(config.schema===studySchema&&config.kind===kind)seen.add(constructionKey(readRecipe(config)));
  }
  return {records:[...records,...(prior?.archiveCheckpoint.records??[])],seen:[...seen]};
}

// UI projections never trim the immutable batch history stored in IndexedDB.
export function sessionFinds(session, runId='') {
  const seen=new Set(),finds=[];
  for(const run of [...(session?.runs??[])].reverse()) {
    if(run.state!=='completed'||(runId&&run.id!==runId))continue;
    const picks=new Set((run.result?.candidates??[]).map(record=>record.id));
    const records=[...(run.result?.discoveries??run.result?.candidates??[])];
    records.sort((a,b)=>Number(picks.has(b.id))-Number(picks.has(a.id)));
    for(const record of records)if(!seen.has(record.id)){
      seen.add(record.id);
      const flags={miningRecommended:picks.has(record.id),miningRunId:run.id};
      // Derive labels and assets only from validated settings, including on import.
      if(record.config?.schema===studySchema){
        const entry=studyEntry(readRecipe(record.config));
        finds.push({...entry,...flags,config:entry.study,noveltyScore:Number.isFinite(record.noveltyScore)?record.noveltyScore:0});
      }else{
        const item={...record,preview:null,...flags};
        delete item.study;
        finds.push(item);
      }
    }
  }
  return finds;
}

export function bootstrapArchive(catalogue, saved=[]) {
  const recent=saved.slice(-24),count=Math.min(48-recent.length,catalogue.candidates.length);
  const spread=Array.from({length:count},(_,i)=>catalogue.candidates[Math.floor(i*catalogue.candidates.length/count)]);
  return {records:[...recent,...spread].map(({id,name,config})=>({id,name,config})),evaluation:catalogue.metadata.evaluation,cacheTrusted:false};
}

export function nextBatchSettings(settings) {
  return {...settings,seed:(settings.seed+1)>>>0};
}
