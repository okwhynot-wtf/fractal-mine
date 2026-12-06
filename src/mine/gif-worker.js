import * as gifenc from 'gifenc';

// Vite resolves the ESM build; Node tests resolve the package's CommonJS build.
const { GIFEncoder, quantize, applyPalette } = gifenc.GIFEncoder ? gifenc : gifenc.default;

/** Streaming worker protocol: init → sequential frame/ack → finish/bytes. */
export function createGifWorkerHandler(postMessage) {
  let gif, plan, palette, nextFrame = 0;
  return ({ data }) => {
    const { type, requestId } = data ?? {};
    try {
      if (type === 'init') {
        if (gif) throw new Error('A GIF is already being encoded.');
        plan = data.plan;
        const { width, height, frameCount, delayMs } = plan ?? {};
        if (!Number.isInteger(width) || width < 1 || width > 480 || !Number.isInteger(height) || height < 1 || height > 854
          || !Number.isInteger(frameCount) || frameCount < 1 || frameCount > 180
          || !Number.isInteger(delayMs) || delayMs < 20 || delayMs > 1000 || delayMs % 10 !== 0) {
          throw new Error('Invalid GIF encoding budget or timing.');
        }
        gif = GIFEncoder(); palette = undefined; nextFrame = 0;
        postMessage({ type: 'ready', requestId });
      } else if (type === 'frame') {
        if (!gif) throw new Error('Initialize the GIF encoder before adding frames.');
        if (data.index !== nextFrame || nextFrame >= plan.frameCount) throw new Error('GIF frames must arrive in sequence within the frame budget.');
        if (!(data.rgba instanceof ArrayBuffer) || data.rgba.byteLength !== plan.width * plan.height * 4) throw new Error('GIF frame has the wrong RGBA size.');
        const rgba = new Uint8Array(data.rgba);
        if (!palette) palette = quantize(rgba, 256, { format: 'rgb565' });
        const indexed = applyPalette(rgba, palette, 'rgb565');
        gif.writeFrame(indexed, plan.width, plan.height, { palette: nextFrame === 0 ? palette : undefined,
          delay: plan.delayMs, repeat: 0, dispose: 1 });
        nextFrame++;
        postMessage({ type: 'frame', requestId, completed: nextFrame });
      } else if (type === 'finish') {
        if (!gif || nextFrame !== plan.frameCount) throw new Error('Cannot finish an incomplete GIF.');
        gif.finish();
        const bytes = gif.bytes();
        gif = undefined; palette = undefined; plan = undefined;
        postMessage({ type: 'complete', requestId, bytes: bytes.buffer }, [bytes.buffer]);
      } else {
        throw new Error('Unknown GIF worker request.');
      }
    } catch (error) {
      postMessage({ type: 'error', requestId, message: error?.message ?? String(error) });
    }
  };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof document === 'undefined') {
  self.onmessage = createGifWorkerHandler((message, transfer) => self.postMessage(message, transfer ?? []));
}
