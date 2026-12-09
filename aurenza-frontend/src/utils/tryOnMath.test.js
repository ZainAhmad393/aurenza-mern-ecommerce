import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  getStudioFallbackLandmarks,
  isBorderBackgroundPixel,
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
  // Earlobe y should sit below tragus y (0.43 * 1200 = 516)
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

  // Simulate face turned strongly right so nose is near right ear -> right ear hidden
  const turned = landmarks.map((p) => ({ ...p }));
  turned[1] = { x: 0.65, y: 0.45 }; // nose close to right cheek 0.67
  const yawRes = computeEarringPlacements(turned, 1000, 1000);
  assert.equal(yawRes.placements.length, 1);
  assert.equal(yawRes.placements[0].side, 'left');
});

test('computeNecklacePlacement positions choker/pendant along collarbone below chin', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-portrait');
  const res = computeNecklacePlacement(landmarks, 1000, 1000);
  assert.ok(res);
  assert.ok(res.y > landmarks[152].y * 1000);
  assert.ok(res.width > res.faceWidth);
});

test('computeRingPlacement aligns perpendicular to vertical finger and diagonal finger', () => {
  // Pure vertical finger pointing up: mcp (0.5, 0.7), pip (0.5, 0.5)
  const verticalHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  verticalHand[5] = { x: 0.35, y: 0.7 };
  verticalHand[17] = { x: 0.65, y: 0.7 };
  verticalHand[13] = { x: 0.55, y: 0.7 };
  verticalHand[14] = { x: 0.55, y: 0.5 };

  const vRes = computeRingPlacement(verticalHand, 1000, 1000, 'ring');
  assert.ok(Math.abs(vRes.rotation) < 0.001);
  assert.ok(Math.abs(vRes.y - 588) < 5);
  assert.ok(vRes.width < vRes.knuckleSpan * 0.35);

  // Studio angled hand should produce angled ring rotation (not horizontal 0)
  const { landmarks } = getStudioFallbackLandmarks('studio-hand');
  const angledRes = computeRingPlacement(landmarks, 1000, 1000, 'ring');
  assert.ok(Math.abs(angledRes.rotation) > 0.25);
});

test('computeBraceletPlacement positions cuff cleanly on wrist forearm perpendicular to hand axis', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-hand');
  const bRes = computeBraceletPlacement(landmarks, 1000, 1000);
  assert.ok(bRes);
  assert.ok(bRes.width >= bRes.knuckleSpan * 0.9 && bRes.width <= bRes.knuckleSpan * 1.05);
  // Forearm points from upper-right wrist (0.61, 0.37) toward lower-left palm (0.54, 0.53)
  assert.ok(bRes.y < 330);
  assert.ok(bRes.x > 640);
});

test('isBorderBackgroundPixel matches cream/white backdrop pixels within tolerance and rejects deep emerald/gold', () => {
  assert.equal(isBorderBackgroundPixel(248, 242, 234, 250, 245, 238, 45), true);
  assert.equal(isBorderBackgroundPixel(15, 61, 51, 250, 245, 238, 45), false); // emerald gem
  assert.equal(isBorderBackgroundPixel(196, 152, 72, 250, 245, 238, 45), false); // gold band
});
