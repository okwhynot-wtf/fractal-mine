const activeJourneys = new WeakSet();
const abortError = () => new DOMException('GIF export cancelled.', 'AbortError');

/** GIF delays are integer centiseconds. Defaults produce 120 frames at 100 ms. */
export function planJourneyGif({ width = 360, height = 640, fps = 10, seconds = 12 } = {}) {
  if (!Number.isInteger(width) || width < 1 || width > 480 || !Number.isInteger(height) || height < 1 || height > 854) {
    throw new RangeError('GIF dimensions must be whole pixels between 1×1 and 480×854.');
  }
  if (!Number.isFinite(fps) || fps < 1 || fps > 50) throw new RangeError('GIF frame rate must be between 1 and 50 FPS.');
  if (!Number.isFinite(seconds) || seconds <= 0) throw new RangeError('GIF duration must be positive.');
  const delayMs = Math.max(20, Math.round(100 / fps) * 10);
  const frameCount = Math.max(1, Math.round(seconds * 1000 / delayMs));
  if (frameCount > 180) throw new RangeError('GIF export is limited to 180 frames. Reduce duration or frame rate.');
  return { width, height, frameCount, delayMs, fps: 1000 / delayMs, seconds: frameCount * delayMs / 1000,
    palette: 'One 256-colour palette from the first frame; later-only colours may be approximated. No dithering.' };
}

/**
 * Export a complete deterministic journey cycle, at u = i / N (never u = 1).
 * Requires captureState(), pause(), renderAt(), restoreState(). The journey owns
 * playback/camera/renderer restoration. One RGBA frame is in flight at a time.
 * Main app owns the download and disables editing while this promise is pending.
 */
export async function exportJourneyGif(journey, options = {}) {
  const { signal, onProgress } = options, plan = planJourneyGif(options);
  for (const name of ['captureState', 'pause', 'renderAt', 'restoreState']) {
    if (typeof journey?.[name] !== 'function') throw new TypeError(`Journey GIF export requires ${name}().`);
  }
  if (signal?.aborted) throw abortError();
  if (activeJourneys.has(journey)) throw new Error('A GIF export is already running for this journey.');
  activeJourneys.add(journey);
  let worker, pending, requestId = 0, snapshot, captured = false, failure;
  const checkCancelled = () => { if (signal?.aborted) throw abortError(); };
  const failPending = error => { const current = pending; pending = undefined; current?.reject(error); };
  const cancel = () => { worker?.terminate(); failPending(abortError()); };
  const request = (type, data = {}, transfer = []) => new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    const id = ++requestId;
    pending = { id, resolve, reject };
    try { worker.postMessage({ type, requestId: id, ...data }, transfer); }
    catch (error) { failPending(error); }
  });
  const progress = (phase, completed) => onProgress?.({ phase, completed, total: plan.frameCount,
    fraction: completed / plan.frameCount, ...plan });
  try {
    snapshot = await journey.captureState(); captured = true;
    checkCancelled();
    await journey.pause();
    checkCancelled();
    const canvas = document.createElement('canvas');
    canvas.width = plan.width; canvas.height = plan.height;
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!context) throw new Error('A 2D canvas is required to capture GIF frames.');
    worker = new Worker(new URL('./gif-worker.js', import.meta.url), { type: 'module', name: 'journey-gif' });
    worker.onmessage = ({ data }) => {
      if (!pending || data.requestId !== pending.id) return;
      const current = pending; pending = undefined;
      if (data.type === 'error') current.reject(new Error(data.message || 'GIF encoding failed.'));
      else current.resolve(data);
    };
    worker.onerror = event => { event.preventDefault?.(); failPending(new Error(event.message || 'The GIF worker could not run.')); };
    worker.onmessageerror = () => failPending(new Error('The GIF worker returned unreadable data.'));
    signal?.addEventListener('abort', cancel, { once: true });
    progress('preparing', 0);
    await request('init', { plan });
    for (let index = 0; index < plan.frameCount; index++) {
      checkCancelled();
      let frame = journey.renderAt(index / plan.frameCount, { width: plan.width, height: plan.height, pixelRatio: 1 });
      if (frame?.then) frame = await frame;
      checkCancelled();
      if (!frame || !frame.width || !frame.height) throw new Error('The journey returned an empty GIF frame.');
      context.fillStyle = '#000000'; context.fillRect(0, 0, plan.width, plan.height);
      context.drawImage(frame, 0, 0, plan.width, plan.height);
      const rgba = context.getImageData(0, 0, plan.width, plan.height).data;
      await request('frame', { index, rgba: rgba.buffer }, [rgba.buffer]);
      progress('encoding', index + 1);
    }
    checkCancelled();
    const result = await request('finish');
    checkCancelled();
    const blob = new Blob([result.bytes], { type: 'image/gif' });
    progress('complete', plan.frameCount);
    return blob;
  } catch (error) {
    failure = error; throw error;
  } finally {
    signal?.removeEventListener('abort', cancel);
    worker?.terminate();
    try {
      if (captured) await journey.restoreState(snapshot);
    } catch (restoreError) {
      if (failure) throw new AggregateError([failure, restoreError], 'GIF export failed and the preview could not be restored.');
      throw restoreError;
    } finally {
      activeJourneys.delete(journey);
    }
  }
}
