import type { FaceAnalysisResult } from '../types/analysis';

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

export async function exportResultCard(
  imageDataUrl: string,
  result: FaceAnalysisResult
): Promise<void> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FAFAFA';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#E5E5E5';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, width - 80, height - 80);

  ctx.fillStyle = '#111111';
  ctx.font = '600 28px "Noto Sans KR", sans-serif';
  ctx.fillText('페이스 미러', 80, 108);

  ctx.fillStyle = '#737373';
  ctx.font = '400 20px "JetBrains Mono", monospace';
  const dateText = new Date().toLocaleDateString('ko-KR');
  const dateWidth = ctx.measureText(dateText).width;
  ctx.fillText(dateText, width - 80 - dateWidth, 106);

  ctx.strokeStyle = '#E5E5E5';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(80, 134);
  ctx.lineTo(width - 80, 134);
  ctx.stroke();

  const img = new Image();
  if (/^https?:\/\//i.test(imageDataUrl)) {
    img.crossOrigin = 'anonymous';
  }
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('이미지 로드 실패'));
    img.src = imageDataUrl;
  });

  const boxX = 80;
  const boxY = 176;
  const boxW = 420;
  const boxH = 540;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 16);
  ctx.clip();

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = boxW / boxH;
  let drawW = boxW;
  let drawH = boxH;
  let drawX = boxX;
  let drawY = boxY;

  if (imgRatio > boxRatio) {
    drawW = boxH * imgRatio;
    drawX = boxX - (drawW - boxW) / 2;
  } else {
    drawH = boxW / imgRatio;
    drawY = boxY - (drawH - boxH) / 2;
  }
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  const rightX = 544;
  const rightMaxW = width - 80 - rightX;

  ctx.fillStyle = '#737373';
  ctx.font = '500 20px "Noto Sans KR", sans-serif';
  ctx.fillText(`${result.topMatch.origin} · ${result.topMatch.role}`, rightX, 212);

  ctx.fillStyle = '#111111';
  ctx.font = '700 54px "Noto Sans KR", sans-serif';
  ctx.fillText(result.topMatch.name, rightX, 278);

  ctx.fillStyle = '#E11D48';
  ctx.font = '600 42px "JetBrains Mono", monospace';
  ctx.fillText(`${result.topMatch.similarity}%`, rightX, 338);

  ctx.fillStyle = '#525252';
  ctx.font = '500 20px "Noto Sans KR", sans-serif';
  ctx.fillText('닮은꼴 지수', rightX + 106, 334);

  ctx.fillStyle = '#111111';
  ctx.font = '600 25px "Noto Sans KR", sans-serif';
  const titleLines = wrapLines(ctx, result.overallVibeTitle, rightMaxW);
  let cursorY = 396;
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, rightX, cursorY);
    cursorY += 35;
  }

  ctx.fillStyle = '#404040';
  ctx.font = '400 21px "Noto Sans KR", sans-serif';
  const featLines = wrapLines(ctx, result.topMatch.sharedFeatures, rightMaxW);
  cursorY += 16;
  for (const line of featLines.slice(0, 5)) {
    ctx.fillText(line, rightX, cursorY);
    cursorY += 32;
  }

  ctx.fillStyle = '#525252';
  ctx.font = '500 19px "Noto Sans KR", sans-serif';
  ctx.fillText(
    `${result.proportionMetrics.faceShapeType} · ${result.proportionMetrics.impressionType}`,
    rightX,
    654
  );

  ctx.fillStyle = '#737373';
  ctx.font = '500 19px "Noto Sans KR", sans-serif';
  ctx.fillText(result.topMatch.vibeKeywords.join(' · '), rightX, 694);

  ctx.strokeStyle = '#E5E5E5';
  ctx.beginPath();
  ctx.moveTo(80, 760);
  ctx.lineTo(width - 80, 760);
  ctx.stroke();

  ctx.fillStyle = '#737373';
  ctx.font = '500 20px "Noto Sans KR", sans-serif';
  ctx.fillText('동물상 아키타입', 80, 814);

  ctx.fillStyle = '#111111';
  ctx.font = '700 34px "Noto Sans KR", sans-serif';
  ctx.fillText(
    `${result.animalLookalike.animalName} ${result.animalLookalike.primaryPercent}% · ${result.animalLookalike.secondaryAnimalName} ${result.animalLookalike.secondaryPercent}%`,
    80,
    862
  );

  ctx.fillStyle = '#404040';
  ctx.font = '400 21px "Noto Sans KR", sans-serif';
  const animalLines = wrapLines(ctx, result.animalLookalike.description, width - 160);
  let ay = 908;
  for (const line of animalLines.slice(0, 3)) {
    ctx.fillText(line, 80, ay);
    ay += 33;
  }

  ctx.strokeStyle = '#E5E5E5';
  ctx.beginPath();
  ctx.moveTo(80, 1026);
  ctx.lineTo(width - 80, 1026);
  ctx.stroke();

  ctx.fillStyle = '#737373';
  ctx.font = '500 20px "Noto Sans KR", sans-serif';
  ctx.fillText('함께 닮은 또 다른 인물', 80, 1074);

  const colW = (width - 160 - 48) / 3;
  result.otherMatches.slice(0, 3).forEach((m, idx) => {
    const cx = 80 + idx * (colW + 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E5E5E5';
    ctx.beginPath();
    ctx.roundRect(cx, 1102, colW, 146, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#737373';
    ctx.font = '400 18px "Noto Sans KR", sans-serif';
    ctx.fillText(`${m.category} · ${m.similarity}%`, cx + 22, 1142);

    ctx.fillStyle = '#111111';
    ctx.font = '700 25px "Noto Sans KR", sans-serif';
    ctx.fillText(m.name, cx + 22, 1184);

    ctx.fillStyle = '#525252';
    ctx.font = '400 18px "Noto Sans KR", sans-serif';
    ctx.fillText(m.matchedPart || m.role, cx + 22, 1220);
  });

  ctx.fillStyle = '#A3A3A3';
  ctx.font = '400 18px "Noto Sans KR", sans-serif';
  ctx.fillText('페이스 미러 정밀 인상·닮은꼴 리포트', 80, 1284);

  const link = document.createElement('a');
  link.download = `facemirror-${result.topMatch.name}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
