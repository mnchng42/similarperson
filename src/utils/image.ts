export interface FaceBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface PreparedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  thumbnailDataUrl: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          '이미지 파일을 읽지 못했습니다. JPG, PNG, WebP 등 일반 사진 파일인지 확인해 주세요.'
        )
      );
    img.src = src;
  });
}

function resizeToJpeg(img: HTMLImageElement, maxDimension: number, quality: number): string {
  const { naturalWidth, naturalHeight } = img;
  const scale = Math.min(1, maxDimension / Math.max(naturalWidth, naturalHeight));
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('브라우저 캔버스 초기화에 실패했습니다.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function cropFaceFromDataUrl(
  dataUrl: string,
  box: FaceBox
): Promise<string | null> {
  try {
    const boxW = box.xmax - box.xmin;
    const boxH = box.ymax - box.ymin;
    if (boxW <= 10 || boxH <= 10) return null;
    // Already a tight close-up portrait
    if (boxW >= 420 && boxH >= 420) return null;

    const img = await loadImageElement(dataUrl);
    const { naturalWidth: w, naturalHeight: h } = img;

    const padX = boxW * 0.45;
    const padTop = boxH * 0.5;
    const padBottom = boxH * 0.35;

    const sx = Math.max(0, Math.round(((box.xmin - padX) / 1000) * w));
    const sy = Math.max(0, Math.round(((box.ymin - padTop) / 1000) * h));
    const ex = Math.min(w, Math.round(((box.xmax + padX) / 1000) * w));
    const ey = Math.min(h, Math.round(((box.ymax + padBottom) / 1000) * h));

    const cropW = ex - sx;
    const cropH = ey - sy;
    if (cropW < 40 || cropH < 40) return null;

    const scale = Math.min(2, 768 / Math.max(cropW, cropH));
    const outW = Math.max(1, Math.round(cropW * scale));
    const outH = Math.max(1, Math.round(cropH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);
    const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    return croppedDataUrl.split(',')[1] || null;
  } catch {
    return null;
  }
}

export async function prepareImageFromFile(file: File): Promise<PreparedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const dataUrl = resizeToJpeg(img, 1280, 0.9);
    const thumbnailDataUrl = resizeToJpeg(img, 320, 0.78);
    const base64 = dataUrl.split(',')[1] || '';
    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
      thumbnailDataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareImageFromUrl(url: string): Promise<PreparedImage> {
  const img = await loadImageElement(url);
  const dataUrl = resizeToJpeg(img, 1280, 0.9);
  const thumbnailDataUrl = resizeToJpeg(img, 320, 0.78);
  const base64 = dataUrl.split(',')[1] || '';
  return {
    dataUrl,
    base64,
    mimeType: 'image/jpeg',
    thumbnailDataUrl,
  };
}

export async function prepareImageFromVideo(video: HTMLVideoElement): Promise<PreparedImage> {
  const width = video.videoWidth || 720;
  const height = video.videoHeight || 960;

  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1280 / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('카메라 캡처 캔버스를 초기화하지 못했습니다.');
  }

  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  const img = await loadImageElement(dataUrl);
  const thumbnailDataUrl = resizeToJpeg(img, 320, 0.78);
  const base64 = dataUrl.split(',')[1] || '';

  return {
    dataUrl,
    base64,
    mimeType: 'image/jpeg',
    thumbnailDataUrl,
  };
}
