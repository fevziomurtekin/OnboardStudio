// Usage: node src/render.ts <input.lottie.json> <output.mp4> [output.gif]
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import type { Writable } from 'node:stream';

// Globals that only exist inside the rendering page.
declare const lottie: any;
declare const window: any;
declare const document: any;
declare const Image: any;

const MAX_FRAMES = 60 * 60;
const MAX_WIDTH = 2160;
const MAX_HEIGHT = 3840;
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const [input, mp4, gif] = process.argv.slice(2);
if (!input || !mp4) {
  console.error('Usage: node src/render.ts <input.lottie.json> <output.mp4> [output.gif]');
  process.exit(1);
}

const animation = JSON.parse(await readFile(input, 'utf8'));
const frames = Math.round(animation.op - animation.ip);
if (!(frames > 0 && frames <= MAX_FRAMES)) throw new Error(`Frame count out of range: ${frames}`);
const size = (value: number, max: number) => Number.isInteger(value) && value > 0 && value <= max;
if (!size(animation.w, MAX_WIDTH) || !size(animation.h, MAX_HEIGHT)) {
  throw new Error(`Size out of range: ${animation.w}x${animation.h}`);
}

async function ffmpeg(args: string[], feed?: (stdin: Writable) => Promise<void>) {
  const child = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = once(child, 'close');
  if (feed) await feed(child.stdin!);
  child.stdin!.end();
  const [code] = await closed;
  if (code !== 0) throw new Error(`ffmpeg exited with code ${code}`);
}

const lottiePath = createRequire(import.meta.url).resolve('lottie-web/build/player/lottie_light.min.js');
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
try {
  const page = await browser.newPage();
  // The animation must not load anything from outside. The light player above also
  // has no expression support, so a Lottie file cannot run code in the page.
  await page.setRequestInterception(true);
  page.on('request', (r) => (/^(data|about):/.test(r.url()) ? r.continue() : r.abort()));
  await page.setViewport({ width: animation.w, height: animation.h });
  await page.setContent(
    `<body style="margin:0"><div id="stage" style="width:${Number(animation.w)}px;height:${Number(animation.h)}px"></div></body>`,
  );
  await page.addScriptTag({ path: lottiePath });
  await page.evaluate(async (data: unknown) => {
    window.anim = lottie.loadAnimation({
      container: document.getElementById('stage'),
      renderer: 'svg',
      autoplay: false,
      animationData: data,
    });
    if (!window.anim.isLoaded) await new Promise((done: any) => window.anim.addEventListener('DOMLoaded', done));
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll('image')].map((node: any) => {
      const img = new Image();
      img.src = node.getAttribute('href') ?? node.getAttribute('xlink:href');
      return img.decode();
    }));
  }, animation);

  await ffmpeg(
    ['-f', 'image2pipe', '-framerate', String(animation.fr), '-i', '-',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.resolve(mp4)],
    async (stdin) => {
      for (let frame = 0; frame < frames; frame++) {
        await page.evaluate((f: number) => window.anim.goToAndStop(f, true), frame);
        const png = await page.screenshot({ type: 'png' });
        if (!stdin.write(png)) await once(stdin, 'drain');
      }
    },
  );
} finally {
  await browser.close();
}

if (gif) {
  await ffmpeg(['-i', path.resolve(mp4), '-vf',
    'fps=12,scale=360:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse', path.resolve(gif)]);
}
console.log(`Wrote: ${mp4}${gif ? `, ${gif}` : ''} (${frames} frames)`);
