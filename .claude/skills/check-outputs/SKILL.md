---
name: check-outputs
description: Use to verify generated Lottie, MP4 and GIF outputs.
---

1. Does the Lottie JSON parse, and do `w`, `h`, `fr`, `ip`, `op` match the spec?
2. Are there expressions (code in an `x` field) or unsupported effects?
3. Check size, fps, duration and codec of the MP4 and GIF with `ffprobe`.
4. Grab a frame from the middle of each scene with `ffmpeg -ss <t> -i <file> -frames:v 1 <png>` and look:
   overflowing text, missing images, wrong colors.
5. If Android and iOS players were not tried, say so in the report.
