// Aurenza Virtual Try-On Engine
// Uses MediaPipe Tasks Vision (FaceLandmarker + HandLandmarker) to detect
// facial and hand landmarks in a user-uploaded photo, then overlays a
// transparent product PNG (earring/necklace/ring/bracelet) at the right anchor point.
import { FilesetResolver, FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let faceLandmarker = null;
let handLandmarker = null;

export const initTryOnModels = async () => {
  const filesetResolver = await FilesetResolver.forVisionTasks(WASM_URL);

  if (!faceLandmarker) {
    faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
      baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
      runningMode: 'IMAGE',
      numFaces: 1,
    });
  }
  if (!handLandmarker) {
    handLandmarker = await HandLandmarker.createFromOptions(filesetResolver, {
      baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
      runningMode: 'IMAGE',
      numHands: 1,
    });
  }
};

export const getFaceAnchors = (imageElement) => {
  if (!faceLandmarker) throw new Error('Face model not initialized');
  const result = faceLandmarker.detect(imageElement);
  if (!result.faceLandmarks || result.faceLandmarks.length === 0) return null;

  const lm = result.faceLandmarks[0];
  const w = imageElement.naturalWidth || imageElement.width;
  const h = imageElement.naturalHeight || imageElement.height;
  const toPixel = (pt) => ({ x: pt.x * w, y: pt.y * h });

  return {
    leftEar: toPixel(lm[234]),
    rightEar: toPixel(lm[454]),
    chin: toPixel(lm[152]),
    neckPoint: { x: toPixel(lm[152]).x, y: toPixel(lm[152]).y + h * 0.09 },
    faceWidth: Math.abs(toPixel(lm[234]).x - toPixel(lm[454]).x),
  };
};

export const getHandAnchors = (imageElement) => {
  if (!handLandmarker) throw new Error('Hand model not initialized');
  const result = handLandmarker.detect(imageElement);
  if (!result.landmarks || result.landmarks.length === 0) return null;

  const lm = result.landmarks[0];
  const w = imageElement.naturalWidth || imageElement.width;
  const h = imageElement.naturalHeight || imageElement.height;
  const toPixel = (pt) => ({ x: pt.x * w, y: pt.y * h });

  return {
    wrist: toPixel(lm[0]),
    ringFingerJoint: toPixel(lm[14]),
    handWidth: Math.abs(toPixel(lm[5]).x - toPixel(lm[17]).x),
  };
};

export const isReady = () => !!faceLandmarker && !!handLandmarker;
