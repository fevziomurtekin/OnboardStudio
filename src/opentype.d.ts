// opentype.js ships no types; these cover what text.ts uses.
declare module 'opentype.js' {
  interface Glyph {
    index: number;
    advanceWidth?: number;
    getPath(x: number, y: number, fontSize: number): { commands: any[] };
  }
  interface Font {
    unitsPerEm: number;
    charToGlyph(char: string): Glyph;
  }
  const opentype: { parse(buffer: ArrayBufferLike): Font };
  export default opentype;
}
