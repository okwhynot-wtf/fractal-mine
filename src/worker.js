import { generate, analyzeConfig, analyzeFinite } from './engine/index.js';
import { runSearch } from './discovery/novelty.js';
import {completePreview} from './mine/complete-preview.js';
import {loomModel,loomPreview} from './mine/loom-preview.js';
self.onmessage=async({data})=>{
  const {id,type,config,options}=data;
  try{
    if(type==='generate-complete'){
      const model=loomModel(config);
      const geometry=model?loomPreview(model,options):completePreview(config,options);
      const transfer=model?geometry.curves.batches.map(b=>b.transforms.buffer):[];
      self.postMessage({id,result:{...geometry,analysis:analyzeConfig(config)}},transfer);
    }
    if(type==='generate'){const geometry=generate(config,options);self.postMessage({id,result:{...geometry,analysis:analyzeConfig(config)}});}
    if(type==='analyze'){const depth=Math.min(options?.depth??2,2),requested=options?.generations??'all',generations=requested==='all'||requested==='last'?requested:[Math.min(+requested,depth)];const geometry=generate(config,{depth,generations,maxCurves:80,maxPoints:12000,samples:32});self.postMessage({id,result:{finite:analyzeFinite(geometry.curves,{maxPairs:1000}),stats:geometry.stats}});}
    if(type==='search'){const result=runSearch({...options,onProgress:progress=>self.postMessage({id,progress}),evaluation:options.evaluation??{depth:2,samples:24,maxCurves:2400,maxPoints:80000}});self.postMessage({id,result});}
  }catch(error){self.postMessage({id,error:error.message});}
};
