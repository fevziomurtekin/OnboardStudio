/** Spec -> Lottie JSON. Pure and deterministic. */
import { animated, fadeFrames, group, layer, shapeLayer, still, transform, type Json, type Range } from './lottie.ts';
import type { Scene, Spec } from './spec.ts';
import type { Contour, TextOutliner } from './text.ts';
import { visualLayers } from './visuals.ts';

/** Image embedded as a data URI. */
export interface ImageAsset {
  width: number;
  height: number;
  dataUri: string;
}

const imageName = (scene: Scene) =>
  scene.type === 'titleImage' ? scene.image : scene.type === 'brand' ? scene.icon : undefined;

/**
 * `holdLast`: the last scene does not fade out; its final frame stays on screen. Used for videos ending
 * with a brand scene and for single-scene files that an app plays page by page.
 */
export function compile(
  spec: Spec,
  images: Map<string, ImageAsset>,
  outline: TextOutliner,
  holdLast = spec.scenes.at(-1)?.type === 'brand',
): Json {
  let total = 0;
  const ranges = spec.scenes.map((scene) => {
    const start = total;
    total += Math.round(scene.durationSeconds * spec.fps);
    return { start, end: total };
  });

  const names = [...new Set(spec.scenes.map(imageName).filter((name) => name !== undefined))];
  const image = (name: string) => {
    const asset = images.get(name);
    if (!asset) throw new Error(`Image not found: ${name}`);
    return asset;
  };
  const assets = names.map((name, index) => {
    const { width, height, dataUri } = image(name);
    return { id: `img_${index}`, w: width, h: height, u: '', p: dataUri, e: 1 };
  });

  const x = spec.width / 2;
  const textLayer = (contours: Contour[], ks: Json, range: Range, id: number, opacity = 100) => {
    const paths = contours.map((c) => ({ ty: 'sh', ks: still({ c: true, v: c.v, i: c.i, o: c.o }) }));
    return shapeLayer([group(paths, '#FFFFFF', opacity)], ks, range, id);
  };
  const imageLayer = (name: string, ks: Json, range: Range, id: number) =>
    layer(2, id, range, ks, { refId: `img_${names.indexOf(name)}` });
  const headline = (value: string, size: number, y: number, range: Range, id: number) =>
    textLayer(outline(value, spec.width * size, spec.width * 0.84, 3), transform(spec, range, x, y), range, id);
  const description = (value: string, y: number, range: Range, id: number) =>
    textLayer(outline(value, spec.width * 0.043, spec.width * 0.78, 4), transform(spec, range, x, y), range, id, 80);

  function sceneLayers(scene: Scene, range: Range, id: number): Json[] {
    switch (scene.type) {
      case 'titleImage': {
        const asset = image(scene.image);
        const scale = 100 * Math.min((spec.width * 0.8) / asset.width, (spec.height * 0.55) / asset.height);
        const ks = transform(spec, range, x, spec.height * 0.6,
          { anchorX: asset.width / 2, anchorY: asset.height / 2, scale });
        return [headline(scene.title, 0.075, spec.height * 0.14, range, id), imageLayer(scene.image, ks, range, id + 1)];
      }
      case 'titleText':
        return [
          headline(scene.title, 0.075, spec.height * 0.56, range, id),
          description(scene.description, spec.height * 0.74, range, id + 1),
          ...visualLayers(spec, range, scene.accent, scene.visual, id + 2),
        ];
      case 'brand': {
        const titleY = spec.height * (scene.icon === undefined ? 0.42 : 0.54);
        const layers = [headline(scene.title, 0.09, titleY, range, id)];
        if (scene.description.trim() !== '') {
          layers.push(description(scene.description, titleY + spec.height * 0.13, range, id + layers.length));
        }
        if (scene.icon !== undefined) {
          // The icon pops in, with the name and line below it.
          const asset = image(scene.icon);
          const scale = (100 * spec.width * 0.36) / asset.width;
          const size = (factor: number) => [scale * factor, scale * factor, 100];
          const base = transform(spec, range, x, spec.height * 0.36,
            { anchorX: asset.width / 2, anchorY: asset.height / 2 });
          const pop = animated(
            [range.start, size(0.6)],
            [range.start + Math.round(spec.fps * 0.35), size(1.08)],
            [range.start + Math.round(spec.fps * 0.5), size(1)],
          );
          layers.push(imageLayer(scene.icon, { ...base, s: pop }, range, id + layers.length));
        }
        return layers;
      }
    }
  }

  /** Removes the fade-out; the layer lasts one extra frame so it is visible on the final one. */
  const held = (item: Json, range: Range) => ({
    ...item,
    op: range.end + 1,
    ks: { ...item.ks, o: animated([range.start, 0], [range.start + fadeFrames(spec.fps), 100]) },
  });

  // Lottie draws the first layer of the list on top, so the background goes last.
  const layers: Json[] = [];
  spec.scenes.forEach((scene, index) => {
    const range = ranges[index];
    const own = sceneLayers(scene, range, layers.length + 1);
    const hold = holdLast && index === spec.scenes.length - 1;
    layers.push(...(hold ? own.map((item) => held(item, range)) : own));
  });
  const fixed = { o: still(100), r: still(0), p: still([0, 0, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]) };
  layers.push(layer(1, layers.length + 1, { start: 0, end: holdLast ? total + 1 : total }, fixed,
    { sc: spec.background, sw: spec.width, sh: spec.height }));

  return { v: '5.7.0', w: spec.width, h: spec.height, fr: spec.fps, ip: 0, op: total, assets, layers };
}
