import {readRecipe,studySchema} from './studies/catalogue.js';
/** Bounded JSON and portable-session integrity. Imported history is data, not code. */
import {canonicalStringify,sanitizeConfig,importRecord,RECORD_SCHEMA} from './records.js';
import {gzipText,ungzipText,toBase64,fromBase64} from './session-codec.js';

export const SESSION_SCHEMA='fractal-mine-session-v1';
export const RUN_SCHEMA='fractal-mine-run-v1';
export const SESSION_BUNDLE_SCHEMA='fractal-mine-session-bundle-v2';
export const LEGACY_SESSION_BUNDLE_SCHEMA='fractal-mine-session-bundle-v1';
export const RECOVERY_BUNDLE_SCHEMA='fractal-mine-recovery-v1';
export const SESSION_LIMITS=Object.freeze({bytes:256*1024*1024,bundleBytes:64*1024*1024,nodes:16000000,depth:48,configurations:50000,runs:1000,bulkSessions:64,settingsBytes:65536,nameLength:160,errorLength:4000});
export class SessionStoreError extends Error{constructor(code,message,cause){super(message);this.name='SessionStoreError';this.code=code;if(cause)this.cause=cause;}}
export const fail=(code,message)=>{throw new SessionStoreError(code,message);};
export const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
export const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
export const bytes=value=>new TextEncoder().encode(typeof value==='string'?value:JSON.stringify(value)).byteLength;
export const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
export const copy=value=>structuredClone(value);
export function text(value,fallback,label,max=SESSION_LIMITS.nameLength){const s=value??fallback;if(typeof s!=='string'||!s.trim()||s.length>max)fail('invalid-data',`${label} must contain 1–${max} characters.`);return s.trim();}
export function identifier(value,label='Identifier'){return text(value,null,label,160);}
export function date(value,label){if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))fail('invalid-data',`${label} must be an ISO date.`);return value;}

/** Undefined object members are omitted as in JSON; sparse/undefined array cells fail. */
export function jsonData(input,{maxBytes=SESSION_LIMITS.bytes}={}){
  if(typeof input==='string'){
    if(bytes(input)>maxBytes)fail('data-limit','Session data exceeds its byte limit. Nothing was changed.');
    try{input=JSON.parse(input);}catch{fail('invalid-json','The session file does not contain valid JSON.');}
  }
  let count=0;const active=new Set();
  function walk(value,depth){
    if(++count>SESSION_LIMITS.nodes||depth>SESSION_LIMITS.depth)fail('data-limit','Session data contains too many values or nesting levels.');
    if(value===null||typeof value==='boolean')return value;
    if(typeof value==='string'){if(value.length>maxBytes)fail('data-limit','A session text field exceeds the byte limit.');return value;}
    if(typeof value==='number'){if(!Number.isFinite(value))fail('invalid-data','Session data must contain finite JSON numbers.');return value;}
    if(typeof value!=='object'||!Array.isArray(value)&&!plain(value))fail('invalid-data','Session data must contain only plain JSON values.');
    if(active.has(value))fail('invalid-data','Circular session data is not accepted.');active.add(value);
    if(Object.getOwnPropertySymbols(value).length)fail('invalid-data','Symbol properties are not session data.');
    if(Array.isArray(value)&&(value.length>SESSION_LIMITS.nodes||Object.keys(value).length!==value.length))fail('invalid-data','Sparse or named-property arrays are not accepted.');
    const out=Array.isArray(value)?[]:{};
    for(const [key,descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))){
      if(Array.isArray(value)&&key==='length')continue;if(!descriptor.enumerable)continue;
      if(!own(descriptor,'value'))fail('invalid-data','Getters and setters are not accepted in session data.');
      if(['__proto__','prototype','constructor'].includes(key))fail('invalid-data','Unsafe object keys are not accepted.');
      if(Array.isArray(value)&&(!/^\d+$/.test(key)||Number(key)>=value.length))fail('invalid-data','Named array properties are not accepted.');
      if(descriptor.value===undefined&&!Array.isArray(value))continue;
      out[key]=walk(descriptor.value,depth+1);
    }
    if(Array.isArray(value)&&out.length!==value.length)fail('invalid-data','Sparse arrays are not accepted.');active.delete(value);return out;
  }
  const data=walk(input,0);if(bytes(data)>maxBytes)fail('data-limit','Session data exceeds its byte limit. Nothing was changed.');return data;
}

