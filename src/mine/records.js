import {validateConfig,createSeed,validateScaffold} from '../engine/index.js';

export const RECORD_SCHEMA='loop-lab-discovery-v1';
export const ENGINE_VERSION='spatial-affine-v1';
export const COLLECTION_SCHEMA='loop-lab-collection-v2';
export const COLLECTION_KEY='loop-lab-discoveries-v2';
export const LEGACY_KEYS=['loop-lab-saved-v1','loop-lab-search-archive-v2'];
export const LIMITS=Object.freeze({recordBytes:512*1024,journeyBytes:64*1024,urlChars:24000,collectionBytes:8*1024*1024,collectionRecords:256,components:32,rules:512,initial:128,seedPoints:20000,seedIndices:60000,seedLeaves:256,seedDepth:8,seedPaths:4096,jsonDepth:32,jsonNodes:150000,numericMagnitude:1e6});
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const fail=(code,message)=>{throw new DiscoveryRecordError(code,message);};
export class DiscoveryRecordError extends Error{
  constructor(code,message){super(message);this.name='DiscoveryRecordError';this.code=code;}
}
function deepFreeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(deepFreeze);Object.freeze(value);}return value;}
function byteLength(text){return encoder.encode(text).byteLength;}

/** Bounded JSON data only; no callbacks, getters, prototypes, or executable input. */
function cloneJSON(value,{maxBytes=LIMITS.recordBytes,maxDepth=LIMITS.jsonDepth}={}){
  const seen=new Set();let nodes=0;
  function visit(input,depth){
    if(++nodes>LIMITS.jsonNodes||depth>maxDepth)fail('data-limit','The discovery is too deeply nested or contains too many values.');
    if(input===null||typeof input==='boolean')return input;
    if(typeof input==='number'){if(!Number.isFinite(input))fail('invalid-number','All numeric values must be finite.');return input;}
    if(typeof input==='string'){if(input.length>maxBytes)fail('data-limit','A text field exceeds the discovery size limit.');return input;}
    if(typeof input!=='object'||!Array.isArray(input)&&!plain(input))fail('invalid-data','Discoveries must contain JSON data only; functions and custom objects are not accepted.');
    if(seen.has(input))fail('invalid-data','Circular data is not accepted.');seen.add(input);
    if(Array.isArray(input)&&(input.length>LIMITS.jsonNodes||Object.keys(input).length!==input.length))fail('data-limit','Sparse or excessively large arrays are not accepted.');
    const out=Array.isArray(input)?[]:{};
    for(const [key,descriptor] of Object.entries(Object.getOwnPropertyDescriptors(input))){
      if(Array.isArray(input)&&key==='length')continue;
      if(!descriptor.enumerable)continue;
      if(!own(descriptor,'value'))fail('invalid-data','Property getters and setters are not accepted.');
      if(['__proto__','prototype','constructor'].includes(key))fail('invalid-data','Unsafe object keys are not accepted.');
      if(Array.isArray(input)&&!/^\d+$/.test(key))fail('invalid-data','Arrays cannot contain named properties.');
      out[key]=visit(descriptor.value,depth+1);
    }
    if(Array.isArray(input)&&out.length!==input.length)fail('invalid-data','Sparse arrays are not accepted.');
    seen.delete(input);return out;
  }
  const clone=visit(value,0);if(byteLength(JSON.stringify(clone))>maxBytes)fail('data-limit',`The discovery exceeds the ${Math.round(maxBytes/1024)} KiB limit. Export a smaller JSON configuration.`);return clone;
}
function parseJSON(value,maxBytes=LIMITS.recordBytes){
  if(typeof value!=='string')return cloneJSON(value,{maxBytes});
  if(byteLength(value)>maxBytes)fail('data-limit',`The input exceeds the ${Math.round(maxBytes/1024)} KiB limit.`);
  let parsed;try{parsed=JSON.parse(value);}catch{fail('invalid-json','The file does not contain valid JSON.');}
  return cloneJSON(parsed,{maxBytes});
}
export function canonicalStringify(value){
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(canonicalStringify).join(',')+']';
  return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonicalStringify(value[key])).join(',')+'}';
}
function finiteVector(value,length,label){if(!Array.isArray(value)||value.length!==length||!value.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=LIMITS.numericMagnitude))fail('invalid-config',`${label} must contain ${length} finite numbers.`);}
function optionalVector(object,key,length){if(own(object,key))finiteVector(object[key],length,key);}
function validateSeedInput(seed,budget,depth=0){
  if(!plain(seed)||depth>LIMITS.seedDepth)fail('invalid-seed','Seed groups must be plain objects with at most eight nesting levels.');
  const type=seed.type??'circle',types=['circle','ellipse','polygon','sampled','polyline','spline','torus-knot','torusKnot','hopf-link','hopfLink','graph','group','parametric'];
  if(!types.includes(type))fail('invalid-seed',`Unsupported seed type: ${String(type)}`);
  if(own(seed,'curve'))fail('invalid-seed','Imported parametric seeds must use Fourier coefficients or sampled points, not executable callbacks.');
  for(const key of ['center','normal','translation','offset'])optionalVector(seed,key,3);optionalVector(seed,'matrix',9);
  if(seed.normal&&Math.hypot(...seed.normal)===0)fail('invalid-seed','The seed normal must be nonzero.');
  if(own(seed,'closed')&&typeof seed.closed!=='boolean')fail('invalid-seed','Seed closed must be a boolean.');
  for(const key of ['radius','majorRadius','minorRadius','R','r'])if(own(seed,key)&&(!(seed[key]>0)||typeof seed[key]!=='number'||seed[key]>LIMITS.numericMagnitude))fail('invalid-seed',`${key} must be positive and at most 1,000,000.`);
  if(seed.radii){finiteVector(seed.radii,2,'radii');if(seed.radii.some(v=>v<=0))fail('invalid-seed','Ellipse radii must be positive.');}
  if(own(seed,'sides')&&(!Number.isInteger(seed.sides)||seed.sides<3||seed.sides>120))fail('invalid-seed','Polygon sides must be an integer from 3 to 120.');
  for(const key of ['p','q'])if(own(seed,key)&&(!Number.isInteger(seed[key])||seed[key]===0||Math.abs(seed[key])>64))fail('invalid-seed','Torus winding numbers must be nonzero integers of magnitude at most 64.');
  for(const key of ['points','vertices'])if(own(seed,key)){
    if(!Array.isArray(seed[key])||seed[key].length<2)fail('invalid-seed',`${key} must contain at least two points.`);
    budget.points+=seed[key].length;if(budget.points>LIMITS.seedPoints)fail('data-limit','Seed point budget exceeded (20,000 points).');
    seed[key].forEach(p=>finiteVector(p,3,'Seed point'));
  }
  if(own(seed,'edges')){
    if(!Array.isArray(seed.edges)||!seed.edges.length)fail('invalid-seed','Graph edges must be a nonempty list of vertex-index paths.');
    for(const edge of seed.edges){if(!Array.isArray(edge)||edge.length<2||!edge.every(Number.isInteger))fail('invalid-seed','Each graph edge must contain at least two integer vertex indices.');budget.indices+=edge.length;}
    if(budget.indices>LIMITS.seedIndices)fail('data-limit','Graph index budget exceeded (60,000 indices).');
  }
  if(type==='group'){
    if(!Array.isArray(seed.seeds)||!seed.seeds.length||seed.seeds.length>64)fail('invalid-seed','A group must contain between one and 64 seeds.');
    seed.seeds.forEach(s=>validateSeedInput(s,budget,depth+1));
  }else if(++budget.leaves>LIMITS.seedLeaves)fail('data-limit','Too many seed components (maximum 256).');
  if(type==='parametric')for(const axis of ['x','y','z'])if(own(seed,axis)){
    if(!Array.isArray(seed[axis])||seed[axis].length>256)fail('invalid-seed','Fourier axes must contain at most 256 coefficient terms.');
    for(const term of seed[axis]){
      if(!plain(term))fail('invalid-seed','Fourier terms must be coefficient objects.');
      for(const key of ['frequency','cos','sin'])if(own(term,key)&&(typeof term[key]!=='number'||Math.abs(term[key])>LIMITS.numericMagnitude))fail('invalid-seed','Fourier coefficients must be finite numbers of magnitude at most 1,000,000.');
      if(Math.abs(term.frequency??1)>1000)fail('invalid-seed','Fourier frequency magnitude must not exceed 1,000.');
    }
  }
}

