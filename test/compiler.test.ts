import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compile, type ImageAsset } from '../src/compiler.ts';
import { imageSize, loadImage } from '../src/images.ts';
import { parseSpec } from '../src/spec.ts';
import { createOutliner, type TextOutliner } from '../src/text.ts';

const images = new Map<string, ImageAsset>([['a.png', { width: 100, height: 200, dataUri: 'data:image/png;base64,AA==' }]]);
const square: TextOutliner = () => [{ v: [[0, 0], [1, 0], [1, 1]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] }];
const build = (scenes: unknown[], extra = {}) => compile(parseSpec({ scenes, ...extra }), images, square);
const screens = [
  { type: 'titleImage', title: 'One', image: 'a.png', durationSeconds: 2 },
  { type: 'titleImage', title: 'Two', image: 'a.png', durationSeconds: 3 },
];
const textScene = { type: 'titleText', title: 'Title', description: 'Description' };

test('scenes follow each other and share assets', () => {
  const lottie = build(screens);
  assert.equal(lottie.op, 150);
  assert.equal(lottie.assets.length, 1);
  assert.equal(lottie.layers.length, 5);
});

test('output is deterministic', () => {
  assert.equal(JSON.stringify(build(screens)), JSON.stringify(build(screens)));
});

test('a text scene needs no image', () => {
  const lottie = build([textScene]);
  assert.equal(lottie.assets.length, 0);
  assert.equal(lottie.layers.length, 6); // title, description, 3 circles, background
});

test('every visual keeps keyframes ordered and ids unique', () => {
  for (const visual of ['rings', 'cards', 'duel', 'reward']) {
    for (const durationSeconds of [1, 3]) {
      const layers = build([{ ...textScene, visual, durationSeconds }]).layers;
      assert.equal(new Set(layers.map((l: any) => l.ind)).size, layers.length);
      for (const layer of layers) {
        for (const property of Object.values<any>(layer.ks).filter((p) => p.a === 1)) {
          const times = property.k.map((k: any) => k.t);
          assert.deepEqual(times, [...new Set<number>(times)].sort((a, b) => a - b), visual);
        }
      }
    }
  }
});

test('a closing brand scene stays on screen', () => {
  const layers = build([textScene, { type: 'brand', title: 'App', description: 'Start', icon: 'a.png' }]).layers;
  assert.equal(layers[0].ks.o.k.length, 4); // the first scene fades out
  for (const layer of layers.slice(-4, -1)) {
    assert.equal(layer.ks.o.k.length, 2);
    assert.equal(layer.op, 166);
  }
});

test('invalid specs are rejected', () => {
  for (const spec of [
    { scenes: [] },
    { scenes: [textScene], width: 1081 },
    { scenes: [textScene], extra: 1 },
    { scenes: [{ ...textScene, description: '' }] },
    { scenes: [{ ...textScene, visual: 'spin' }] },
    { scenes: [{ ...textScene, durationSeconds: '3' }] },
    { scenes: [{ type: 'video' }] },
  ]) {
    assert.throws(() => parseSpec(spec), JSON.stringify(spec));
  }
  assert.throws(() => compile(parseSpec({ scenes: screens }), new Map(), square));
});

test('images outside the folder and unknown formats are rejected', () => {
  assert.throws(() => loadImage(import.meta.dirname, '../package.json'), /outside/);
  assert.throws(() => imageSize(Buffer.from('not an image')), /PNG and JPEG/);
});

test('the bundled font wraps text and rejects what it cannot draw', () => {
  const outline = createOutliner();
  assert.ok(outline('Track your progress on one screen', 80, 900, 3).length > 0);
  assert.throws(() => outline('漢字', 80, 900, 3), /missing from the font/);
  assert.throws(() => outline('word '.repeat(40), 80, 900, 3), /longer than 3 lines/);
});
