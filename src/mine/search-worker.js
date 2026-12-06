import { mine } from './search.js';

export function createSearchWorkerHandler(postMessage) {
  return ({ data }) => {
    const { id, options } = data ?? {};
    try {
      const result = mine(options, progress => postMessage({ id, progress }));
      postMessage({ id, result });
    } catch (error) {
      postMessage({ id, error: error?.message ?? String(error) });
    }
  };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof document === 'undefined') {
  self.onmessage = createSearchWorkerHandler(message => self.postMessage(message));
}