/** Imported provenance is a claim, never authorization to display a theorem. */
export function sanitizeConfig(input){
  const config=cloneJSON(input);if(!plain(config))fail('invalid-config','A configuration must be an object.');
  if(!Array.isArray(config.components)||!config.components.length||config.components.length>LIMITS.components)fail('data-limit','A configuration must have between one and 32 types.');
  if(!Array.isArray(config.rules)||config.rules.length>LIMITS.rules)fail('data-limit','A configuration must have at most 512 rules.');
  if(config.initial&&(!Array.isArray(config.initial)||config.initial.length>LIMITS.initial))fail('data-limit','A configuration must have at most 128 initial placements.');
  if(own(config,'depth')&&(!Number.isInteger(config.depth)||config.depth<0||config.depth>16))fail('invalid-config','Recursion depth must be an integer from 0 to 16.');
  const errors=validateConfig(config);if(errors.length)fail('invalid-config',errors.join('; '));
  for(const map of [...config.rules,...config.initial??[]]){optionalVector(map,'matrix',9);optionalVector(map,'translation',3);}
  const budget={points:0,indices:0,leaves:0};let paths=0;
  for(const component of config.components){
    if(component.id.length>128)fail('invalid-config','Type identifiers must not exceed 128 characters.');
    validateSeedInput(component.seed,budget);
    try{const generated=createSeed(component.seed,32);paths+=generated.length;if(paths>LIMITS.seedPaths)fail('data-limit','Too many seed paths (maximum 4,096).');}
    catch(error){if(error instanceof DiscoveryRecordError)throw error;fail('invalid-seed',error.message);}
  }
  for(const rule of config.rules)if(rule.id!==undefined&&(typeof rule.id!=='string'||rule.id.length>128))fail('invalid-config','Rule identifiers must be strings of at most 128 characters.');
  for(const key of ['verified','trusted','provenProperties','analysis','metrics','evidence','novelty','certificate','certificates','proof','theorem','exactScaffold'])delete config[key];
  config.reference=false;config.verifiedReference=false;
  if(config.symmetry){config.symmetry={label:typeof config.symmetry.label==='string'?config.symmetry.label:typeof config.symmetry.declared==='string'?config.symmetry.declared:'Imported symmetry declaration',order:Number.isInteger(config.symmetry.order)&&config.symmetry.order>=0?config.symmetry.order:1,status:'unverified imported declaration',verified:false};}
  if(config.scaffold){
    if(!plain(config.scaffold))fail('invalid-config','Scaffold metadata must be an object.');
    const {construction,component,ports,rolls}=config.scaffold;
    config.scaffold={construction,component,ports,rolls,proofScope:'Imported port-alignment metadata is independently checked against the explicit matrices; this is a numerical construction check, not a formal interval proof.'};
    // Avoid undefined fields in canonical JSON and never restore a broken flag.
    for(const key of Object.keys(config.scaffold))if(config.scaffold[key]===undefined)delete config.scaffold[key];
    const check=validateScaffold(config);
    config.exactScaffold=!!check?.valid;
    if(!check?.valid)config.scaffoldConstraintsBroken=true;
  }
  return config;
}
function textField(value,fallback,max,label){const result=value===undefined?fallback:value;if(typeof result!=='string')fail('invalid-metadata',`${label} must be text.`);const cleaned=result.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();if(cleaned.length>max)fail('invalid-metadata',`${label} must not exceed ${max} characters.`);return cleaned;}
function metadata(input,config){
  const name=textField(input.name,typeof config.name==='string'?config.name:'Untitled discovery',160,'Name')||'Untitled discovery';
  const notes=textField(input.notes,'',8000,'Notes');
  if(input.tags!==undefined&&(!Array.isArray(input.tags)||input.tags.length>24))fail('invalid-metadata','Use at most 24 tags.');
  const tags=[...new Set((input.tags??[]).map(tag=>textField(tag,'',64,'Tag')).filter(Boolean))];
  const parentId=input.parentId==null?null:textField(input.parentId,'',160,'Parent identifier');
  if(input.createdAt!==undefined&&typeof input.createdAt!=='string')fail('invalid-metadata','createdAt must be a valid date string.');
  const date=input.createdAt===undefined?new Date():new Date(input.createdAt);if(!Number.isFinite(date.getTime()))fail('invalid-metadata','createdAt must be a valid date string.');
  const journeySettings=cloneJSON(input.journeySettings??{},{maxBytes:LIMITS.journeyBytes,maxDepth:16});if(!plain(journeySettings))fail('invalid-metadata','Journey settings must be an object.');
  return{name,tags,notes,parentId,journeySettings,createdAt:date.toISOString()};
}
async function hashConfig(config){
  if(!globalThis.crypto?.subtle)fail('crypto-unavailable','This browser needs a secure origin (HTTPS or localhost) to fingerprint discoveries.');
  const hash=await globalThis.crypto.subtle.digest('SHA-256',encoder.encode(canonicalStringify(config)));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function fingerprintConfig(config){return hashConfig(sanitizeConfig(config));}
export async function createRecord(input){
  if(!plain(input))fail('invalid-record','Provide a configuration and discovery metadata.');
  const config=sanitizeConfig(input.config),fields=metadata(input,config),contentHash=await hashConfig(config);
  const record={schema:RECORD_SCHEMA,engine:ENGINE_VERSION,id:`discovery-${contentHash}`,contentHash,...fields,config};
  if(byteLength(JSON.stringify(record))>LIMITS.recordBytes)fail('data-limit','The saved discovery exceeds 512 KiB. Export a smaller JSON configuration.');
  return deepFreeze(cloneJSON(record));
}
export async function importRecord(input,{allowRawConfig=true}={}){
  const parsed=parseJSON(input);
  if(allowRawConfig&&plain(parsed)&&!own(parsed,'schema')&&Array.isArray(parsed.components)&&Array.isArray(parsed.rules))return createRecord({config:parsed});
  if(!plain(parsed)||parsed.schema!==RECORD_SCHEMA)fail('invalid-schema',`Expected ${RECORD_SCHEMA}.`);
  if(parsed.engine!==ENGINE_VERSION)fail('invalid-engine',`Unsupported discovery engine: ${String(parsed.engine)}.`);
  if(typeof parsed.id!=='string'||typeof parsed.contentHash!=='string'||!/^[a-f0-9]{64}$/.test(parsed.contentHash))fail('invalid-fingerprint','The discovery fingerprint is missing or malformed.');
  const record=await createRecord(parsed);
  if(parsed.contentHash!==record.contentHash||parsed.id!==record.id)fail('fingerprint-mismatch','The configuration does not match its saved fingerprint. Import it as a new configuration to create a new variation.');
  return record;
}
export async function updateMetadata(record,patch={}){
  const current=await importRecord(record,{allowRawConfig:false});
  if(!plain(patch)||Object.keys(patch).some(key=>!['name','tags','notes','journeySettings'].includes(key)))fail('invalid-metadata','Only name, tags, notes, and journey settings can be updated without creating a new variation.');
  return createRecord({...current,...patch,config:current.config,createdAt:current.createdAt,parentId:current.parentId});
}
export async function exportRecord(record){return JSON.stringify(await importRecord(record,{allowRawConfig:false}),null,2)+'\n';}

function storageOrDefault(storage){let selected;try{selected=storage??globalThis.localStorage;}catch{fail('storage-unavailable','Browser storage is unavailable. Export the discovery JSON instead.');}if(!selected||typeof selected.getItem!=='function'||typeof selected.setItem!=='function')fail('storage-unavailable','Browser storage is unavailable. Export the discovery JSON instead.');return selected;}
function storageRead(storage,key){try{return storage.getItem(key);}catch{fail('storage-unavailable','The collection could not be read. Existing saved data was left untouched.');}}
const writeQueues=new WeakMap();
function queuedWrite(storage,action){const previous=writeQueues.get(storage)??Promise.resolve(),task=previous.catch(()=>{}).then(action);writeQueues.set(storage,task);return task.finally(()=>{if(writeQueues.get(storage)===task)writeQueues.delete(storage);});}
export async function loadCollection(storage){
  const source=storageOrDefault(storage),raw=storageRead(source,COLLECTION_KEY);if(raw===null)return deepFreeze([]);
  const collection=parseJSON(raw,LIMITS.collectionBytes);
  if(!plain(collection)||collection.schema!==COLLECTION_SCHEMA||!Array.isArray(collection.records)||collection.records.length>LIMITS.collectionRecords)fail('invalid-collection','The saved collection has an unsupported format. Existing data was left untouched.');
  const records=await Promise.all(collection.records.map(r=>importRecord(r,{allowRawConfig:false})));
  if(new Set(records.map(r=>r.id)).size!==records.length)fail('invalid-collection','The collection contains duplicate identifiers. Existing data was left untouched.');
  return deepFreeze(records);
}
function writeCollection(storage,records){
  if(records.length>LIMITS.collectionRecords)fail('collection-limit','This collection already contains 256 discoveries. Export or remove an entry before saving another.');
  const payload={schema:COLLECTION_SCHEMA,records};
  // Apply the same structural limits before writing that the loader applies.
  // A successful save must never create an unreadable collection.
  cloneJSON(payload,{maxBytes:LIMITS.collectionBytes});
  const data=JSON.stringify(payload);if(byteLength(data)>LIMITS.collectionBytes)fail('collection-limit','The collection exceeds its storage limit. Export JSON before saving more.');
  try{storage.setItem(COLLECTION_KEY,data);}catch{fail('storage-quota','The discovery could not be saved because browser storage is full or unavailable. Existing data was left untouched; export JSON instead.');}
  return deepFreeze(records);
}
export async function saveRecord(record,{storage}={}){
  const target=storageOrDefault(storage),valid=await importRecord(record,{allowRawConfig:false});
  return queuedWrite(target,async()=>{const records=[...await loadCollection(target)],index=records.findIndex(r=>r.id===valid.id);if(index<0)records.unshift(valid);else records[index]=await createRecord({...valid,createdAt:records[index].createdAt});return writeCollection(target,records);});
}
/** Quick-save without replacing an existing record's notes, name or journey.
 * Rechecks the collection inside this app's write queue rather than trusting a
 * caller's cached list. An existing entry performs no write at all. This is not
 * cross-tab compare-and-swap: localStorage offers no transaction across tabs.
 */
export async function saveRecordIfAbsent(record,{storage}={}){
  const target=storageOrDefault(storage),valid=await importRecord(record,{allowRawConfig:false});
  return queuedWrite(target,async()=>{
    const records=await loadCollection(target);
    if(records.some(existing=>existing.id===valid.id))return records;
    return writeCollection(target,[valid,...records]);
  });
}
export async function removeRecord(id,{storage}={}){const target=storageOrDefault(storage);return queuedWrite(target,async()=>writeCollection(target,(await loadCollection(target)).filter(r=>r.id!==id)));}

/** Explicit, additive migration. Never deletes or rewrites either legacy key. */
export async function migrateLegacy({storage,keys=LEGACY_KEYS}={}){
  const target=storageOrDefault(storage);return queuedWrite(target,async()=>{
    const records=[...await loadCollection(target)],ids=new Set(records.map(r=>r.id)),skipped=[];let migrated=0;
    for(const key of keys){const raw=storageRead(target,key);if(raw===null)continue;let legacy;
      try{legacy=parseJSON(raw,LIMITS.collectionBytes);if(!Array.isArray(legacy))throw new Error('Legacy value is not an array.');}catch(error){skipped.push({key,message:error.message});continue;}
      for(const [index,item] of legacy.entries())try{
        if(!plain(item))throw new Error('Legacy entry is not an object.');
        const record=await createRecord({config:item.config??item,name:item.name,tags:item.tags??[],notes:typeof item.notes==='string'?item.notes:'',parentId:item.id??null,createdAt:item.savedAt??item.createdAt,journeySettings:item.journeySettings??{}});
        if(ids.has(record.id))continue;if(records.length>=LIMITS.collectionRecords)throw new Error('Collection capacity reached; this legacy entry remains in its original storage key.');
        records.push(record);ids.add(record.id);migrated++;
      }catch(error){skipped.push({key,index,message:error.message});}
    }
    if(migrated)writeCollection(target,records);return deepFreeze({records,migrated,skipped,sources:[...keys]});
  });
}

function base64url(bytes){let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function fromBase64url(text){if(!/^[A-Za-z0-9_-]+$/.test(text)||text.length%4===1)fail('invalid-share','The share link contains invalid base64 data.');let binary;try{binary=atob(text.replace(/-/g,'+').replace(/_/g,'/'));}catch{fail('invalid-share','The share link is damaged.');}return Uint8Array.from(binary,c=>c.charCodeAt(0));}
async function collect(stream,maxBytes){const reader=stream.getReader(),chunks=[];let total=0;try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel().catch(()=>{});fail('share-too-large','The expanded share link exceeds 512 KiB. Use a bounded JSON configuration instead.');}chunks.push(value);}}finally{reader.releaseLock();}const result=new Uint8Array(total);let offset=0;for(const c of chunks){result.set(c,offset);offset+=c.length;}return result;}
function urlLimit(value=LIMITS.urlChars){if(!Number.isInteger(value)||value<8)fail('invalid-share','The share URL limit must be a positive integer.');return Math.min(value,LIMITS.urlChars);}
export async function encodeShare(record,{compression='auto',maxUrlChars=LIMITS.urlChars}={}){
  if(!['auto','gzip','none'].includes(compression))fail('invalid-share','Unknown share compression mode.');
  const limit=urlLimit(maxUrlChars);
  const valid=await importRecord(record,{allowRawConfig:false}),bytes=encoder.encode(JSON.stringify(valid));let payload=bytes,format='j';
  if(compression!=='none'){
    if(typeof globalThis.CompressionStream==='function'){
      const zipped=await collect(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip')),LIMITS.recordBytes);
      if(compression==='gzip'||zipped.byteLength<bytes.byteLength){payload=zipped;format='g';}
    }else if(compression==='gzip')fail('compression-unavailable','This browser cannot create compressed share links. Export JSON or use an uncompressed link.');
  }
  const token=`ll1${format}.${base64url(payload)}`;
  if(token.length+7>limit)fail('share-too-large','This discovery is too large for a share URL. Export its JSON file instead.');
  return token;
}
export async function decodeShare(value){
  if(typeof value!=='string'||value.length>LIMITS.urlChars)fail('share-too-large','The share URL exceeds 24,000 characters. Import a JSON file instead.');
  let token=value;if(value.includes('://')){try{token=new URL(value).hash;}catch{fail('invalid-share','The share URL is invalid.');}}
  if(token.startsWith('#share='))token=token.slice(7);else if(token.startsWith('share='))token=token.slice(6);
  const match=/^ll1([gj])\.([A-Za-z0-9_-]+)$/.exec(token);if(!match)fail('invalid-share','Unsupported or damaged share-link version.');
  const data=fromBase64url(match[2]);let bytes;
  if(match[1]==='g'){
    if(typeof globalThis.DecompressionStream!=='function')fail('compression-unavailable','This browser cannot open compressed links. Ask for the discovery JSON file.');
    try{bytes=await collect(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),LIMITS.recordBytes);}catch(error){if(error instanceof DiscoveryRecordError)throw error;fail('invalid-share','The compressed share link is damaged.');}
  }else{if(data.byteLength>LIMITS.recordBytes)fail('share-too-large','The share payload exceeds 512 KiB.');bytes=data;}
  let json;try{json=decoder.decode(bytes);}catch{fail('invalid-share','The share payload is not valid UTF-8.');}
  return importRecord(json,{allowRawConfig:false});
}
export async function buildShareHash(record,options={}){return '#share='+await encodeShare(record,options);}
export async function buildShareURL(record,baseURL,options={}){
  let url;try{url=new URL(baseURL);}catch{fail('invalid-share','A full base URL is required to build the share link.');}
  if(!['http:','https:'].includes(url.protocol))fail('invalid-share','Share links require an HTTP or HTTPS application URL.');
  url.hash=await buildShareHash(record,options);const result=url.href;
  if(result.length>urlLimit(options.maxUrlChars))fail('share-too-large','This discovery is too large for the current share URL. Export its JSON file instead.');
  return result;
}
