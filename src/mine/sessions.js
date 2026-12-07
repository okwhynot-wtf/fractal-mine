/**
 * Durable browser mining sessions. All state changes use native IDB transactions.
 * Hashing/validation happens before a transaction; request callbacks contain only
 * synchronous checks and IDB requests, so transactions never depend on idle awaits.
 *
 * const store = await openSessionStore(); await store.recoverInterrupted();
 * let session = await store.create({name:'Crown study',settings:{seed:42}});
 * const started = await store.beginRun(session.id,{replayOptions:workerOptions},
 *   {expectedRevision:session.revision}); // await BEFORE starting the worker
 * await store.completeRun(session.id,started.run.id,result,
 *   {expectedRevision:started.session.revision,settings:{seed:43}});
 *
 * get() includes all runs and the last committed checkpoint. list() returns headers.
 * Checkpoints ALWAYS have cacheTrusted:false, including locally generated records;
 * the evaluator, not this storage layer, decides whether measurements are reusable.
 */
import {SESSION_SCHEMA,RUN_SCHEMA,SESSION_BUNDLE_SCHEMA,LEGACY_SESSION_BUNDLE_SCHEMA,RECOVERY_BUNDLE_SCHEMA,SESSION_LIMITS,SessionStoreError,fail,plain,bytes,freeze,copy,text,identifier,jsonData,checkedData,configurationCount,checksum,resultShape,checkpointFor,readSessionBundle,writeSessionBundle} from './session-data.js';
import {gzipText,ungzipText} from './session-codec.js';
export {SESSION_SCHEMA,RUN_SCHEMA,SESSION_BUNDLE_SCHEMA,LEGACY_SESSION_BUNDLE_SCHEMA,RECOVERY_BUNDLE_SCHEMA,SESSION_LIMITS,SessionStoreError} from './session-data.js';

const DATABASE_VERSION=1,DEFAULT_DATABASE='fractal-mine-sessions-v1',LOCK_PREFIX='fractal-mine-session-owner:';
const uuid=()=>{if(!globalThis.crypto?.randomUUID)fail('crypto-unavailable','Session identifiers require Web Crypto on HTTPS or localhost.');return crypto.randomUUID();};
const storageError=error=>error instanceof SessionStoreError?error:new SessionStoreError(error?.name==='QuotaExceededError'?'storage-quota':error?.name==='AbortError'?'transaction-aborted':'storage-unavailable',error?.name==='QuotaExceededError'?'Browser storage is full. The transaction was rolled back; export existing sessions before adding more.':`Session storage failed: ${error?.message??'unknown database error'}`,error);

function openDatabase(indexedDB,name){
  return new Promise((resolve,reject)=>{
    let request;try{request=indexedDB.open(name,DATABASE_VERSION);}catch(error){reject(storageError(error));return;}
    request.onupgradeneeded=()=>{
      const db=request.result;if(!db.objectStoreNames.contains('sessions'))db.createObjectStore('sessions',{keyPath:'id'});
      if(!db.objectStoreNames.contains('runs')){const runs=db.createObjectStore('runs',{keyPath:['sessionId','id']});runs.createIndex('session','sessionId',{unique:false});}
    };
    request.onerror=()=>reject(storageError(request.error));
    request.onblocked=()=>reject(new SessionStoreError('storage-blocked','Close the older application tab before upgrading the session database.'));
    request.onsuccess=()=>resolve(request.result);
  });
}

function transaction(db,names,mode,work){
  return new Promise((resolve,reject)=>{
    let tx,result,problem;
    try{tx=db.transaction(names,mode);}catch(error){reject(storageError(error));return;}
    const abort=error=>{problem=error;try{tx.abort();}catch{reject(storageError(error));}};
    const guard=callback=>event=>{try{callback(event);}catch(error){abort(error);}};
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(storageError(problem??tx.error??new DOMException('The session transaction was aborted.','AbortError')));
    tx.onerror=()=>{if(!problem)problem=tx.error;};
    try{work(Object.fromEntries(names.map(name=>[name,tx.objectStore(name)])),{set:value=>{result=value;},guard,abort,tx});}catch(error){abort(error);}
  });
}

