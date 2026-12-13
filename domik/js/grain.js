// Grayscale, seeded grain multiplies the player's paint rather than replacing it.
import * as T from "../vendor/three/three.module.min.js?v=855b832a";

export function grainTexture(bark = false) {
  const size = 256, canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const data = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2,
        bend = .24 * Math.sin(v) + .1 * Math.sin(v * 3 + u * 2),
        rings = Math.sin(17 * u + 2.4 * Math.sin(4 * u + bend) + bend * (bark ? 11 : 4)),
        fibers = Math.sin(73 * u + 1.7 * Math.sin(19 * u + bend * 4)),
        fleck = ((Math.imul(x + 1, 0x45d9f3b) ^ Math.imul(y + 1, 0x119de1f3)) >>> 5) & 7,
        tone = bark ? 210 + rings * 14 + fibers * 8 - Math.pow(Math.max(0, rings), 8) * 40 + fleck :
          235 + rings * 5 + fibers * 5 - Math.pow(Math.max(0, rings), 11) * 11 + fleck;
      const i = (y * size + x) * 4;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = tone;
      data.data[i + 3] = 255;
    }
  }
  g.putImageData(data, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
