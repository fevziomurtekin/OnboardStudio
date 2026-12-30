// Usage: node src/cli.ts <spec.json> <output.lottie.json>
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { compile, type ImageAsset } from './compiler.ts';
import { loadImage, roundedIcon } from './images.ts';
import { parseSpec } from './spec.ts';
import { createOutliner } from './text.ts';

const MAX_SPEC_BYTES = 1024 * 1024;

function main([input, output]: string[]) {
  if (!input || !output) throw new Error('Usage: node src/cli.ts <spec.json> <output.lottie.json>');
  const specFile = path.resolve(input);
  if (statSync(specFile).size > MAX_SPEC_BYTES) throw new Error('Spec file is larger than 1 MB');
  const spec = parseSpec(JSON.parse(readFileSync(specFile, 'utf8')));
  const baseDir = path.dirname(specFile);

  const screens = new Set(spec.scenes.flatMap((s) => (s.type === 'titleImage' ? [s.image] : [])));
  const icons = new Set(spec.scenes.flatMap((s) => (s.type === 'brand' && s.icon !== undefined ? [s.icon] : [])));
  if ([...screens].some((name) => icons.has(name))) throw new Error('A file cannot be both an icon and a screenshot');
  const images = new Map<string, ImageAsset>();
  for (const name of screens) images.set(name, loadImage(baseDir, name));
  for (const name of icons) images.set(name, roundedIcon(loadImage(baseDir, name)));

  const outline = createOutliner();
  const out = path.resolve(output);
  const folder = path.dirname(out);
  mkdirSync(folder, { recursive: true });
  writeFileSync(out, JSON.stringify(compile(spec, images, outline)));

  // One file per scene for Next/Back paging in an app; each holds its final frame.
  const name = path.basename(out).replace(/\.lottie\.json$/, '');
  for (const file of readdirSync(folder)) {
    if (file.startsWith(`${name}.scene`) && /^\d+\.lottie\.json$/.test(file.slice(name.length + 6))) {
      rmSync(path.join(folder, file));
    }
  }
  spec.scenes.forEach((scene, index) => {
    const single = compile({ ...spec, scenes: [scene] }, images, outline, true);
    writeFileSync(path.join(folder, `${name}.scene${index + 1}.lottie.json`), JSON.stringify(single));
  });
  console.log(`Wrote: ${out} and ${spec.scenes.length} scene files`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`Error: ${(error as Error).message}`);
  process.exit(1);
}
