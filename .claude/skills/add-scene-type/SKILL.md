---
name: add-scene-type
description: Use when adding a new scene type to the spec (e.g. title, screenshot, feature list).
---

1. Add the type and its validation (required fields, text length, duration) to `src/spec.ts`; give new fields
   defaults so old specs keep working.
2. Write the conversion in `src/compiler.ts`.
3. Add a `samples/<type>.json` example.
4. Add a test to `test/compiler.test.ts`.
5. Verify the example with the `check-outputs` skill.
