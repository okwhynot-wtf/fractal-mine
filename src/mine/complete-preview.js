import {generate} from '../engine/index.js';

// Never display a prefix of a generation as if it were the complete structure.
// This matters particularly for rotation orbits: clipping the last few copies
// would turn a symmetric recipe into an apparently asymmetric preview.
export function completePreview(config,options={}){
  const requestedDepth=options.depth??config.depth??3;
  if(!Number.isInteger(requestedDepth)||requestedDepth<0||requestedDepth>16)throw new Error('Recursion depth must be an integer from 0 to 16');
  const requested=options.generations??((config.constructionMode??config.mode)==='condensation'?'all':'last');
  if(Array.isArray(requested)&&requested.some(n=>!Number.isInteger(n)||n<0||n>requestedDepth))throw new Error('Selected generations must lie within the requested depth');
  for(let depth=requestedDepth;depth>=0;depth--){
    const generations=Array.isArray(requested)
      ? [...new Set(requested.map(n=>Math.min(n,depth)))]
      : requested;
    const result=generate(config,{...options,depth,generations});
    if(!result.stats.truncated)return {...result,preview:{requestedDepth,effectiveDepth:depth,reduced:depth<requestedDepth}};
  }
  throw new Error('The complete seed exceeds the preview budget. Choose a smaller seed.');
}
