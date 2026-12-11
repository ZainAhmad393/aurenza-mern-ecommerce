import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  getStudioFallbackLandmarks,
  isBorderBackgroundPixel,
  smoothLandmarks,
  rgbToLab,
  labChromaWeightedDistSq,
} from './tryOnMath.js';

test('computeEarringPlacements positions earrings below cheek at earlobe level and mirrors right side', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-portrait');
  const res = computeEarringPlacements(landmarks, 1000, 1200);
  assert.ok(res);
  assert.equal(res.placements.length, 2);
  const [left, right] = res.placements;
  assert.equal(left.side, 'left');
  assert.equal(right.side, 'right');
  assert.equal(left.flipX, false);
  assert.equal(right.flipX, true);
  assert.ok(left.y > 516);
  assert.ok(right.y > 516);
  assert.ok(left.x < 340);
  assert.ok(right.x > 660);
});

test('computeEarringPlacements respects earSide toggle and side-profile yaw occlusion', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-portrait');
  const onlyLeft = computeEarringPlacements(landmarks, 1000, 1000, { earSide: 'left' });
  assert.equal(onlyLeft.placements.length, 1);
  assert.equal(onlyLeft.placements[0].side, 'left');

  const turned = landmarks.map((p) => ({ ...p }));
  turned[1] = { x: 0.65, y: 0.45 };
  const yawRes = computeEarringPlacements(turned, 1000, 1000);
  assert.equal(yawRes.placements.length, 1);
  assert.equal(yawRes.placements[0].side, 'left');
});

test('computeNecklacePlacement drops smoothly onto collarbone well below chin', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-portrait');
  const res = computeNecklacePlacement(landmarks, 1000, 1000);
  assert.ok(res);
  const chinY = landmarks[152].y * 1000;
  // Drop should sit meaningfully onto the collarbone (~0.50 * faceWidth below chin)
  assert.ok(res.y >= chinY + res.faceWidth * 0.49);
  assert.ok(res.width > res.faceWidth);
});

test('computeRingPlacement aligns perpendicular to vertical finger, honors measuredSpanPx/center shift, and matches studio hand order', () => {
  const verticalHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  verticalHand[5] = { x: 0.35, y: 0.7 };
  verticalHand[17] = { x: 0.65, y: 0.7 };
  verticalHand[13] = { x: 0.55, y: 0.7 };
  verticalHand[14] = { x: 0.55, y: 0.5 };

  const vRes = computeRingPlacement(verticalHand, 1000, 1000, 'ring');
  assert.ok(Math.abs(vRes.rotation) < 0.001);
  assert.ok(Math.abs(vRes.y - 604) < 5);
  assert.ok(vRes.fingerWidthPx > 0);
  assert.ok(vRes.width <= vRes.fingerWidthPx * 1.15);

  const measured = computeRingPlacement(verticalHand, 1000, 1000, 'ring', {
    measuredSpanPx: 96,
    measuredCenterOffsetPx: 6,
  });
  assert.ok(Math.abs(measured.fingerWidthPx - 96) < 0.01);
  assert.ok(Math.abs(measured.width - 96 * 1.10) < 0.1);
  assert.ok(Math.abs(measured.x - (vRes.x + 6)) < 0.5);

  const { landmarks } = getStudioFallbackLandmarks('studio-hand');
  assert.ok(landmarks[5].x > landmarks[9].x);
  assert.ok(landmarks[9].x > landmarks[13].x);
  assert.ok(landmarks[13].x > landmarks[17].x);
  const angledRes = computeRingPlacement(landmarks, 1000, 1000, 'ring');
  assert.ok(Math.abs(angledRes.rotation) > 0.35);
});

test('computeBraceletPlacement positions cuff cleanly on bare wrist forearm perpendicular to hand axis', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-hand');
  const bRes = computeBraceletPlacement(landmarks, 1000, 1000);
  assert.ok(bRes);
  assert.ok(bRes.wristWidthPx > 0);
  assert.ok(bRes.y < 330);
  assert.ok(bRes.x > 660);

  const bMeasured = computeBraceletPlacement(landmarks, 1000, 1000, {
    measuredSpanPx: 240,
    measuredCenterOffsetPx: -5,
  });
  assert.ok(Math.abs(bMeasured.wristWidthPx - 240) < 0.01);
  assert.ok(Math.abs(bMeasured.width - 240 * 0.98) < 0.1);
});

test('smoothLandmarks blends landmark coordinates smoothly toward target without NaN', () => {
  const a = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 0 }];
  const b = [{ x: 1, y: 0, z: 0.2 }, { x: 0, y: 1, z: 0.4 }];
  const smoothed = smoothLandmarks(a, b, 0.5);
  assert.equal(smoothed.length, 2);
  assert.ok(Math.abs(smoothed[0].x - 0.5) < 0.001);
  assert.ok(Math.abs(smoothed[1].x - 0.5) < 0.001);
  assert.ok(Math.abs(smoothed[0].z - 0.1) < 0.001);
});

test('isBorderBackgroundPixel matches cream/white backdrop pixels within tolerance and rejects deep emerald/gold', () => {
  assert.equal(isBorderBackgroundPixel(248, 242, 234, 250, 245, 238, 45), true);
  assert.equal(isBorderBackgroundPixel(15, 61, 51, 250, 245, 238, 45), false);
  assert.equal(isBorderBackgroundPixel(196, 152, 72, 250, 245, 238, 45), false);
});

test('rgbToLab and labChromaWeightedDistSq cluster shaded silk folds together while separating royal sapphire/gold', () => {
  const lightSilk = rgbToLab(222, 192, 154);
  const darkSilk = rgbToLab(176, 145, 108);
  const sapphire = rgbToLab(32, 76, 198);
  const silkFoldDist = Math.sqrt(
    labChromaWeightedDistSq(lightSilk[0], lightSilk[1], lightSilk[2], darkSilk[0], darkSilk[1], darkSilk[2], 0.44, 1.32)
  );
  const sapphireDist = Math.sqrt(
    labChromaWeightedDistSq(lightSilk[0], lightSilk[1], lightSilk[2], sapphire[0], sapphire[1], sapphire[2], 0.44, 1.32)
  );
  assert.ok(silkFoldDist < 12);
  assert.ok(sapphireDist > 60);
});
