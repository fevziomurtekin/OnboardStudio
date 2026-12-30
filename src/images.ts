/** Loads screenshots and icons. Files are only read from inside the spec's folder. */
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import type { ImageAsset } from './compiler.ts';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 8192;
const ICON_SIDE = 512;
const ICON_RADIUS = 112;

/** Reads the size from the header: a tiny file can declare a huge image and exhaust a decoder's memory. */
export function imageSize(data: Buffer): { mime: 'image/png' | 'image/jpeg'; width: number; height: number } {
  if (data.length >= 24 && data.readUInt32BE(0) === 0x89504e47 && data.toString('ascii', 12, 16) === 'IHDR') {
    return { mime: 'image/png', width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  }
  if (data[0] === 0xff && data[1] === 0xd8) {
    for (let at = 2; at + 9 < data.length && data[at] === 0xff; ) {
      const marker = data[at + 1];
      if (marker === 0xff) {
        at += 1;
        continue;
      }
      // Start-of-frame markers carry the size; 0xC4, 0xC8 and 0xCC are other segments.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { mime: 'image/jpeg', width: data.readUInt16BE(at + 7), height: data.readUInt16BE(at + 5) };
      }
      at += 2 + data.readUInt16BE(at + 2);
    }
  }
  throw new Error('Only PNG and JPEG are supported');
}

export function loadImage(baseDir: string, name: string): ImageAsset {
  const base = realpathSync(baseDir);
  let file: string;
  try {
    file = realpathSync(path.resolve(base, name));
  } catch {
    throw new Error(`Image is missing: ${name}`);
  }
  const relative = path.relative(base, file);
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error(`Image is outside the spec folder: ${name}`);
  const info = statSync(file);
  if (!info.isFile() || info.size > MAX_BYTES) throw new Error(`Image is missing or larger than 5 MB: ${name}`);

  const data = readFileSync(file);
  const { mime, width, height } = imageSize(data);
  if (!(width >= 1 && width <= MAX_SIDE && height >= 1 && height <= MAX_SIDE)) {
    throw new Error(`Image is larger than ${MAX_SIDE} pixels on a side: ${name}`);
  }
  return { width, height, dataUri: `data:${mime};base64,${data.toString('base64')}` };
}

/** Scales the icon to 512 pixels and rounds its corners, so players need no mask. */
export function roundedIcon(source: ImageAsset): ImageAsset {
  const [header, encoded] = source.dataUri.split(',');
  const inside = (axis: string) =>
    `max(max(${ICON_RADIUS}-${axis}-0.5,${axis}+0.5-${ICON_SIDE - ICON_RADIUS}),0)`;
  const alpha = `alpha(X,Y)*clip(${ICON_RADIUS}+0.5-hypot(${inside('X')},${inside('Y')}),0,1)`;
  // The bytes go through stdin, so the file name is never interpreted by ffmpeg.
  const result = spawnSync('ffmpeg', [
    '-loglevel', 'error', '-f', header.includes('png') ? 'png_pipe' : 'jpeg_pipe', '-i', 'pipe:0',
    '-vf', `scale=${ICON_SIDE}:${ICON_SIDE}:flags=bicubic,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='${alpha}'`,
    '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', 'pipe:1',
  ], { input: Buffer.from(encoded, 'base64'), maxBuffer: 16 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`Could not process the icon: ${result.stderr ?? result.error}`);
  return { width: ICON_SIDE, height: ICON_SIDE, dataUri: `data:image/png;base64,${result.stdout.toString('base64')}` };
}