/** Validate embedded recipes without rewriting the historical result or its metrics. */
export async function checkedData(input,options={}){
  const data=jsonData(input,options),seenConfigs=new Set(),savedRecords=[];let configurations=0;
  function visit(value){
    if(!value||typeof value!=='object')return;
    if(plain(value)&&(value.schema===studySchema||Array.isArray(value.components)&&Array.isArray(value.rules))){
      if(++configurations>SESSION_LIMITS.configurations)fail('data-limit','A session may contain at most 50,000 configuration occurrences.');
      const key=canonicalStringify(value);if(!seenConfigs.has(key)){if(value.schema===studySchema)readRecipe(value);else sanitizeConfig(value);seenConfigs.add(key);}
      return;
    }
    if(value.schema===RECORD_SCHEMA)savedRecords.push(value);
    Object.values(value).forEach(visit);
  }
  visit(data);for(const record of savedRecords)await importRecord(record,{allowRawConfig:false});
  return {data,configurations};
}

export function configurationCount(value){
  if(!value||typeof value!=='object')return 0;
  if(plain(value)&&(value.schema===studySchema||Array.isArray(value.components)&&Array.isArray(value.rules)))return 1;
  return Object.values(value).reduce((n,v)=>n+configurationCount(v),0);
}

export async function checksum(data){
  if(!globalThis.crypto?.subtle)fail('crypto-unavailable','Session integrity checks need HTTPS or localhost with Web Crypto.');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonicalStringify(data)));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
export function resultShape(result){
  if(!plain(result)||!plain(result.metadata)||!['discoveries','candidates','archiveRecords'].every(key=>Array.isArray(result[key])))fail('invalid-result','A completed run needs discoveries, candidates, archiveRecords and metadata.');
  for(const key of ['discoveries','candidates','archiveRecords'])for(const record of result[key])if(!plain(record)||!plain(record.config))fail('invalid-result',`${key} must contain configuration records.`);
  if(result.replayOptions!==undefined&&!plain(result.replayOptions))fail('invalid-result','Replay options must be a JSON object.');
}
export function checkpointFor(result,runId,explicit){
  const archive=explicit===undefined?{records:result.archiveRecords,evaluation:result.metadata.evaluation??null,descriptorVersion:result.metadata.descriptorVersion??null}:Array.isArray(explicit)?{records:explicit,evaluation:result.metadata.evaluation??null,descriptorVersion:result.metadata.descriptorVersion??null}:explicit;
  if(!plain(archive)||!Array.isArray(archive.records))fail('invalid-data','Archive checkpoint must contain a records array.');
  return {...archive,runId,cacheTrusted:false};
}

export async function writeSessionBundle(payload){
  const text=JSON.stringify(payload),decodedBytes=bytes(text);
  if(decodedBytes>SESSION_LIMITS.bytes)fail('data-limit','The expanded session exceeds 256 MiB. No partial export was made.');
  const data=toBase64(await gzipText(text,SESSION_LIMITS.bundleBytes));
  const bundle={schema:SESSION_BUNDLE_SCHEMA,encoding:'gzip-base64',algorithm:'SHA-256',checksum:await checksum(payload),decodedBytes,data};
  if(bytes(bundle)>SESSION_LIMITS.bundleBytes)fail('data-limit','The compressed session bundle exceeds 64 MiB. No partial export was made.');return bundle;
}

