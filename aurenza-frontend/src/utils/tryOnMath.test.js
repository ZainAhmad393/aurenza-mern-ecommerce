import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  estimateHandOrientation,
  getStudioFallbackLandmarks,
  isBorderBackgroundPixel,
  smoothLandmarks,
  smoothLandmarksAdaptive,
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
  assert.ok(left.width < 48 && right.width < 48);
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
  // Fallback drop sits below chin (~0.50 * faceWidth)
  assert.ok(res.y >= chinY + res.faceWidth * 0.49);
  assert.ok(res.width > res.faceWidth);
  assert.equal(res.usesPose, false);

  const offsetFallback = computeNecklacePlacement(landmarks, 1000, 1000, {
    offsetX: 0.1,
    offsetY: -0.05,
    config: { anchorY: 0.35, widthMul: 1.2 },
  });
  assert.ok(Math.abs(offsetFallback.x - (res.x + res.faceWidth * 0.1)) < 1e-4);
  assert.ok(Math.abs(offsetFallback.y - (res.y - res.faceWidth * 0.05)) < 1e-4);
  assert.equal(offsetFallback.anchorYRatio, 0.35);
  assert.ok(Math.abs(offsetFallback.width - res.width * 1.2) < 1e-4);
});

test('computeRingPlacement uses knuckleSpan * 0.30 base width with segmentLength * 0.45 unreliable fallback and honors config', () => {
  const verticalHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  verticalHand[5] = { x: 0.35, y: 0.7 };
  verticalHand[17] = { x: 0.65, y: 0.7 }; // knuckleSpan = 300 -> base = 90
  verticalHand[13] = { x: 0.55, y: 0.7 };
  verticalHand[14] = { x: 0.55, y: 0.5 }; // segmentLength = 200

  const vRes = computeRingPlacement(verticalHand, 1000, 1000, 'ring');
  assert.ok(Math.abs(vRes.rotation) < 0.001);
  assert.ok(Math.abs(vRes.y - 615) < 0.5);
  assert.ok(Math.abs(vRes.fingerWidthPx - 90) < 0.01);
  assert.ok(Math.abs(vRes.width - 90) < 0.01);
  assert.equal(vRes.anchorYRatio, 0.5);
  assert.ok(vRes.debug.p13 && vRes.debug.p14 && vRes.debug.seat && vRes.debug.anchor);

  // Foreshortened finger tilted toward camera keeps base = knuckleSpan * 0.30 = 90 without shrinking
  const tiltedHand = verticalHand.map((p) => ({ ...p }));
  tiltedHand[14] = { x: 0.55, y: 0.65 }; // segmentLength = 50
  const tiltedRes = computeRingPlacement(tiltedHand, 1000, 1000, 'ring');
  assert.ok(Math.abs(tiltedRes.width - 90) < 0.01);

  // Unreliable knuckleSpan falls back to segmentLength * 0.45
  const unreliableKnuckle = verticalHand.map((p) => ({ ...p }));
  unreliableKnuckle[5] = { x: 0.50, y: 0.7 };
  unreliableKnuckle[17] = { x: 0.505, y: 0.7 }; // knuckleSpan = 5 -> unreliable
  const fallbackRes = computeRingPlacement(unreliableKnuckle, 1000, 1000, 'ring');
  assert.ok(Math.abs(fallbackRes.width - 200 * 0.45) < 0.01);

  const configured = computeRingPlacement(verticalHand, 1000, 1000, 'ring', {
    measuredCenterOffsetPx: 6,
    config: { seatT: 0.5, anchorY: 0.66, widthMul: 1.25, rotationOffsetDeg: 10 },
  });
  assert.ok(Math.abs(configured.fingerWidthPx - 90 * 1.25) < 0.01);
  assert.ok(Math.abs(configured.width - 90 * 1.25) < 0.01);
  assert.ok(Math.abs(configured.x - (vRes.x + 6)) < 0.5);
  assert.ok(Math.abs(configured.y - 600) < 0.5);
  assert.equal(configured.anchorYRatio, 0.66);
  assert.ok(Math.abs(configured.rotation - (10 * Math.PI) / 180) < 1e-4);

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

test('computeRingPlacement supports thumb landmarks and blends measuredSpanPx within anatomical bounds', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-hand');
  const thumbRes = computeRingPlacement(landmarks, 1000, 1000, 'thumb');
  assert.ok(thumbRes);
  assert.equal(thumbRes.mcpIndex, 2);
  assert.equal(thumbRes.pipIndex, 3);
  assert.equal(thumbRes.mcpLabel, '2 MCP');
  assert.equal(thumbRes.pipLabel, '3 IP');

  const ringBase = computeRingPlacement(landmarks, 1000, 1000, 'ring');
  const ringMeasured = computeRingPlacement(landmarks, 1000, 1000, 'ring', { measuredSpanPx: ringBase.width * 1.3 });
  assert.ok(ringMeasured.width > ringBase.width * 1.15);
  assert.ok(ringMeasured.measuredSpanUsed > 0);

  // Wild skin detection outlier is clamped to avoid giant rings
  const ringOutlier = computeRingPlacement(landmarks, 1000, 1000, 'ring', { measuredSpanPx: 900 });
  assert.ok(ringOutlier.width < ringBase.width * 1.45);

  // Shading-triggered narrow span must never shrink ring below anatomical finger width
  const ringShaded = computeRingPlacement(landmarks, 1000, 1000, 'ring', { measuredSpanPx: ringBase.width * 0.55 });
  assert.ok(Math.abs(ringShaded.width - ringBase.width) < 0.01);
});

test('estimateHandOrientation classifies hand facing and confidence cleanly', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-hand');
  const orient = estimateHandOrientation(landmarks);
  assert.ok(['palm', 'back', 'side'].includes(orient.facing));
  assert.ok(orient.confidence >= 0.2 && orient.confidence <= 1);
  assert.ok(orient.foreshorten >= 0.75 && orient.foreshorten <= 1);
  assert.equal(estimateHandOrientation([]).facing, 'unknown');
});

test('smoothLandmarks blends landmark coordinates smoothly toward target without NaN', () => {
  const a = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 0 }];
  const b = [{ x: 1, y: 0, z: 0.2 }, { x: 0, y: 1, z: 0.4 }];
  const smoothed = smoothLandmarks(a, b, 0.5);
  assert.equal(smoothed.length, 2);
  assert.ok(Math.abs(smoothed[0].x - 0.5) < 0.001);
  assert.ok(Math.abs(smoothed[1].x - 0.5) < 0.001);
  assert.ok(Math.abs(smoothed[0].z - 0.1) < 0.001);

  const tinyMove = [{ x: 0.002, y: 0, z: 0 }, { x: 1.002, y: 1, z: 0 }];
  const fastMove = [{ x: 0.25, y: 0, z: 0 }, { x: 0.75, y: 1, z: 0 }];
  const slowSmoothed = smoothLandmarksAdaptive(a, tinyMove, 0.18, 0.65, 18);
  const fastSmoothed = smoothLandmarksAdaptive(a, fastMove, 0.18, 0.65, 18);
  const slowGain = slowSmoothed[0].x / 0.002;
  const fastGain = fastSmoothed[0].x / 0.25;
  assert.ok(fastGain > slowGain);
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
