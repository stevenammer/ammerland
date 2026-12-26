// Turns pixels into a small, sturdy black-and-white outline. It has no canvas,
// file, or network work in it, so the same little rule can be checked on its own.
export const lines = (rgba, width, height) => {
  const out = new Uint8ClampedArray(rgba.length);
  const far = (a, b) => Math.abs(rgba[a] - rgba[b]) + Math.abs(rgba[a + 1] - rgba[b + 1]) + Math.abs(rgba[a + 2] - rgba[b + 2]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    // Looking both ways puts the line on the edge, rather than beside it.
    let edge = x > 0 && far(i, i - 4) > 105;
    edge ||= x + 1 < width && far(i, i + 4) > 105;
    edge ||= y > 0 && far(i, i - width * 4) > 105;
    edge ||= y + 1 < height && far(i, i + width * 4) > 105;
    out[i] = out[i + 1] = out[i + 2] = edge ? 0 : 255;
    out[i + 3] = 255;
  }
  return out;
};
