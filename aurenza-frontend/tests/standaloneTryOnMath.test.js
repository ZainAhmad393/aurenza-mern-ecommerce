import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.resolve(__dirname, '../public/virtual-tryon/index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

function extractFn(name) {
  const start = html.indexOf(`function ${name}(`);
  assert.ok(start !== -1, `Expected function ${name} in index.html`);
  let depth = 0;
  let inBody = false;
  for (let i = start; i < html.length; i++) {
    if (html[i] === '{') {
      depth++;
      inBody = true;
    } else if (html[i] === '}') {
      depth--;
      if (inBody && depth === 0) {
        return html.slice(start, i + 1);
      }
    }
  }
  throw new Error(`Unclosed function ${name}`);
}

const EMA_FACTOR = 0.3;
const helpers = new Function(`
  const EMA_FACTOR = ${EMA_FACTOR};
  function lerp(current, target, factor) { return current + (target - current) * factor; }
  function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }
  ${extractFn('smoothPoint')}
  ${extractFn('computeVideoCoverRect')}
  ${extractFn('toMirroredCanvasPoint')}
  ${extractFn('computeRingTransform')}
  ${extractFn('computeNecklaceTransform')}
  return { smoothPoint, computeVideoCoverRect, toMirroredCanvasPoint, computeRingTransform, computeNecklaceTransform };
`)();

test('smoothPoint applies EMA factor 0.3 across x, y, z without NaN', () => {
  const first = helpers.smoothPoint(null, { x: 100, y: 200, z: -0.04 });
  assert.deepEqual(first, { x: 100, y: 200, z: -0.04 });

  const next = helpers.smoothPoint(first, { x: 200, y: 300, z: -0.14 }, 0.3);
  assert.ok(Math.abs(next.x - 130) < 0.001);
  assert.ok(Math.abs(next.y - 230) < 0.001);
  assert.ok(Math.abs(next.z - -0.07) < 0.001);
});

test('computeRingTransform places ring at 42.5% between landmarks 13 & 14, scales by distance*1.1 + z depth, and aligns upright', () => {
  const mockImg = { naturalWidth: 400, naturalHeight: 200 };
  const p13 = { x: 500, y: 400, z: 0 };
  const p14 = { x: 500, y: 300, z: 0 }; // straight up 100px
  const tf = helpers.computeRingTransform(p13, p14, mockImg, { scale: 1.0, offsetX: 5, offsetY: -4 });

  assert.ok(tf);
  assert.ok(Math.abs(tf.x - 505) < 0.01);
  assert.ok(Math.abs(tf.y - (357.5 - 4)) < 0.01);
  assert.ok(Math.abs(tf.angle) < 0.001); // 0 rad when finger points vertically upward
  assert.ok(Math.abs(tf.width - 110) < 0.01); // distance 100 * 1.1
  assert.ok(Math.abs(tf.height - 55) < 0.01); // preserves 2:1 PNG aspect ratio

  // Hand closer to camera (negative z) enlarges width smoothly
  const closer = helpers.computeRingTransform(
    { x: 500, y: 400, z: -0.1 },
    { x: 500, y: 300, z: -0.1 },
    mockImg,
    { scale: 1.0, offsetX: 0, offsetY: 0 }
  );
  assert.ok(closer.width > tf.width);
});

test('computeNecklaceTransform sits at collarbone (45% chin->midShoulder), width = 0.75 * shoulderDist, rotated by shoulder tilt', () => {
  const mockImg = { naturalWidth: 500, naturalHeight: 400 };
  const chin = { x: 400, y: 200 };
  const leftShoulder = { x: 200, y: 400 };
  const rightShoulder = { x: 600, y: 400 };

  const tf = helpers.computeNecklaceTransform(chin, leftShoulder, rightShoulder, mockImg, {
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
  });

  assert.ok(tf);
  assert.ok(Math.abs(tf.x - 400) < 0.01);
  assert.ok(Math.abs(tf.y - 290) < 0.01); // 200 + (400 - 200) * 0.45
  assert.ok(Math.abs(tf.width - 300) < 0.01); // 400 * 0.75
  assert.ok(Math.abs(tf.height - 240) < 0.01); // preserves 5:4 aspect ratio
  assert.ok(Math.abs(tf.angle) < 0.001);

  // Even if landmark order is passed right-then-left, angle stays tilt-only (not flipped 180deg)
  const tilted = helpers.computeNecklaceTransform(
    chin,
    { x: 600, y: 440 },
    { x: 200, y: 400 },
    mockImg,
    { scale: 1.0, offsetX: 0, offsetY: 0 }
  );
  assert.ok(tilted.angle > 0 && tilted.angle < 0.2);
});
