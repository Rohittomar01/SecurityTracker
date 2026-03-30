import FaceDetection from '@react-native-ml-kit/face-detection';

export type FaceCheckResult = {
  ok: boolean;
  reason?: string;
};

const getFaceBox = (face: any) => {
  const box = face?.frame ?? face?.bounds ?? face?.boundingBox;
  if (!box) {
    return null;
  }

  const x = box.left ?? box.x ?? box.origin?.x ?? 0;
  const y = box.top ?? box.y ?? box.origin?.y ?? 0;
  const width = box.width ?? box.size?.width ?? 0;
  const height = box.height ?? box.size?.height ?? 0;

  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    typeof width !== 'number' ||
    typeof height !== 'number'
  ) {
    return null;
  }

  return {x, y, width, height};
};

export const validateSingleCenteredFace = async (
  imageUri: string,
  imageWidth?: number,
  imageHeight?: number,
): Promise<FaceCheckResult> => {
  try {
    const faces: any[] = await FaceDetection.detect(imageUri);

    if (!faces?.length) {
      return {ok: false, reason: 'No face detected. Keep your face inside the oval.'};
    }

    if (faces.length > 1) {
      return {ok: false, reason: 'Multiple faces detected. Only one face should be visible.'};
    }

    if (!imageWidth || !imageHeight) {
      return {ok: true};
    }

    const faceBox = getFaceBox(faces[0]);
    if (!faceBox) {
      return {ok: false, reason: 'Could not read face bounds. Please retake.'};
    }

    const faceCenterX = faceBox.x + faceBox.width / 2;
    const faceCenterY = faceBox.y + faceBox.height / 2;

    const frameCenterX = imageWidth / 2;
    const frameCenterY = imageHeight / 2;

    const dx = Math.abs(faceCenterX - frameCenterX) / imageWidth;
    const dy = Math.abs(faceCenterY - frameCenterY) / imageHeight;

    if (dx > 0.2 || dy > 0.2) {
      return {ok: false, reason: 'Center your face inside the oval and try again.'};
    }

    const faceAreaRatio = (faceBox.width * faceBox.height) / (imageWidth * imageHeight);
    if (faceAreaRatio < 0.08) {
      return {ok: false, reason: 'Move closer so your face fills the oval.'};
    }

    return {ok: true};
  } catch {
    return {ok: false, reason: 'Face detection failed. Please try again.'};
  }
};
