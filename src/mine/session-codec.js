/** Native streaming gzip, with limits applied before joining decompressed chunks. */
const codecError=(code,message)=>Object.assign(new Error(message),{name:'SessionStoreError',code});
async function collect(stream,maxBytes){
  const reader=stream.getReader(),chunks=[];let length=0;
  try{for(;;){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>maxBytes){await reader.cancel();throw codecError('data-limit','Expanded session data exceeds its byte limit. Nothing was changed.');}chunks.push(value);}}
  catch(error){try{await reader.cancel();}catch{}throw error;}
  const joined=new Uint8Array(length);let offset=0;for(const chunk of chunks){joined.set(chunk,offset);offset+=chunk.byteLength;}return joined;
}
export async function gzipText(text,maxBytes){
  if(typeof CompressionStream!=='function')throw codecError('compression-unavailable','This browser needs native gzip support to save compressed mining history.');
  return collect(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip')),maxBytes);
}
export async function ungzipText(data,{maxBytes,expectedBytes}={}){
  if(!Number.isSafeInteger(expectedBytes)||expectedBytes<0||expectedBytes>maxBytes)throw codecError('data-limit','The declared expanded session size exceeds its byte limit.');
  if(typeof DecompressionStream!=='function')throw codecError('compression-unavailable','This browser needs native gzip support to read this mining backup.');
  let decoded;
  try{decoded=await collect(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),Math.min(expectedBytes,maxBytes));}
  catch(error){if(error?.name==='SessionStoreError')throw error;throw codecError('integrity-mismatch','Compressed session data is damaged or incomplete. Existing sessions were left unchanged.');}
  if(decoded.byteLength!==expectedBytes)throw codecError('integrity-mismatch','The expanded session size does not match its declared size.');
  try{return new TextDecoder('utf-8',{fatal:true}).decode(decoded);}catch{throw codecError('invalid-json','Compressed session data is not valid UTF-8.');}
}
export function toBase64(data){let text='';for(let i=0;i<data.length;i+=32768)text+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(text);}
export function fromBase64(text,maxBytes){
  if(typeof text!=='string'||text.length>Math.ceil(maxBytes/3)*4||text.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(text))throw codecError('invalid-bundle','Compressed session data is not bounded base64.');
  const decoded=atob(text);if(decoded.length>maxBytes)throw codecError('data-limit','Compressed session data exceeds its byte limit.');return Uint8Array.from(decoded,c=>c.charCodeAt(0));
}