function guardRevision(session,expectedRevision){
  if(!session)fail('not-found','The mining session no longer exists.');
  if(!Number.isInteger(expectedRevision)||expectedRevision<0)fail('revision-required','Supply the current session revision before changing a run.');
  if(session.revision!==expectedRevision)fail('revision-conflict','This session changed in another view. Reload its latest state before continuing.');
}
function activeRun(session,run,runId,expectedRevision){
  guardRevision(session,expectedRevision);
  if(!run||run.state!=='running'||session.activeRunId!==runId)fail('stale-run','This run is no longer active. Its late result cannot replace the archive checkpoint.');
}
function budget(header){
  if(header.runCount>SESSION_LIMITS.runs||header.historyConfigurations+(header.checkpointConfigurations??0)+configurationCount(header.settings)>SESSION_LIMITS.configurations)fail('data-limit','This session reached its history limit. Export it and start another named session; no history was removed.');
  if(header.historyBytes+header.checkpointBytes+bytes(header)+4096>SESSION_LIMITS.bytes)fail('data-limit','This session would exceed its 256 MiB expanded-history limit. Export it and start another session; nothing was replaced.');
}
// Only bulky immutable JSON fields are packed. State, leases and CAS metadata stay
// directly addressable inside transactions. Old unpacked v1 rows remain readable.
const PACKED_FIELDS=new Set(['replayOptions','result','archiveCheckpoint']);
async function packFields(fields){const text=JSON.stringify(fields);return {encoding:'gzip-json-v1',data:await gzipText(text,SESSION_LIMITS.bytes),decodedBytes:bytes(text),fieldBytes:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,bytes(v)]))};}
function withPacked(run,packet){const keys=Object.keys(packet.fieldBytes);return {...run,...Object.fromEntries(keys.map(k=>[k,null])),_packed:[...(run._packed??[]).filter(p=>!Object.keys(p.fieldBytes).some(k=>keys.includes(k))),packet]};}
function rawRunBytes(row){const {_packed,...run}=row;return bytes(run)+(_packed??[]).reduce((n,p)=>n+Object.values(p.fieldBytes).reduce((sum,size)=>sum+size-4,0),0);}
// Storage payload estimate, excluding browser-specific IDB indexes/page overhead.
function storedRunBytes(row){const {_packed,...run}=row;return bytes(run)+(_packed??[]).reduce((n,{data,...header})=>n+data.byteLength+bytes(header),0);}
async function unpackRun(row){
  if(!row?._packed)return row;const {_packed,...run}=row,seen=new Set();
  for(const packet of _packed){
    if(packet.encoding!=='gzip-json-v1'||!(packet.data instanceof Uint8Array)||!plain(packet.fieldBytes))fail('invalid-state','Stored run compression metadata is invalid.');
    const fields=jsonData(await ungzipText(packet.data,{maxBytes:SESSION_LIMITS.bytes,expectedBytes:packet.decodedBytes}));
    if(!plain(fields)||Object.keys(fields).length!==Object.keys(packet.fieldBytes).length)fail('invalid-state','Stored run payload fields are invalid.');
    for(const [key,value] of Object.entries(fields)){if(!PACKED_FIELDS.has(key)||seen.has(key)||bytes(value)!==packet.fieldBytes[key])fail('integrity-mismatch','Stored run payload does not match its field sizes.');seen.add(key);run[key]=value;}
  }return run;
}
function runConfigurations(run){return (run.inputConfigurations??0)+(run.resultConfigurations??0)+(run.checkpointConfigurations??0)+configurationCount(run.settings);}
function settingsData(value){const data=jsonData(value??{},{maxBytes:SESSION_LIMITS.settingsBytes});if(!plain(data))fail('invalid-data','Session settings must be a JSON object.');return data;}
async function validatedSettings(value){const checked=await checkedData(value??{},{maxBytes:SESSION_LIMITS.settingsBytes});return settingsData(checked.data);}
function errorData(value){if(value==null)return null;if(value instanceof Error)return {message:String(value.message).slice(0,SESSION_LIMITS.errorLength),code:String(value.code??value.name)};if(typeof value==='string')return {message:value.slice(0,SESSION_LIMITS.errorLength)};return jsonData(value,{maxBytes:SESSION_LIMITS.settingsBytes});}

