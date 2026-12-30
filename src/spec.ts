/** The scene description: types, defaults and strict validation. */

export type Visual = 'rings' | 'cards' | 'duel' | 'reward';

export type Scene =
  | { type: 'titleImage'; title: string; image: string; durationSeconds: number }
  /** Scene without an image: title, description and a vector animation. */
  | { type: 'titleText'; title: string; description: string; accent: string; visual: Visual; durationSeconds: number }
  /** Opening and closing: app icon, name and a short line. Stays on screen when it is last. */
  | { type: 'brand'; title: string; description: string; icon?: string; durationSeconds: number };

export interface Spec {
  width: number;
  height: number;
  fps: number;
  background: string;
  scenes: Scene[];
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const VISUALS: readonly string[] = ['rings', 'cards', 'duel', 'reward'];

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function object(value: unknown, what: string, keys: string[]): Record<string, unknown> {
  check(typeof value === 'object' && value !== null && !Array.isArray(value), `${what} must be an object`);
  for (const key of Object.keys(value)) check(keys.includes(key), `Unknown field in ${what}: ${key}`);
  return value as Record<string, unknown>;
}

function text(value: unknown, name: string, max: number): string {
  check(typeof value === 'string' && value.trim() !== '' && value.length <= max,
    `${name} must not be blank and at most ${max} characters`);
  return value;
}

function color(value: unknown, name: string): string {
  check(typeof value === 'string' && HEX_COLOR.test(value), `${name} must be #RRGGBB`);
  return value;
}

function integer(value: unknown, name: string, min: number, max: number): number {
  check(Number.isInteger(value) && (value as number) >= min && (value as number) <= max,
    `${name} must be an integer in ${min}..${max}`);
  return value as number;
}

function duration(value: unknown): number {
  check(typeof value === 'number' && value >= 1 && value <= 15, 'Scene duration must be 1..15 seconds');
  return value;
}

function scene(value: unknown): Scene {
  const type = (value as { type?: unknown } | null)?.type;
  if (type === 'titleImage') {
    const s = object(value, type, ['type', 'title', 'image', 'durationSeconds']);
    return {
      type,
      title: text(s.title, 'title', 80),
      image: text(s.image, 'image', 255),
      durationSeconds: duration(s.durationSeconds ?? 3),
    };
  }
  if (type === 'titleText') {
    const s = object(value, type, ['type', 'title', 'description', 'accent', 'visual', 'durationSeconds']);
    const visual = s.visual ?? 'rings';
    check(typeof visual === 'string' && VISUALS.includes(visual), `visual must be one of ${VISUALS.join(', ')}`);
    return {
      type,
      title: text(s.title, 'title', 80),
      description: text(s.description, 'description', 160),
      accent: color(s.accent ?? '#00B4D8', 'accent'),
      visual: visual as Visual,
      durationSeconds: duration(s.durationSeconds ?? 3),
    };
  }
  if (type === 'brand') {
    const s = object(value, type, ['type', 'title', 'description', 'icon', 'durationSeconds']);
    const description = s.description ?? '';
    check(typeof description === 'string' && description.length <= 160, 'description must be at most 160 characters');
    return {
      type,
      title: text(s.title, 'title', 80),
      description,
      icon: s.icon === undefined || s.icon === null ? undefined : text(s.icon, 'icon', 255),
      durationSeconds: duration(s.durationSeconds ?? 2.5),
    };
  }
  throw new Error(`Unknown scene type: ${String(type)}`);
}

export function parseSpec(value: unknown): Spec {
  const s = object(value, 'spec', ['width', 'height', 'fps', 'background', 'scenes']);
  const width = integer(s.width ?? 1080, 'width', 16, 2160);
  const height = integer(s.height ?? 1920, 'height', 16, 3840);
  check(width % 2 === 0 && height % 2 === 0, 'Width and height must be even for MP4 (yuv420p)');
  check(Array.isArray(s.scenes) && s.scenes.length >= 1 && s.scenes.length <= 20, 'There must be 1..20 scenes');
  return {
    width,
    height,
    fps: integer(s.fps ?? 30, 'fps', 1, 60),
    background: color(s.background ?? '#101828', 'background'),
    scenes: s.scenes.map(scene),
  };
}
