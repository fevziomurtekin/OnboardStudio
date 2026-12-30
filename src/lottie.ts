/** Small builders for the parts of the Lottie format that all three players support. */

export type Json = Record<string, any>;

/** Frames of one scene: [start, end]. */
export interface Range {
  start: number;
  end: number;
}

export const still = (k: unknown): Json => ({ a: 0, k });

export function animated(...keys: [number, number | number[]][]): Json {
  return {
    a: 1,
    k: keys.map(([t, value], index) => ({
      t,
      s: Array.isArray(value) ? value : [value],
      ...(index < keys.length - 1 && { o: { x: [0.4], y: [0] }, i: { x: [0.2], y: [1] } }),
    })),
  };
}

/** Length of the fade at both ends of a scene, in frames. */
export const fadeFrames = (fps: number) => Math.max(1, Math.round(fps * 0.4));

/** Rises and fades in at the start of the scene, fades out at the end. */
export function transform(
  spec: { fps: number; height: number },
  range: Range,
  x: number,
  y: number,
  { anchorX = 0, anchorY = 0, scale = 100 } = {},
): Json {
  const inEnd = range.start + fadeFrames(spec.fps);
  const outStart = range.end - fadeFrames(spec.fps);
  return {
    o: animated([range.start, 0], [inEnd, 100], [outStart, 100], [range.end, 0]),
    r: still(0),
    p: animated([range.start, [x, y + spec.height * 0.03, 0]], [inEnd, [x, y, 0]]),
    a: still([anchorX, anchorY, 0]),
    s: still([scale, scale, 100]),
  };
}

export function group(geometry: Json[], color: string, opacity: number): Json {
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  return {
    ty: 'gr',
    it: [
      ...geometry,
      // r: 1 is the nonzero rule, so the holes inside letters stay open.
      { ty: 'fl', c: still([...rgb, 1]), o: still(opacity), r: 1 },
      { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) },
    ],
  };
}

export function layer(ty: number, id: number, range: Range, ks: Json, extra: Json): Json {
  return { ty, ind: id, ip: range.start, op: range.end, st: 0, sr: 1, ao: 0, ks, ...extra };
}

/** The first group of the list is drawn on top. */
export const shapeLayer = (groups: Json[], ks: Json, range: Range, id: number) =>
  layer(4, id, range, ks, { shapes: groups });