export class MiningSessionStore{
  constructor(db,{ownerId,locks,leaseMs,heartbeatMs,now,onStorageError}){
    this.db=db;this.ownerId=ownerId;this.locks=locks;this.leaseMs=leaseMs;this.heartbeatMs=heartbeatMs;this.now=now;this.onStorageError=onStorageError;this.active=new Map();this.closed=false;this.ownerLockHeld=false;this.lockName=LOCK_PREFIX+db.name+':'+ownerId;
    db.onversionchange=()=>this.close();
  }
  _time(){const value=this.now();const ms=value instanceof Date?value.getTime():typeof value==='number'?value:Date.parse(value);if(!Number.isFinite(ms))fail('invalid-data','The session clock returned an invalid time.');return {ms,iso:new Date(ms).toISOString()};}
  _tx(names,mode,work){if(this.closed)return Promise.reject(new SessionStoreError('storage-closed','The session database is closed.'));return transaction(this.db,names,mode,work);}
  async _holdOwnerLock(){
    if(!this.locks?.request||!this.locks?.query)return;
    let ready;const acquired=new Promise(resolve=>{ready=resolve;});
    try{
      this.lockTask=this.locks.request(this.lockName,{mode:'exclusive',ifAvailable:true},lock=>{
        if(!lock){ready(false);return;}
        this.ownerLockHeld=true;ready(true);return new Promise(resolve=>{this.releaseOwnerLock=()=>{this.ownerLockHeld=false;resolve();};});
      });
      this.lockTask.catch(()=>{this.ownerLockHeld=false;ready(false);});await acquired;
    }catch{this.ownerLockHeld=false;}
  }
  _watch(sessionId,runId){this.active.set(sessionId,runId);if(!this.heartbeatTimer){this.heartbeatTimer=setInterval(()=>{this.heartbeat().catch(error=>{this.lastStorageError=error;this.onStorageError?.(error);});},this.heartbeatMs);this.heartbeatTimer.unref?.();}}
  _unwatch(sessionId){this.active.delete(sessionId);if(!this.active.size&&this.heartbeatTimer){clearInterval(this.heartbeatTimer);this.heartbeatTimer=null;}}
  close(){if(this.closed)return;this.closed=true;if(this.heartbeatTimer)clearInterval(this.heartbeatTimer);this.active.clear();this.releaseOwnerLock?.();this.db.close();}

