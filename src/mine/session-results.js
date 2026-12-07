// UI projections never trim the immutable batch history stored in IndexedDB.
export function sessionFinds(session, runId='') {
  const seen=new Set(),finds=[];
  for(const run of [...(session?.runs??[])].reverse()) {
    if(run.state!=='completed'||(runId&&run.id!==runId))continue;
    const picks=new Set((run.result?.candidates??[]).map(record=>record.id));
    const records=[...(run.result?.discoveries??run.result?.candidates??[])];
    records.sort((a,b)=>Number(picks.has(b.id))-Number(picks.has(a.id)));
    for(const record of records)if(!seen.has(record.id)){
      seen.add(record.id);finds.push({...record,preview:null,miningRecommended:picks.has(record.id),miningRunId:run.id});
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
