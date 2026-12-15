import {drawPreview} from './preview.js';
self.onmessage=async({data})=>{
  try{
    const canvas=new OffscreenCanvas(480,360);
    await drawPreview(canvas,data);
    self.postMessage(await canvas.convertToBlob({type:'image/webp',quality:.9}));
  }catch{self.postMessage(null);}
};
