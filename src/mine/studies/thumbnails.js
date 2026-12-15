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
}
export async function forgetView(id){
  if(globalThis.caches)await (await caches.open(cacheName)).delete(path(id));
}
