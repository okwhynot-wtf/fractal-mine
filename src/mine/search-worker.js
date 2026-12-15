import {mineSpatial} from './studies/miner.js';
import {studySchema} from './studies/catalogue.js';
import { mine } from './search.js';

export function createSearchWorkerHandler(postMessage) {
  return ({ data }) => {
    const { id, options } = data ?? {};
    try {
      const report=progress=>postMessage({id,progress});
      if(options?.parents?.[0]?.config?.schema===studySchema){
        return mineSpatial(options,report)
          .then(result=>postMessage({id,result}))
          .catch(error=>postMessage({id,error:error.message}));
      }
      const result = mine(options, report);
      postMessage({ id, result });
    } catch (error) {
      postMessage({ id, error: error?.message ?? String(error) });
    }
  };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof document === 'undefined') {
  self.onmessage = createSearchWorkerHandler(message => self.postMessage(message));
}
