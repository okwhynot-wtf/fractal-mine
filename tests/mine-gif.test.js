import test from 'node:test';
import assert from 'node:assert/strict';
import { planJourneyGif, exportJourneyGif } from '../src/mine/gif-export.js';
import { createGifWorkerHandler } from '../src/mine/gif-worker.js';

// Read the GIF container independently of gifenc to verify timing and palettes.
function inspectGif(buffer) {
  const b = new Uint8Array(buffer), word = i => b[i] | b[i + 1] << 8;
  assert.equal(new TextDecoder().decode(b.slice(0, 6)), 'GIF89a');
  const info = { width: word(6), height: word(8), frames: [], repeat: null };
  let i = 13 + (b[10] & 128 ? 3 * 2 ** ((b[10] & 7) + 1) : 0), delay;
  const blocks = () => { const out = []; while (b[i]) { const n = b[i++]; out.push(...b.slice(i, i + n)); i += n; } i++; return out; };
  while (i < b.length) {
    const marker = b[i++];
    if (marker === 0x3b) { info.finished = true; break; }
    if (marker === 0x21) {
      const label = b[i++];
      if (label === 0xf9) { assert.equal(b[i++], 4); i++; delay = word(i); i += 4; }
      else if (label === 0xff) {
        const n = b[i++], name = new TextDecoder().decode(b.slice(i, i + n)); i += n;
        const data = blocks(); if (name === 'NETSCAPE2.0') info.repeat = data[1] | data[2] << 8;
      } else blocks();
    } else if (marker === 0x2c) {
      const width = word(i + 4), height = word(i + 6), packed = b[i + 8]; i += 9;
      const localPalette = !!(packed & 128);
      if (localPalette) i += 3 * 2 ** ((packed & 7) + 1);
      i++; const compressed = blocks();
      assert.ok(compressed.length > 0);
      info.frames.push({ width, height, delay, localPalette });
    } else assert.fail(`Unexpected GIF block ${marker} at ${i - 1}`);
  }
  assert.equal(info.finished, true); return info;
}

test('GIF plan preserves default 10 FPS timing and enforces browser budgets', () => {
  const plan = planJourneyGif();
  assert.equal(plan.delayMs, 100); assert.equal(plan.frameCount, 120); assert.equal(plan.seconds, 12);
  assert.equal(planJourneyGif({ fps: 24, seconds: 1 }).fps, 25); // GIF centisecond quantization is exposed.
  for (const options of [{ width: 481 }, { height: 855 }, { seconds: 19 }, { fps: 51 }, { fps: NaN }, { width: 2.5 }, { seconds: Infinity }]) {
    assert.throws(() => planJourneyGif(options), RangeError);
  }
});

test('streamed GIF has full frames, one stable palette, 10-centisecond delays, and infinite looping', () => {
  const replies = [], handle = createGifWorkerHandler(data => replies.push(data));
  const plan = planJourneyGif({ width: 2, height: 2, seconds: .3 });
  handle({ data: { type: 'init', requestId: 1, plan } });
  for (let index = 0; index < 3; index++) {
    const rgba = new Uint8Array([0, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255, 255, 255, 255, 255]);
    if (index) rgba.set([0, 0, 255, 255], 4); // New colour cannot change the global palette.
    handle({ data: { type: 'frame', requestId: index + 2, index, rgba: rgba.buffer } });
  }
  handle({ data: { type: 'finish', requestId: 5 } });
  assert.equal(replies.at(-1).type, 'complete');
  const gif = inspectGif(replies.at(-1).bytes);
  assert.equal(gif.width, 2); assert.equal(gif.height, 2); assert.equal(gif.repeat, 0);
  assert.equal(gif.frames.length, 3);
  for (const frame of gif.frames) assert.deepEqual(frame, { width: 2, height: 2, delay: 10, localPalette: false });
});