export async function readSessionBundle(input){
  const bundle=jsonData(input,{maxBytes:SESSION_LIMITS.bundleBytes});let raw;
  if(!plain(bundle)||bundle.algorithm!=='SHA-256'||typeof bundle.checksum!=='string')fail('invalid-bundle','Unsupported session bundle format.');
  if(bundle.schema===SESSION_BUNDLE_SCHEMA){
    if(bundle.encoding!=='gzip-base64')fail('invalid-bundle','Unsupported session compression.');
    raw=await ungzipText(fromBase64(bundle.data,SESSION_LIMITS.bundleBytes),{maxBytes:SESSION_LIMITS.bytes,expectedBytes:bundle.decodedBytes});
  }else if(bundle.schema===LEGACY_SESSION_BUNDLE_SCHEMA&&plain(bundle.payload))raw=bundle.payload;
  else fail('invalid-bundle','Unsupported session bundle format.');
  const {data:payload}=await checkedData(raw);
  if(bundle.checksum!==await checksum(payload))fail('integrity-mismatch','The session checksum does not match. Existing sessions were left unchanged.');
  const {session,runs,archiveCheckpoint}=payload;
  if(!plain(session)||session.schema!==SESSION_SCHEMA||!Array.isArray(runs)||runs.length>SESSION_LIMITS.runs)fail('invalid-bundle','Session header or run history is invalid.');
  identifier(session.id,'Session identifier');text(session.name,null,'Session name');date(session.createdAt,'Creation date');date(session.updatedAt,'Update date');
  if(!plain(session.settings)||bytes(session.settings)>SESSION_LIMITS.settingsBytes||!Number.isInteger(session.revision)||session.revision<0)fail('invalid-bundle','Session settings or revision are invalid.');
  const ids=new Set();let lastCompleted=null,running=null;
  for(const [index,run] of runs.entries()){
    if(!plain(run)||run.schema!==RUN_SCHEMA||run.sessionId!==session.id||run.sequence!==index+1||ids.has(run.id))fail('invalid-bundle','Run history has invalid ordering or identifiers.');
    identifier(run.id,'Run identifier');ids.add(run.id);date(run.startedAt,'Run start');
    if(!['running','completed','stopped','failed','interrupted'].includes(run.state)||!plain(run.replayOptions)||!plain(run.settings)||bytes(run.settings)>SESSION_LIMITS.settingsBytes)fail('invalid-bundle','Run state or exact inputs are invalid.');
    if(run.inputChecksum!==await checksum(run.replayOptions))fail('integrity-mismatch','A run input checksum does not match.');
    if(run.state==='running'){if(running||index!==runs.length-1||run.endedAt!==null)fail('invalid-bundle','Only the final run may be unfinished.');running=run;}
    else date(run.endedAt,'Run end');
    if(run.state==='completed'){
      resultShape(run.result);if(run.resultChecksum!==await checksum(run.result))fail('integrity-mismatch','A completed result checksum does not match.');
      if(!plain(run.archiveCheckpoint)||!Array.isArray(run.archiveCheckpoint.records)||run.archiveCheckpoint.runId!==run.id)fail('invalid-bundle','Completed run checkpoint is invalid.');
      lastCompleted=run;
    }else if(run.result!==null||run.resultChecksum!==null||run.archiveCheckpoint!==null)fail('invalid-bundle','An unfinished or stopped attempt cannot contain committed results.');
  }
  if(session.runCount!==runs.length||session.completedRunCount!==runs.filter(r=>r.state==='completed').length||session.activeRunId!==(running?.id??null)||session.checkpointRunId!==(lastCompleted?.id??null))fail('invalid-bundle','Session counters do not match its history.');
  if(canonicalStringify(archiveCheckpoint)!==canonicalStringify(lastCompleted?.archiveCheckpoint??null))fail('invalid-bundle','The session archive checkpoint does not match its last completed run.');
  if(session.state!==(runs.at(-1)?.state??'idle'))fail('invalid-bundle','Session state does not match its last run.');
  return {bundle,payload};
}