  async list(){const headers=await this._tx(['sessions'],'readonly',({sessions},{set,guard})=>{const request=sessions.getAll();request.onsuccess=guard(()=>set(request.result));});return freeze(headers.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id)));}
  async create({name='Untitled mining session',settings={}}={}){
    const createdAt=this._time().iso,header={schema:SESSION_SCHEMA,id:`session-${uuid()}`,name:text(name,null,'Session name'),createdAt,updatedAt:createdAt,state:'idle',revision:0,activeRunId:null,runCount:0,completedRunCount:0,discoveryCount:0,checkpointRunId:null,settings:await validatedSettings(settings),historyBytes:0,compressedHistoryBytes:0,checkpointBytes:0,checkpointConfigurations:0,historyConfigurations:0};
    budget(header);await this._tx(['sessions'],'readwrite',({sessions})=>sessions.add(header));return freeze(copy(header));
  }
  async _edit(id,changes,{expectedRevision}={}){
    const updatedAt=this._time().iso;
    return freeze(await this._tx(['sessions'],'readwrite',({sessions},{guard,set})=>{const request=sessions.get(identifier(id));request.onsuccess=guard(()=>{const current=request.result;guardRevision(current,expectedRevision);if(current.activeRunId)fail('run-active','Finish or stop the current run before editing this session.');const header={...current,...changes,updatedAt,revision:current.revision+1};budget(header);sessions.put(header);set(header);});}));
  }
  rename(id,name,options){return this._edit(id,{name:text(name,null,'Session name')},options);}
  async updateSettings(id,settings,options){return this._edit(id,{settings:await validatedSettings(settings)},options);}
  async get(id){
    const snapshot=await this._tx(['sessions','runs'],'readonly',({sessions,runs},{guard,set})=>{
      const a=sessions.get(identifier(id)),b=runs.index('session').getAll(id);let header,history;
      const finish=()=>{if(header!==undefined&&history!==undefined){if(!header)fail('not-found','The mining session was not found.');history.sort((x,y)=>x.sequence-y.sequence);set({...header,runs:history});}};
      a.onsuccess=guard(()=>{header=a.result??null;finish();});b.onsuccess=guard(()=>{history=b.result;finish();});
    });for(let i=0;i<snapshot.runs.length;i++)snapshot.runs[i]=await unpackRun(snapshot.runs[i]);
    const checkpoint=snapshot.runs.find(r=>r.id===snapshot.checkpointRunId)?.archiveCheckpoint??null;
    return freeze({...snapshot,archiveCheckpoint:checkpoint?{...checkpoint,cacheTrusted:false}:null});
  }
  async beginRun(id,{replayOptions,settings}={}, {expectedRevision}={}){
    const checked=await checkedData(replayOptions);if(!plain(checked.data))fail('invalid-data','Exact worker options must be a JSON object.');
    const inputChecksum=await checksum(checked.data),packedInput=await packFields({replayOptions:checked.data}),time=this._time(),runId=`run-${uuid()}`,nextSettings=settings===undefined?null:await validatedSettings(settings);
    const result=await this._tx(['sessions','runs'],'readwrite',({sessions,runs},{guard,set})=>{
      const request=sessions.get(identifier(id));request.onsuccess=guard(()=>{
        const current=request.result;guardRevision(current,expectedRevision);if(current.activeRunId)fail('run-active','This session already has an active run in another view.');
        const run={schema:RUN_SCHEMA,id:runId,sessionId:id,sequence:current.runCount+1,state:'running',ownerId:this.ownerId,ownerLockName:this.ownerLockHeld?this.lockName:null,startedAt:time.iso,endedAt:null,leaseExpiresAt:time.ms+this.leaseMs,startRevision:current.revision+1,settings:nextSettings??current.settings,replayOptions:checked.data,inputChecksum,inputConfigurations:checked.configurations,result:null,resultChecksum:null,resultConfigurations:0,archiveCheckpoint:null,checkpointConfigurations:0,error:null};
        const packed=withPacked(run,packedInput),header={...current,updatedAt:time.iso,state:'running',revision:run.startRevision,activeRunId:runId,runCount:run.sequence,settings:run.settings,historyBytes:current.historyBytes+bytes(run),compressedHistoryBytes:(current.compressedHistoryBytes??current.historyBytes)+storedRunBytes(packed),historyConfigurations:current.historyConfigurations+runConfigurations(run)};
        budget(header);runs.add(packed);sessions.put(header);set({session:header,run});
      });
    });this._watch(id,runId);return freeze(result);
  }
  async completeRun(id,runId,result,{expectedRevision,archiveCheckpoint,settings}={}){
    const checked=await checkedData(result);resultShape(checked.data);
    const derived=checkpointFor(checked.data,runId,archiveCheckpoint),checkpoint=await checkedData(derived),resultChecksum=await checksum(checked.data),nextSettings=settings===undefined?null:await validatedSettings(settings),packedResult=await packFields({result:checked.data,archiveCheckpoint:checkpoint.data}),time=this._time();
    const committed=await this._tx(['sessions','runs'],'readwrite',({sessions,runs},{guard,set})=>{
      const a=sessions.get(identifier(id)),b=runs.get([id,identifier(runId)]);let current,old;
      const finish=()=>{if(current===undefined||old===undefined)return;activeRun(current,old,runId,expectedRevision);
        const run=withPacked({...old,state:'completed',endedAt:time.iso,leaseExpiresAt:0,resultChecksum,resultConfigurations:checked.configurations,checkpointConfigurations:checkpoint.configurations,error:null},packedResult);
        const header={...current,updatedAt:time.iso,state:'completed',revision:current.revision+1,activeRunId:null,completedRunCount:current.completedRunCount+1,discoveryCount:current.discoveryCount+checked.data.discoveries.length,checkpointRunId:runId,settings:nextSettings??current.settings,historyBytes:current.historyBytes-rawRunBytes(old)+rawRunBytes(run),compressedHistoryBytes:(current.compressedHistoryBytes??current.historyBytes)-storedRunBytes(old)+storedRunBytes(run),checkpointBytes:bytes(checkpoint.data),checkpointConfigurations:checkpoint.configurations,historyConfigurations:current.historyConfigurations-runConfigurations(old)+runConfigurations(run)};
        budget(header);runs.put(run);sessions.put(header);set({session:header,run});
      };
      a.onsuccess=guard(()=>{current=a.result??null;finish();});b.onsuccess=guard(()=>{old=b.result??null;finish();});
    });this._unwatch(id);committed.run=await unpackRun(committed.run);return freeze(committed);
  }
  async endRun(id,runId,{state='stopped',error=null}={}, {expectedRevision}={}){
    if(!['stopped','failed','interrupted'].includes(state))fail('invalid-data','An unfinished run can end as stopped, failed or interrupted.');
    const endedAt=this._time().iso,problem=errorData(error);
    const result=await this._tx(['sessions','runs'],'readwrite',({sessions,runs},{guard,set})=>{
      const a=sessions.get(identifier(id)),b=runs.get([id,identifier(runId)]);let current,old;
      const finish=()=>{if(current===undefined||old===undefined)return;activeRun(current,old,runId,expectedRevision);const run={...old,state,endedAt,leaseExpiresAt:0,error:problem},header={...current,state,updatedAt:endedAt,revision:current.revision+1,activeRunId:null,historyBytes:current.historyBytes-rawRunBytes(old)+rawRunBytes(run),compressedHistoryBytes:(current.compressedHistoryBytes??current.historyBytes)-storedRunBytes(old)+storedRunBytes(run)};budget(header);runs.put(run);sessions.put(header);set({session:header,run});};
      a.onsuccess=guard(()=>{current=a.result??null;finish();});b.onsuccess=guard(()=>{old=b.result??null;finish();});
    });this._unwatch(id);result.run=await unpackRun(result.run);return freeze(result);
  }

  /** Lease updates never change a session revision or completed result. */
  async heartbeat(){
    if(this.closed||!this.active.size)return;
    const expires=this._time().ms+this.leaseMs,active=[...this.active];
    await this._tx(['runs'],'readwrite',({runs},{guard})=>{for(const [sessionId,runId] of active){const request=runs.get([sessionId,runId]);request.onsuccess=guard(()=>{const run=request.result;if(run?.state==='running'&&run.ownerId===this.ownerId)runs.put({...run,leaseExpiresAt:expires});else this._unwatch(sessionId);});}});
  }
  /** Web Locks distinguish dead owners immediately; fallback recovers only expired leases. */
  async recoverInterrupted(){
    let held=null;try{if(this.locks?.query)held=new Set((await this.locks.query()).held.map(lock=>lock.name));}catch{/* A lease is the safe fallback when lock inspection is unavailable. */}
    const time=this._time(),result=await this._tx(['sessions','runs'],'readwrite',({sessions,runs},{guard,set})=>{
      const recovered=[],headers=[],deferred=[],request=sessions.getAll();set({recovered,sessions:headers,deferred});
      request.onsuccess=guard(()=>{for(const current of request.result)if(current.activeRunId){const read=runs.get([current.id,current.activeRunId]);read.onsuccess=guard(()=>{
        const old=read.result;if(!old||old.state!=='running')fail('invalid-state','Session points to an absent or finalized active run.');
        const liveHere=this.active.get(current.id)===old.id&&old.ownerId===this.ownerId;
        const liveLock=held!==null&&old.ownerLockName&&held.has(old.ownerLockName);
        const ownerGone=held!==null&&old.ownerLockName&&!held.has(old.ownerLockName);
        if(liveHere||liveLock||!ownerGone&&old.leaseExpiresAt>time.ms){deferred.push({sessionId:current.id,runId:old.id,leaseExpiresAt:old.leaseExpiresAt});return;}
        const run={...old,state:'interrupted',endedAt:time.iso,leaseExpiresAt:0,error:{code:'owner-interrupted',message:ownerGone?'The owning page closed before committing this run.':'The owning page stopped renewing this run lease; no result was committed.'}};
        const header={...current,state:'interrupted',activeRunId:null,revision:current.revision+1,updatedAt:time.iso,historyBytes:current.historyBytes-rawRunBytes(old)+rawRunBytes(run),compressedHistoryBytes:(current.compressedHistoryBytes??current.historyBytes)-storedRunBytes(old)+storedRunBytes(run)};
        runs.put(run);sessions.put(header);recovered.push({sessionId:current.id,runId:old.id});headers.push(header);
      });}});
    });return freeze(result);
  }

  async export(id,{extras=null}={}){
    const snapshot=await this.get(id),{runs,archiveCheckpoint,...session}=snapshot;
    const checked=await checkedData({session,runs,archiveCheckpoint,extras}),payload=checked.data;
    return JSON.stringify(await writeSessionBundle(payload))+'\n';
  }
  async import(input){const data=jsonData(input,{maxBytes:SESSION_LIMITS.bundleBytes});if(data?.schema===RECOVERY_BUNDLE_SCHEMA)return this.importRecovery(data);const imported=await this.importMany([data]);return imported[0];}
  /** Emergency portable export remains available even when every IDB write fails. */
  async exportRecovery({name='Recovered mining run',settings={},replayOptions,result}={}){
    const checked=await checkedData({name:text(name,null,'Recovery name'),settings:settingsData(settings),replayOptions,result});
    if(!plain(checked.data.replayOptions))fail('invalid-data','Recovery needs exact worker inputs.');resultShape(checked.data.result);
    const bundle={schema:RECOVERY_BUNDLE_SCHEMA,algorithm:'SHA-256',checksum:await checksum(checked.data),payload:checked.data};
    if(bytes(bundle)>SESSION_LIMITS.bundleBytes)fail('data-limit','The complete recovery bundle exceeds 64 MiB. No partial export was made.');return JSON.stringify(bundle)+'\n';
  }
  /** Validate first; recover into a new complete session through one bulk transaction. */
  async importRecovery(input){
    const {data:bundle}=await checkedData(input,{maxBytes:SESSION_LIMITS.bundleBytes});if(bundle.schema!==RECOVERY_BUNDLE_SCHEMA)fail('invalid-bundle','Unsupported recovery bundle.');
    const wrapped=plain(bundle.payload),payload=wrapped?bundle.payload:bundle;
    if(wrapped&&(bundle.algorithm!=='SHA-256'||bundle.checksum!==await checksum(payload)))fail('integrity-mismatch','The recovery checksum does not match. Existing sessions were left unchanged.');
    if(!plain(payload.replayOptions))fail('invalid-bundle','Recovery requires exact worker options.');resultShape(payload.result);
    const time=this._time(),id=`session-${uuid()}`,runId=`run-${uuid()}`,settings=settingsData(payload.settings),archiveCheckpoint=checkpointFor(payload.result,runId);
    const run={schema:RUN_SCHEMA,id:runId,sessionId:id,sequence:1,state:'completed',ownerId:'portable-recovery',ownerLockName:null,startedAt:time.iso,endedAt:time.iso,leaseExpiresAt:0,startRevision:1,settings,replayOptions:payload.replayOptions,inputChecksum:await checksum(payload.replayOptions),inputConfigurations:configurationCount(payload.replayOptions),result:payload.result,resultChecksum:await checksum(payload.result),resultConfigurations:configurationCount(payload.result),archiveCheckpoint,checkpointConfigurations:configurationCount(archiveCheckpoint),error:null};
    const session={schema:SESSION_SCHEMA,id,name:text(payload.name,'Recovered mining run','Recovery name'),createdAt:time.iso,updatedAt:time.iso,state:'completed',revision:2,activeRunId:null,runCount:1,completedRunCount:1,discoveryCount:payload.result.discoveries.length,checkpointRunId:runId,settings,historyBytes:bytes(run),checkpointBytes:bytes(archiveCheckpoint),checkpointConfigurations:configurationCount(archiveCheckpoint),historyConfigurations:runConfigurations(run),recoveryProvenance:{format:RECOVERY_BUNDLE_SCHEMA,integrity:wrapped?'sha256-checked':'unchecksummed-legacy-recovery'}};
    budget(session);const portable={session,runs:[run],archiveCheckpoint,extras:payload.extras??null};
    return (await this.importMany([await writeSessionBundle(portable)]))[0];
  }
  /** Validate every bundle before any writes; all imported sessions commit together. */
  async importMany(inputs){
    if(!Array.isArray(inputs)||!inputs.length||inputs.length>SESSION_LIMITS.bulkSessions)fail('data-limit','Import between one and 64 complete session bundles.');
    let totalBytes=0,totalExpandedBytes=0;const prepared=[];
    for(const input of inputs){
      const checked=await readSessionBundle(input);totalBytes+=bytes(checked.bundle);totalExpandedBytes+=bytes(checked.payload);
      if(totalBytes>SESSION_LIMITS.bundleBytes||totalExpandedBytes>SESSION_LIMITS.bytes)fail('data-limit','A bulk import is limited to 64 MiB compressed and 256 MiB expanded.');
      // Compression completes before opening the all-or-nothing import transaction.
      const packedHistory=[];for(const run of checked.payload.runs)packedHistory.push(withPacked(run,await packFields({replayOptions:run.replayOptions,result:run.result,archiveCheckpoint:run.archiveCheckpoint})));
      prepared.push({...checked,packedHistory});
    }
    const time=this._time(),reserved=new Set(),imported=await this._tx(['sessions','runs'],'readwrite',({sessions,runs},{guard,set})=>{
      const outcomes=Array(prepared.length);set(outcomes);
      for(const [{payload,bundle,packedHistory},index] of prepared.map((x,i)=>[x,i])){
        const choose=(id,attempt=0)=>{if(attempt>8)fail('id-collision','Could not allocate a separate imported session identifier.');if(reserved.has(id)){choose(`session-${uuid()}`,attempt+1);return;}reserved.add(id);
          const existing=sessions.get(id);existing.onsuccess=guard(()=>{
            if(existing.result){choose(`session-${uuid()}`,attempt+1);return;}
            const history=packedHistory.map((old,i)=>{const original=payload.runs[i],run={...old,sessionId:id,inputConfigurations:configurationCount(original.replayOptions),resultConfigurations:configurationCount(original.result),checkpointConfigurations:configurationCount(original.archiveCheckpoint)};if(run.state==='running')Object.assign(run,{state:'interrupted',endedAt:time.iso,leaseExpiresAt:0,error:{code:'imported-unfinished-run',message:'This imported attempt was unfinished. No worker was resumed.'}});return run;});
            const last=history.at(-1),checkpoint=payload.archiveCheckpoint;
            const header={...payload.session,id,updatedAt:time.iso,state:last?.state??'idle',activeRunId:null,revision:payload.session.revision+1,historyBytes:history.reduce((n,r)=>n+rawRunBytes(r),0),compressedHistoryBytes:history.reduce((n,r)=>n+storedRunBytes(r),0),checkpointBytes:checkpoint?bytes(checkpoint):0,checkpointConfigurations:configurationCount(checkpoint),historyConfigurations:history.reduce((n,r)=>n+runConfigurations(r),0),importedFrom:{sessionId:payload.session.id,checksum:bundle.checksum,importedAt:time.iso}};
            budget(header);sessions.add(header);history.forEach(run=>runs.add(run));outcomes[index]={id,extras:payload.extras??null};
          });
        };choose(payload.session.id);
      }
    });
    const results=[];for(const entry of imported)results.push(freeze({...await this.get(entry.id),extras:entry.extras}));return results;
  }
}

export async function openSessionStore({indexedDB=globalThis.indexedDB,dbName=DEFAULT_DATABASE,ownerId=`owner-${uuid()}`,locks=globalThis.navigator?.locks,leaseMs=120000,heartbeatMs=20000,now=()=>Date.now(),onStorageError}={}){
  if(!indexedDB?.open)fail('storage-unavailable','This browser does not offer IndexedDB. Export recipes rather than relying on temporary mining results.');
  identifier(dbName,'Database name');identifier(ownerId,'Owner identifier');
  if(!Number.isFinite(leaseMs)||leaseMs<1000||leaseMs>3600000||!Number.isFinite(heartbeatMs)||heartbeatMs<100||heartbeatMs>=leaseMs)fail('invalid-data','The heartbeat interval must be positive and shorter than its bounded lease.');
  const store=new MiningSessionStore(await openDatabase(indexedDB,dbName),{ownerId,locks,leaseMs,heartbeatMs,now,onStorageError});await store._holdOwnerLock();return store;
}
