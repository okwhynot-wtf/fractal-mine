/** Browser-local preferences only. This module never reads or removes saved recipes. */
export const CURATION_KEY='loop-lab-curation-v1';
export const CURATION_SCHEMA='loop-lab-curation-v1';
export const CURATION_LIMITS=Object.freeze({entries:10000,bytes:1024*1024});
const encoder=new TextEncoder();
const hashPattern=/^[a-f0-9]{64}$/;
const fail=(code,message)=>{throw new CurationError(code,message);};

export class CurationError extends Error{
  constructor(code,message){super(message);this.name='CurationError';this.code=code;}
}
function validateKey(key){
  if(typeof key!=='string'||!hashPattern.test(key))fail('invalid-key','A curation key must be a recipe content hash: 64 lowercase hexadecimal characters.');
}
function snapshot(favourites=[],dismissed=[]){
  return Object.freeze({schema:CURATION_SCHEMA,favourites:Object.freeze([...favourites].sort()),dismissed:Object.freeze([...dismissed].sort())});
}
function checkLimit(favourites,dismissed){
  if(favourites.length+dismissed.length>CURATION_LIMITS.entries)fail('preferences-limit','Favourites and dismissals have reached their 10,000-entry limit. Remove a preference or restore dismissed finds before adding more. No entries were evicted.');
}
function parse(raw){
  if(raw===null)return snapshot();
  if(typeof raw!=='string')fail('invalid-state','Stored curation preferences are malformed. Existing data was left untouched.');
  if(raw.length>CURATION_LIMITS.bytes||encoder.encode(raw).byteLength>CURATION_LIMITS.bytes)fail('preferences-limit','Stored curation preferences exceed the 1 MiB limit. Existing data was left untouched.');
  let value;try{value=JSON.parse(raw);}catch{fail('invalid-state','Stored curation preferences could not be read. Existing data was left untouched.');}
  if(!value||typeof value!=='object'||Array.isArray(value)||value.schema!==CURATION_SCHEMA||Object.keys(value).some(key=>!['schema','favourites','dismissed'].includes(key))||!Array.isArray(value.favourites)||!Array.isArray(value.dismissed))fail('invalid-state','Stored curation preferences have an unsupported format. Existing data was left untouched.');
  checkLimit(value.favourites,value.dismissed);
  for(const list of [value.favourites,value.dismissed]){
    if(list.some(key=>typeof key!=='string'||!hashPattern.test(key))||new Set(list).size!==list.length)fail('invalid-state','Stored curation preferences contain invalid or repeated recipe hashes. Existing data was left untouched.');
  }
  return snapshot(value.favourites,value.dismissed);
}

/**
 * Call load() before displaying preferences. Until then the snapshot is empty.
 * load(), snapshot(), and mutations return frozen objects with frozen arrays:
 * {schema, favourites: string[], dismissed: string[]}.
 *
 * Flags are independent. Unhearting never deletes a saved recipe or a dismissal.
 * Mutations reread storage so separate instances in the same app do not overwrite
 * one another's intervening edits. localStorage does not provide cross-tab CAS;
 * call load() in response to a storage event to refresh another tab's changes.
 */
export class CurationStore{
  #storage;
  #state=snapshot();
  #favourites=new Set();
  #dismissed=new Set();
  constructor({storage}={}){this.#storage=storage;}
  #getStorage(){
    let storage;try{storage=this.#storage??globalThis.localStorage;}catch{fail('storage-unavailable','Browser storage is unavailable. Existing curation preferences were left untouched.');}
    if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')fail('storage-unavailable','Browser storage is unavailable. Existing curation preferences were left untouched.');
    return storage;
  }
  #read(storage){
    let raw;try{raw=storage.getItem(CURATION_KEY);}catch{fail('storage-unavailable','Curation preferences could not be read. Existing data was left untouched.');}
    return parse(raw);
  }
  #commit(next){
    this.#state=next;this.#favourites=new Set(next.favourites);this.#dismissed=new Set(next.dismissed);
    return this.#state;
  }
  load(){return this.#commit(this.#read(this.#getStorage()));}
  snapshot(){return this.#state;}
  isFavourite(key){validateKey(key);return this.#favourites.has(key);}
  isDismissed(key){validateKey(key);return this.#dismissed.has(key);}
  #mutate(change){
    const storage=this.#getStorage(),latest=this.#read(storage);
    const favourites=new Set(latest.favourites),dismissed=new Set(latest.dismissed);
    change(favourites,dismissed);checkLimit([...favourites],[...dismissed]);
    const next=snapshot(favourites,dismissed),serialized=JSON.stringify(next);
    if(encoder.encode(serialized).byteLength>CURATION_LIMITS.bytes)fail('preferences-limit','Curation preferences exceed the 1 MiB limit. No entries were evicted.');
    // localStorage.setItem is atomic on failure. Commit UI state only after it succeeds.
    try{storage.setItem(CURATION_KEY,serialized);}catch{fail('storage-write','Favourites and dismissals could not be saved. Browser storage is full or unavailable; existing preferences were not changed.');}
    return this.#commit(next);
  }
  setFavourite(key,value){
    validateKey(key);if(typeof value!=='boolean')fail('invalid-value','Favourite state must be true or false.');
    return this.#mutate(favourites=>{if(value)favourites.add(key);else favourites.delete(key);});
  }
  setDismissed(key,value){
    validateKey(key);if(typeof value!=='boolean')fail('invalid-value','Dismissed state must be true or false.');
    return this.#mutate((_,dismissed)=>{if(value)dismissed.add(key);else dismissed.delete(key);});
  }
  restoreAllDismissed(){return this.#mutate((_,dismissed)=>dismissed.clear());}
}