test('worker refuses out-of-order frames and incomplete finalization', () => {
  const replies = [], handle = createGifWorkerHandler(data => replies.push(data));
  handle({ data: { type: 'init', requestId: 1, plan: planJourneyGif({ width: 2, height: 2, seconds: .2 }) } });
  handle({ data: { type: 'frame', requestId: 2, index: 1, rgba: new ArrayBuffer(16) } });
  assert.equal(replies.at(-1).type, 'error'); assert.match(replies.at(-1).message, /sequence/);
  handle({ data: { type: 'finish', requestId: 3 } });
  assert.match(replies.at(-1).message, /incomplete/);
});

function fakeBrowser(t, { frameAction } = {}) {
  const oldDocument = globalThis.document, oldWorker = globalThis.Worker, workers = [];
  const context = { fillRect() {}, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255, 255, 255, 255, 255]) }) };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
  globalThis.Worker = class {
    constructor(url, options) {
      assert.ok(String(url).endsWith('/gif-worker.js')); assert.equal(options.type, 'module');
      this.handle = createGifWorkerHandler(data => { if (!this.terminated) this.onmessage?.({ data }); });
      workers.push(this);
    }
    postMessage(data) { queueMicrotask(() => { if (this.terminated) return; if (data.type === 'frame' && frameAction?.(this, data)) return; this.handle({ data }); }); }
    terminate() { this.terminated = true; }
  };
  t.after(() => { if (oldDocument === undefined) delete globalThis.document; else globalThis.document = oldDocument; if (oldWorker === undefined) delete globalThis.Worker; else globalThis.Worker = oldWorker; });
  const original = { width: 901, height: 600, pixelRatio: 2, aspect: 901 / 600, playing: true, progress: .37 };
  let state = { ...original }, restored = 0;
  const positions = [];
  const journey = {
    captureState: () => ({ ...state }),
    pause: () => { state.playing = false; },
    renderAt: (u, options) => { positions.push(u); state = { ...state, ...options, progress: u }; return { width: 2, height: 2 }; },
    restoreState: snapshot => { state = snapshot; restored++; }
  };
  return { journey, positions, workers, original, get state() { return state; }, get restored() { return restored; } };
}

test('export samples i/N without an endpoint duplicate and restores playback and render state', async t => {
  const env = fakeBrowser(t), progress = [];
  const blob = await exportJourneyGif(env.journey, { width: 2, height: 2, seconds: .3, onProgress: value => progress.push(value) });
  assert.equal(blob.type, 'image/gif'); assert.deepEqual(env.positions, [0, 1 / 3, 2 / 3]);
  assert.equal(inspectGif(await blob.arrayBuffer()).frames.length, 3);
  assert.deepEqual(env.state, env.original); assert.equal(env.restored, 1);
  assert.equal(progress.at(-1).phase, 'complete'); assert.ok(env.workers.every(w => w.terminated));
});

test('cancellation during an in-flight frame terminates the worker and restores preview state', async t => {
  const controller = new AbortController();
  const env = fakeBrowser(t, { frameAction: () => { controller.abort(); return true; } });
  await assert.rejects(exportJourneyGif(env.journey, { width: 2, height: 2, seconds: .3, signal: controller.signal }), { name: 'AbortError' });
  assert.equal(env.positions.length, 1); assert.deepEqual(env.state, env.original); assert.equal(env.restored, 1);
  assert.ok(env.workers.every(w => w.terminated));
});

test('worker encoding errors still restore playback and renderer state', async t => {
  const env = fakeBrowser(t, { frameAction: (worker, data) => { worker.onmessage({ data: { type: 'error', requestId: data.requestId, message: 'Encoding failed in test' } }); return true; } });
  await assert.rejects(exportJourneyGif(env.journey, { width: 2, height: 2, seconds: .3 }), /Encoding failed in test/);
  assert.deepEqual(env.state, env.original); assert.equal(env.restored, 1); assert.ok(env.workers.every(w => w.terminated));
});
