/**
 * Wraps text into lines and turns it into contours. x = 0 is the line centre, y = 0 the top of the text box.
 * Shapes are used instead of text layers: lottie-android draws nothing when it cannot find the font.
 */
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';

/** A closed Bezier contour; tangents are relative to their vertex, as in Lottie. */
export interface Contour {
  v: number[][];
  i: number[][];
  o: number[][];
}

export type TextOutliner = (text: string, fontSize: number, maxWidth: number, maxLines: number) => Contour[];

const round = (value: number) => Math.round(value * 100) / 100;

/** Turns glyph path commands into Lottie contours. Quadratic curves become cubic ones. */
export function contours(commands: any[]): Contour[] {
  const result: Contour[] = [];
  let v: number[][] = [];
  let i: number[][] = [];
  let o: number[][] = [];
  const point = (x: number, y: number) => [round(x), round(y)];
  const relative = (x: number, y: number, to: number[]) => point(x - to[0], y - to[1]);
  const add = (p: number[], inTangent: number[]) => {
    v.push(p);
    i.push(inTangent);
    o.push([0, 0]);
  };
  const close = () => {
    if (v.length > 1 && v[0][0] === v.at(-1)![0] && v[0][1] === v.at(-1)![1]) {
      i[0] = i.at(-1)!;
      v.pop();
      i.pop();
      o.pop();
    }
    if (v.length > 1) result.push({ v, i, o });
    v = [];
    i = [];
    o = [];
  };

  for (const c of commands) {
    if (c.type === 'M') {
      close();
      add(point(c.x, c.y), [0, 0]);
    } else if (c.type === 'L') {
      // Zero-length segments would only add duplicate vertices.
      const end = point(c.x, c.y);
      const last = v.at(-1)!;
      if (end[0] !== last[0] || end[1] !== last[1]) add(end, [0, 0]);
    } else if (c.type === 'Q') {
      const from = v.at(-1)!;
      const end = point(c.x, c.y);
      o[o.length - 1] = relative(from[0] + (2 / 3) * (c.x1 - from[0]), from[1] + (2 / 3) * (c.y1 - from[1]), from);
      add(end, relative(end[0] + (2 / 3) * (c.x1 - end[0]), end[1] + (2 / 3) * (c.y1 - end[1]), end));
    } else if (c.type === 'C') {
      const end = point(c.x, c.y);
      o[o.length - 1] = relative(c.x1, c.y1, v.at(-1)!);
      add(end, relative(c.x2, c.y2, end));
    } else if (c.type === 'Z') {
      close();
    }
  }
  close();
  return result;
}

/** Uses the bundled Noto Sans Bold, so output does not depend on the fonts of the machine. */
export function createOutliner(): TextOutliner {
  const file = readFileSync(new URL('../fonts/NotoSans-Bold.ttf', import.meta.url));
  const font = opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));

  return (text, fontSize, maxWidth, maxLines) => {
    const scale = fontSize / font.unitsPerEm;
    // Glyph by glyph: no kerning or ligatures, so widths and outlines always agree.
    const glyphs = (line: string) => [...line].map((char) => {
      const glyph = font.charToGlyph(char);
      if (glyph.index === 0) throw new Error(`Text has characters missing from the font: ${text}`);
      return glyph;
    });
    const width = (line: string) => glyphs(line).reduce((sum, g) => sum + g.advanceWidth! * scale, 0);

    const words = text.normalize('NFC').trim().split(/\s+/);
    for (const word of words) {
      if (width(word) > maxWidth) throw new Error(`Word does not fit on a line: ${word}`);
    }

    const wrap = (limit: number) => {
      const lines: string[] = [];
      for (const word of words) {
        const joined = lines.length ? `${lines.at(-1)} ${word}` : undefined;
        if (joined !== undefined && width(joined) <= limit) lines[lines.length - 1] = joined;
        else lines.push(word);
      }
      return lines;
    };

    // Balance lines: the narrowest width giving the same line count (avoids a lone last word).
    const count = wrap(maxWidth).length;
    let low = Math.max(...words.map(width));
    let high = maxWidth;
    for (let step = 0; step < 20; step++) {
      const middle = (low + high) / 2;
      if (wrap(middle).length > count) low = middle;
      else high = middle;
    }
    const lines = wrap(high);
    if (lines.length > maxLines) throw new Error(`Text is longer than ${maxLines} lines: ${text}`);

    return lines.flatMap((line, index) => {
      const baseline = fontSize * 0.75 + index * fontSize * 1.2;
      let x = -width(line) / 2;
      return glyphs(line).flatMap((glyph) => {
        const shape = contours(glyph.getPath(x, baseline, fontSize).commands);
        x += glyph.advanceWidth! * scale;
        return shape;
      });
    });
  };
}
