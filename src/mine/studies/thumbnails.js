// Optional local stills stay separate from portable recipes. The family artwork
// remains available with private browsing, an empty cache or an imported recipe.
const cacheName='fractal-mine-study-views-v1';
const path=id=>new URL('./.study-view/'+encodeURIComponent(id),location.href).href;

export async function rememberView(id,canvas){
  if(!globalThis.caches||!canvas?.width)return;
  const still=document.createElement('canvas');
  still.width=480;still.height=360;
  const ctx=still.getContext('2d');
  ctx.fillStyle='#070e17';ctx.fillRect(0,0,480,360);
  const scale=Math.min(480/canvas.width,360/canvas.height);
  const w=canvas.width*scale,h=canvas.height*scale;
  ctx.drawImage(canvas,(480-w)/2,(360-h)/2,w,h);
  const blob=await new Promise(resolve=>still.toBlob(resolve,'image/webp',.88));
  if(blob)await (await caches.open(cacheName)).put(path(id),new Response(blob));
}

export async function showView(id,img){
  if(!globalThis.caches)return;
  const result=await (await caches.open(cacheName)).match(path(id));
  if(!result||!img.isConnected)return;
  const blob=await result.blob();
  if(!img.isConnected||!['image/webp','image/png'].includes(blob.type))return;
  const url=URL.createObjectURL(blob);
  img.src=url;
  try{await img.decode();}finally{URL.revokeObjectURL(url);}
  return true;
}
export async function forgetView(id){
  if(globalThis.caches)await (await caches.open(cacheName)).delete(path(id));
}

// Queue only cards near the viewport. Drop stale cards after a filter or a
// navigation change and reuse the generated previews when returning to results.
const pending=new Map(),cache=new Map();
let busy=false,worker,observer,failed=false;
function display(img,blob){
  if(!img.isConnected)return;
  const url=URL.createObjectURL(blob);
  img.src=url;
  img.decode().catch(()=>{}).finally(()=>URL.revokeObjectURL(url));
}
async function drain(){
  if(busy)return;
  busy=true;
  while(pending.size){
    const [img,entry]=pending.entries().next().value;
    pending.delete(img);
    if(!img.isConnected)continue;
    try{
      if(entry.favourite!==undefined&&await showView(entry.id,img).catch(()=>false))continue;
      let blob=cache.get(entry.id);
      if(!blob&&!failed&&typeof OffscreenCanvas!=='undefined'){
        worker??=new Worker(new URL('./preview-worker.js',import.meta.url),{type:'module'});
        blob=await new Promise(resolve=>{
          worker.onmessage=({data})=>resolve(data);
          worker.onerror=()=>{failed=true;resolve(null);};
          worker.postMessage(entry.study);
        });
      }
      if(!blob){
        const canvas=document.createElement('canvas');
        canvas.width=480;canvas.height=360;
        await (await import('./preview.js')).drawPreview(canvas,entry.study);
        blob=await new Promise(resolve=>canvas.toBlob(resolve));
      }
      if(!blob)continue;
      cache.set(entry.id,blob);
      if(cache.size>144)cache.delete(cache.keys().next().value);
      display(img,blob);
    }catch(error){console.warn('Could not render the recipe preview.',error);}
  }
  busy=false;
}
const recipes=new WeakMap();
export function showPreview(entry,img){
  observer??=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries)if(isIntersecting){
      observer.unobserve(target);
      pending.set(target,recipes.get(target));
    }
    drain();
  },{rootMargin:'400px'});
  recipes.set(img,entry);
  observer.observe(img);
}
