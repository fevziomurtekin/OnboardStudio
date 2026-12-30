/**
 * Vector animations of titleText scenes. Only rectangles, ellipses, stars and fills are used.
 * The first layer of the returned list is on top. Sizes are relative to a width of 1080 pixels.
 */
import { animated, group, shapeLayer, still, transform, type Json, type Range } from './lottie.ts';
import type { Spec, Visual } from './spec.ts';

const GOLD = '#FFD54A';

export function visualLayers(spec: Spec, range: Range, accent: string, visual: Visual, firstId: number): Json[] {
  const unit = spec.width / 1080;
  const cx = spec.width / 2;
  const cy = spec.height * 0.3;

  /** The frame `seconds` after the start of the scene. */
  const at = (seconds: number) => range.start + Math.round(spec.fps * seconds);
  const point = (x: number, y: number) => still([x * unit, y * unit]);
  const ellipse = (diameter: number, x = 0, y = 0) => ({ ty: 'el', p: point(x, y), s: point(diameter, diameter) });
  const rect = (width: number, height: number, x: number, y: number, radius: number) =>
    ({ ty: 'rc', p: point(x, y), s: point(width, height), r: still(radius * unit) });
  const star = (points: number, outer: number, inner: number) => ({
    ty: 'sr', sy: 1, pt: still(points), p: point(0, 0), r: still(0),
    or: still(outer * unit), ir: still(inner * unit), os: still(0), is: still(0),
  });

  /** Offsets from the centre; a single key stays static. */
  const move = (...keys: [number, number, number][]): Json => {
    const points = keys.map(([seconds, x, y]): [number, number[]] => [at(seconds), [cx + x * unit, cy + y * unit, 0]]);
    return points.length === 1 ? still(points[0][1]) : animated(...points);
  };
  const scaleKey = (seconds: number, value: number): [number, number[]] => [at(seconds), [value, value, 100]];
  const grow = (start: number, end: number, from: number) => animated(scaleKey(start, from), scaleKey(end, 100));
  const pop = (start: number) =>
    animated(scaleKey(start, 0), scaleKey(start + 0.3, 115), scaleKey(start + 0.45, 100));

  type Item = { groups: Json[]; position?: Json; rotation?: Json; scale?: Json };

  const card = (color: string, opacity: number) => [
    group([ellipse(96, 0, -70)], '#FFFFFF', 90),
    group([rect(160, 22, 0, 50, 11), rect(110, 22, 0, 96, 11)], '#FFFFFF', 70),
    group([rect(260, 370, 0, 0, 30)], color, opacity),
  ];

  const builders: Record<Visual, () => Item[]> = {
    rings: () => [100, 35, 15].map((opacity, ring) => ({
      groups: [group([ellipse(216 + 184 * ring)], accent, opacity)],
      scale: grow(0.12 * ring, 0.5 + 0.12 * ring, 40),
    })),
    // Three stacked cards fan out.
    cards: () => [0, -1, 1].map((side) => ({
      groups: card(side === 0 ? accent : '#FFFFFF', side === 0 ? 100 : 25),
      position: move([0.15, 0, 0], [0.75, side * 210, side === 0 ? -20 : 30]),
      rotation: animated([at(0.15), 0], [at(0.75), side * 14]),
      scale: grow(0, 0.35, 70),
    })),
    // Two cards slide towards each other and a spark pops between them.
    duel: () => [
      {
        groups: [group([star(4, 60, 20)], '#FFFFFF', 100), group([ellipse(170)], accent, 100)],
        scale: pop(0.6),
      },
      ...[-1, 1].map((side) => ({
        groups: card(accent, side < 0 ? 100 : 55),
        position: move([0.1, side * 760, 0], [0.6, side * 210, 0]),
        rotation: still(side * 6),
      })),
    ],
    // A pack pops in and stars burst out of it.
    reward: () => [
      {
        groups: [
          group([star(5, 70, 30)], '#FFFFFF', 100),
          group([rect(300, 46, 0, -130, 10)], '#FFFFFF', 45),
          group([rect(300, 400, 0, 0, 32)], accent, 100),
        ],
        scale: pop(0.1),
      },
      ...[0, 1, 2, 3, 4, 5].map((index) => {
        const angle = (Math.PI * (index * 60 - 90)) / 180;
        return {
          groups: [group([star(5, 44, 20)], GOLD, 100)],
          position: move([0.45, 0, 0], [1, 330 * Math.cos(angle), 290 * Math.sin(angle)]),
          scale: grow(0.45, 0.8, 0),
        };
      }),
    ],
  };

  return builders[visual]().map((item, index) => {
    const ks = {
      ...transform(spec, range, cx, cy),
      p: item.position ?? move([0, 0, 0]),
      r: item.rotation ?? still(0),
      s: item.scale ?? still([100, 100, 100]),
    };
    return shapeLayer(item.groups, ks, range, firstId + index);
  });
}
