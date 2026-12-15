import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, ThinkingLevel, MediaResolution } from '@google/genai';
import type { FaceAnalysisResult } from './src/types/analysis.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const featureItemSchema = {
  type: Type.OBJECT,
  properties: {
    tag: { type: Type.STRING },
    detail: { type: Type.STRING },
  },
  required: ['tag', 'detail'],
};

const proportionAndFeatureProperties = {
  hasFace: { type: Type.BOOLEAN },
  faceWarning: { type: Type.STRING },
  proportionMetrics: {
    type: Type.OBJECT,
    properties: {
      faceShapeType: { type: Type.STRING },
      upperMidLowerRatio: { type: Type.STRING },
      upperPercent: { type: Type.INTEGER },
      midPercent: { type: Type.INTEGER },
      lowerPercent: { type: Type.INTEGER },
      impressionType: { type: Type.STRING },
      charmPoint: { type: Type.STRING },
    },
    required: [
      'faceShapeType',
      'upperMidLowerRatio',
      'upperPercent',
      'midPercent',
      'lowerPercent',
      'impressionType',
      'charmPoint',
    ],
  },
  featureBreakdown: {
    type: Type.OBJECT,
    properties: {
      eyeShape: featureItemSchema,
      eyebrowsAndForehead: featureItemSchema,
      noseLine: featureItemSchema,
      mouthAndSmile: featureItemSchema,
      jawAndProportion: featureItemSchema,
      moodTemperature: featureItemSchema,
    },
    required: [
      'eyeShape',
      'eyebrowsAndForehead',
      'noseLine',
      'mouthAndSmile',
      'jawAndProportion',
      'moodTemperature',
    ],
  },
  animalLookalike: {
    type: Type.OBJECT,
    properties: {
      animalName: { type: Type.STRING },
      secondaryAnimalName: { type: Type.STRING },
      primaryPercent: { type: Type.INTEGER },
      secondaryPercent: { type: Type.INTEGER },
      similarity: { type: Type.INTEGER },
      traitSummary: { type: Type.STRING },
      description: { type: Type.STRING },
    },
    required: [
      'animalName',
      'secondaryAnimalName',
      'primaryPercent',
      'secondaryPercent',
      'similarity',
      'traitSummary',
      'description',
    ],
  },
  overallVibeTitle: { type: Type.STRING },
  overallSummary: { type: Type.STRING },
  stylingGuide: {
    type: Type.OBJECT,
    properties: {
      hairAndGlasses: { type: Type.STRING },
      colorAndFashion: { type: Type.STRING },
      photoAngleTip: { type: Type.STRING },
    },
    required: ['hairAndGlasses', 'colorAndFashion', 'photoAngleTip'],
  },
  attractivenessScore: {
    type: Type.OBJECT,
    properties: {
      score: { type: Type.INTEGER },
      tierLabel: { type: Type.STRING },
      symmetryAndBalance: { type: Type.INTEGER },
      featureClarity: { type: Type.INTEGER },
      impressionAppeal: { type: Type.INTEGER },
      summary: { type: Type.STRING },
    },
    required: [
      'score',
      'tierLabel',
      'symmetryAndBalance',
      'featureClarity',
      'impressionAppeal',
      'summary',
    ],
  },
};

const baseAnalysisSchema = {
  type: Type.OBJECT,
  properties: proportionAndFeatureProperties,
  required: [
    'hasFace',
    'faceWarning',
    'proportionMetrics',
    'featureBreakdown',
    'animalLookalike',
    'overallVibeTitle',
    'overallSummary',
    'stylingGuide',
    'attractivenessScore',
  ],
};

// Ordered so geometric observation happens BEFORE choosing a person name
const singleCandidateSchema = {
  type: Type.OBJECT,
  properties: {
    observedGeometry: { type: Type.STRING },
    matchedPart: { type: Type.STRING },
    sharedFeatures: { type: Type.STRING },
    name: { type: Type.STRING },
    role: { type: Type.STRING },
    origin: { type: Type.STRING },
    category: { type: Type.STRING },
    similarity: { type: Type.INTEGER },
    reason: { type: Type.STRING },
    vibeKeywords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    radarMetrics: {
      type: Type.OBJECT,
      properties: {
        eyes: { type: Type.INTEGER },
        nose: { type: Type.INTEGER },
        mouth: { type: Type.INTEGER },
        contour: { type: Type.INTEGER },
        vibe: { type: Type.INTEGER },
      },
      required: ['eyes', 'nose', 'mouth', 'contour', 'vibe'],
    },
  },
  required: [
    'observedGeometry',
    'matchedPart',
    'sharedFeatures',
    'name',
    'role',
    'origin',
    'category',
    'similarity',
    'reason',
    'vibeKeywords',
    'radarMetrics',
  ],
};

const topUpCandidatesSchema = {
  type: Type.OBJECT,
  properties: {
    candidates: {
      type: Type.ARRAY,
      items: singleCandidateSchema,
    },
  },
  required: ['candidates'],
};

interface IndependentCandidate {
  observedGeometry?: string;
  name: string;
  role: string;
  origin: string;
  category: string;
  similarity: number;
  matchedPart: string;
  sharedFeatures: string;
  reason: string;
  vibeKeywords: string[];
  radarMetrics: {
    eyes: number;
    nose: number;
    mouth: number;
    contour: number;
    vibe: number;
  };
}

let hydrogenDailyCooldownUntil = 0;

function extractStatusCode(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as Record<string, unknown>;
  if (typeof e.status === 'number') return e.status;
  if (typeof e.code === 'number') return e.code;
  if (e.error && typeof e.error === 'object') {
    const nested = e.error as Record<string, unknown>;
    if (typeof nested.code === 'number') return nested.code;
    if (typeof nested.status === 'number') return nested.status;
  }
  const msg = typeof e.message === 'string' ? e.message : '';
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('400') || msg.includes('API_KEY_INVALID')) return 400;
  if (msg.includes('404') || msg.includes('NOT_FOUND')) return 404;
  if (msg.includes('503') || msg.includes('UNAVAILABLE')) return 503;
  return undefined;
}

function isDailyQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /PerDay|FreeTier|retryDelay/i.test(msg);
}

function isRetryableError(err: unknown): boolean {
  if (isDailyQuotaError(err)) return false;
  const status = extractStatusCode(err);
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message : '';
  return /fetch failed|ECONNRESET|ETIMEDOUT|UNAVAILABLE|overloaded/i.test(msg);
}

function cleanJsonString(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

async function runWithTransientRetries<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === maxRetries || !isRetryableError(err)) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  throw lastErr;
}

function buildImageParts(
  mimeType: string,
  base64Data: string,
  faceCropBase64: string | undefined,
  prompt: string
) {
  const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [
    {
      inlineData: {
        mimeType,
        data: base64Data,
      },
    },
  ];
  if (faceCropBase64 && faceCropBase64.length > 100) {
    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: faceCropBase64,
      },
    });
  }
  parts.push({ text: prompt });
  return parts;
}

async function callWithModelFallback(
  parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }>,
  systemInstruction: string,
  schema: Record<string, unknown>,
  liteThinking: ThinkingLevel = ThinkingLevel.MEDIUM
) {
  const invoke = (model: string) =>
    ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: schema,
        mediaResolution: MediaResolution.MEDIA_RESOLUTION_HIGH,
        thinkingConfig: {
          thinkingLevel: model === 'gemini-4-hydrogen' ? ThinkingLevel.LOW : liteThinking,
        },
      },
    });

  if (Date.now() >= hydrogenDailyCooldownUntil) {
    try {
      return await runWithTransientRetries(() => invoke('gemini-4-hydrogen'), 1);
    } catch (err) {
      const status = extractStatusCode(err);
      if (status === 429 && isDailyQuotaError(err)) {
        hydrogenDailyCooldownUntil = Date.now() + 30 * 60 * 1000;
      }
      if (status !== 429 && !isRetryableError(err)) {
        throw err;
      }
    }
  }

  return await runWithTransientRetries(() => invoke('gemini-3.5-flash-lite'), 2);
}

function normalizeCandidateName(name: string): string {
  return name.replace(/\s+/g, '').trim().toLowerCase();
}

const MATCH_LENSES = [
  '전체 얼굴 골격·비율·인상 종합 기준으로 가장 닮은 실존 인물 1명',
  '눈매·쌍꺼풀 유무·눈꼬리 각도·눈썹·상안부 인상 기준으로 가장 닮은 실존 인물 1명',
  '코 라인·콧대·콧볼 넓이·광대·중안부 입체감 기준으로 가장 닮은 실존 인물 1명',
  '입매·입술 두께·인중·턱선·하관 윤곽 분위기 기준으로 가장 닮은 실존 인물 1명',
];

async function generateIndependentFaceReport(
  mimeType: string,
  base64Data: string,
  faceCropBase64?: string
): Promise<FaceAnalysisResult> {
  const hasCrop = Boolean(faceCropBase64 && faceCropBase64.length > 100);
  const cropNote = hasCrop
    ? '참고: 두 번째 이미지는 얼굴 영역을 확대한 클로즈업입니다. 눈매·코·입·턱선·비율은 두 번째 이미지를 정밀 관찰하고, 전체 분위기는 첫 번째 이미지를 함께 참고하세요.'
    : '';

  const basePrompt = [
    '첨부된 사진 속 인물의 실제 생김새, 골격, 안면 비율, 부위별 인상, 동물상 조합, 스타일링, 객관적 외모 점수를 JSON으로 작성해 주세요.',
    cropNote,
    '',
    '규칙:',
    '1. 단독 인물 확인 (hasFace):',
    '   - 1명의 사람 얼굴(정면·반측면·측면·안경·모자·앞머리·어두운 조명·작은 얼굴 포함)이 식별 가능하면 반드시 true로 두고 분석을 완료하세요.',
    '   - 배경의 흐릿한 행인, 포스터, 화면 속 인물은 무시하세요.',
    '   - 얼굴이 전혀 없거나 메인 인물 얼굴이 2명 이상일 때만 false로 두고 faceWarning에 안내 문구를 적으세요.',
    '2. 상·중·하안부 비율(upperPercent, midPercent, lowerPercent) 실측:',
    '   - 33:34:33 같은 고정값을 쓰지 말고, 사진 속 이마(상안부)·눈~코끝(중안부)·코끝~턱끝(하안부)의 실제 픽셀 비율 차이를 반영하세요. 세 값의 합은 100.',
    '3. 외모 객관화 종합 점수(attractivenessScore, 0~100점) 냉정 채점:',
    '   - 50점이 지극히 평범한 일반인 평균입니다. 배려로 70점대를 기본값으로 주지 마세요.',
    '   - 좌우 대칭(symmetryAndBalance), 이목구비 선명도(featureClarity), 호감도·정돈감(impressionAppeal)을 각각 0~100점으로 매기고 score를 산출하세요.',
    '   - 90~100: 톱배우·모델급 / 77~89: 확실한 미남·미녀 / 63~76: 호감 가는 상위권 / 50~62: 평범한 평균 / 35~49: 평균 이하 / 0~34: 비대칭·비율 불균형·단점이 크게 두드러지는 경우.',
    '   - 감점 요인이 보이면 summary에 구체적인 이유를 직설적으로 적으세요.',
  ]
    .filter(Boolean)
    .join('\n');

  const candidateSystem = [
    '당신은 사진 속 인물의 실제 얼굴 골격과 이목구비 기하학만 정밀 관찰해 가장 닮은 실존 인물 1명을 독립 판별하는 분석가입니다.',
    '예쁘다고 유행하는 최상위 인기 아이돌 몇 명만 대입하거나, 평범·통통·개성 있다고 특정 유명 희극인 몇 명만 습관적으로 대입하는 단순 외모등급·체형 고정관념 매칭을 엄격히 금지합니다.',
    '유명도나 화제성 대신 실제 눈매·쌍꺼풀·미간·코 길이·콧볼·인중·입매·광대·턱선 구조가 실제로 닮은 실존 인물(주연·조연·독립영화 배우, 아이돌·솔로·인디·발라드·트로트 가수, 뮤지컬 배우, 아나운서·방송인, 희극인, 각 종목 스포츠인, 크리에이터·모델, 해외 인물 등 전 영역)을 찾으세요.',
    '가상·애니메이션·게임 캐릭터는 절대 금지입니다.',
  ].join(' ');

  const basePromise = callWithModelFallback(
    buildImageParts(mimeType, base64Data, faceCropBase64, basePrompt),
    '당신은 얼굴 비율·부위별 인상·객관적 외모 점수를 정밀 측정하는 분석가입니다.',
    baseAnalysisSchema,
    ThinkingLevel.MEDIUM
  );

  const lensPromises = MATCH_LENSES.map((lens) => {
    const p = [
      `첨부된 사진 속 인물과 [${lens}]을 찾아 JSON으로 답하세요.`,
      cropNote,
      '규칙:',
      '- 먼저 observedGeometry에 사진 속 해당 부위(눈 크기·쌍꺼풀·눈꼬리 각도·미간, 코 높이·길이·콧볼 너비, 입술 두께·입꼬리·인중, 광대·턱 끝 형태, 얼굴 가로세로 비율, 나이대·성별)를 있는 그대로 구체적으로 관찰해 적으세요.',
      '- 그다음 observedGeometry에 적은 실제 기하학적 형태와 똑 닮은 실존 인물 1명을 고르세요(애니메이션·만화·웹툰·게임 캐릭터 절대 금지).',
      '- [외모·체형 고정관념 금지]: 단순히 "예쁨/잘생김 -> 톱아이돌 몇 명", "평범/통통함 -> 유명 희극인 몇 명" 식으로 성급히 분류하지 마세요. 직종·인기 순위에 구애받지 말고, 실제 이목구비 구조(무쌍/유쌍, 콧대·콧볼, 입매, 얼굴형, 나이대)가 진짜로 닮은 구체적 인물을 폭넓게(배우·조연배우·가수·인디뮤지션·아나운서·스포츠인·크리에이터·희극인·해외인물 등) 찾아 매칭하세요.',
      '- similarity와 radarMetrics(eyes, nose, mouth, contour, vibe)는 모두 0~99 사이 정수로 솔직하게 채점하세요(100 금지).',
      '  · 85~99: 매우 닮음 / 70~84: 꽤 닮음 / 55~69: 특정 부위·분위기 닮음 / 0~54: 부분 유사',
    ]
      .filter(Boolean)
      .join('\n');

    return callWithModelFallback(
      buildImageParts(mimeType, base64Data, faceCropBase64, p),
      candidateSystem,
      singleCandidateSchema,
      ThinkingLevel.MEDIUM
    )
      .then((res) => {
        const text = cleanJsonString(res.text || '');
        return text ? (JSON.parse(text) as IndependentCandidate) : null;
      })
      .catch(() => null);
  });

  const [baseResponse, ...rawCandidates] = await Promise.all([basePromise, ...lensPromises]);

  const baseFinishReason = baseResponse.candidates?.[0]?.finishReason;
  const baseRawText = baseResponse.text;
  if (!baseRawText || !baseRawText.trim()) {
    const err = new Error(
      baseFinishReason && baseFinishReason !== 'STOP'
        ? 'RESTRICTED_CONTENT'
        : 'EMPTY_RESPONSE'
    );
    throw err;
  }

  const baseParsed = JSON.parse(cleanJsonString(baseRawText)) as Omit<
    FaceAnalysisResult,
    'topMatch' | 'otherMatches' | 'radarMetrics'
  >;

  const clamp99 = (n: unknown) =>
    Math.max(0, Math.min(99, Math.round(typeof n === 'number' ? n : 0)));

  const byName = new Map<string, IndependentCandidate>();
  const addCandidate = (c: IndependentCandidate | null | undefined) => {
    if (!c || !c.name || !c.name.trim()) return;
    const key = normalizeCandidateName(c.name);
    const normalized: IndependentCandidate = {
      ...c,
      name: c.name.trim(),
      similarity: clamp99(c.similarity),
      vibeKeywords: Array.isArray(c.vibeKeywords) ? c.vibeKeywords.slice(0, 4) : [],
      radarMetrics: {
        eyes: clamp99(c.radarMetrics?.eyes ?? c.similarity),
        nose: clamp99(c.radarMetrics?.nose ?? c.similarity),
        mouth: clamp99(c.radarMetrics?.mouth ?? c.similarity),
        contour: clamp99(c.radarMetrics?.contour ?? c.similarity),
        vibe: clamp99(c.radarMetrics?.vibe ?? c.similarity),
      },
    };
    const existing = byName.get(key);
    if (!existing || normalized.similarity > existing.similarity) {
      byName.set(key, normalized);
    }
  };

  for (const c of rawCandidates) {
    addCandidate(c);
  }

  // If independent lenses overlapped on the same person, top up remaining slots independently
  if (byName.size < 4 && baseParsed.hasFace !== false) {
    const needed = 4 - byName.size;
    const requestCount = Math.min(4, needed + 2);
    const excluded = Array.from(byName.values())
      .map((c) => c.name)
      .join(', ');
    const topUpPrompt = [
      `이미 뽑힌 인물(${excluded})을 제외하고, 사진 속 얼굴의 실제 이목구비 구조와 닮은 서로 다른 실존 인물 ${requestCount}명을 각각 독립적으로 찾아 JSON으로 답하세요.`,
      cropNote,
      '규칙:',
      '- 각 후보마다 먼저 observedGeometry로 사진의 실제 눈·코·입·얼굴형 특징을 짚은 뒤, 단순 외모 등급이나 체형 고정관념(톱아이돌/유명 희극인 쏠림) 없이 실제로 형태가 닮은 인물을 고르세요.',
      '- 이미 뽑힌 인물과 같은 팀·같은 그룹·동료라는 이유로 연관 인물을 묶지 마세요. 애니메이션·만화·게임 캐릭터 금지.',
      '- 각 인물의 similarity와 radarMetrics는 0~99 정수로 정직하게 채점하세요(100 금지).',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const topUpRes = await callWithModelFallback(
        buildImageParts(mimeType, base64Data, faceCropBase64, topUpPrompt),
        candidateSystem,
        topUpCandidatesSchema,
        ThinkingLevel.MEDIUM
      );
      const topUpText = cleanJsonString(topUpRes.text || '');
      if (topUpText) {
        const topUpParsed = JSON.parse(topUpText) as { candidates?: IndependentCandidate[] };
        for (const c of topUpParsed.candidates || []) {
          addCandidate(c);
        }
      }
    } catch {
      // Proceed with whatever unique independent candidates we already gathered
    }
  }

  // Normalize upper/mid/lower facial proportions cleanly
  if (baseParsed.proportionMetrics) {
    const u = Math.max(15, Math.min(60, Math.round(baseParsed.proportionMetrics.upperPercent || 33)));
    const m = Math.max(15, Math.min(60, Math.round(baseParsed.proportionMetrics.midPercent || 34)));
    const l = Math.max(15, Math.min(60, 100 - u - m));
    const fixedSum = u + m + l;
    const adjustedL = l + (100 - fixedSum);
    baseParsed.proportionMetrics.upperPercent = u;
    baseParsed.proportionMetrics.midPercent = m;
    baseParsed.proportionMetrics.lowerPercent = adjustedL;
    baseParsed.proportionMetrics.upperMidLowerRatio = `${u}:${m}:${adjustedL}`;
  }

  // Sort strictly by similarity descending: #1 -> topMatch, #2..#4 -> otherMatches
  const sorted = Array.from(byName.values()).sort((a, b) => b.similarity - a.similarity);
  const winner = sorted[0] ?? {
    name: '분석 보류',
    role: '인물',
    origin: '대한민국',
    category: '인물',
    similarity: 50,
    matchedPart: '전체 인상',
    sharedFeatures: '얼굴 윤곽과 전반적인 분위기가 자연스럽게 어우러집니다.',
    reason: '전반적인 얼굴 윤곽과 인상',
    vibeKeywords: ['자연스러움'],
    radarMetrics: { eyes: 50, nose: 50, mouth: 50, contour: 50, vibe: 50 },
  };
  const runnersUp = sorted.slice(1, 4);

  return {
    ...baseParsed,
    hasFace: typeof baseParsed.hasFace === 'boolean' ? baseParsed.hasFace : sorted.length > 0,
    topMatch: {
      name: winner.name,
      role: winner.role,
      origin: winner.origin,
      similarity: winner.similarity,
      sharedFeatures: winner.sharedFeatures,
      vibeKeywords: winner.vibeKeywords,
    },
    otherMatches: runnersUp.map((m) => ({
      name: m.name,
      role: m.role,
      category: m.category,
      matchedPart: m.matchedPart,
      similarity: m.similarity,
      reason: m.reason,
    })),
    radarMetrics: winner.radarMetrics,
  };
}

async function createServer() {
  const app = express();

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', 'https://mnchng42.github.io');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    next();
  });
  
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/check-face', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            'Gemini API 키가 설정되지 않았습니다. Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.',
        });
      }

      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: '확인할 이미지 데이터가 필요합니다.' });
      }

      const normalizedMime = mimeType && ALLOWED_MIME_TYPES.has(mimeType) ? mimeType : 'image/jpeg';
      const cleanedBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');

      if (!cleanedBase64 || cleanedBase64.length < 100) {
        return res.json({ hasFace: false, faceCount: 0, reason: '유효한 이미지 파일이 아닙니다.' });
      }

      const response = await runWithTransientRetries(
        () =>
          ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: normalizedMime,
                    data: cleanedBase64,
                  },
                },
                {
                  text: [
                    '이 이미지의 메인 피사체(사람 얼굴)를 정밀하게 확인하고 JSON으로 응답해 주세요.',
                    '판별 기준:',
                    '1) 사람 얼굴이 1명 식별되면(정면, 반측면, 측면, 안경/선글라스, 앞머리/모자, 약간 어두운 조명, 전신/반신 사진 속 작은 얼굴 포함) 반드시 hasFace = true, faceCount = 1로 판별하고, 가장 잘 보이는 메인 얼굴 영역을 0~1000 정규화 좌표(ymin, xmin, ymax, xmax)로 반환하세요.',
                    '2) 배경의 흐릿한 행인, 포스터·간판·TV 화면 속 인물, 거울 반사는 얼굴 개수에 포함하지 마세요.',
                    '3) 메인 인물로 뚜렷하게 포착된 사람 얼굴이 2명 이상(투샷, 커플, 단체 사진 등)일 때만 hasFace = false, faceCount = 메인 인물 수(2 이상), reason = "2명 이상이 나온 사진은 분석할 수 없습니다. 한 사람만 나온 단독 사진을 올려주세요."',
                    '4) 사람 얼굴이 전혀 없거나(풍경·사물·동물·완전 뒷모습·이모지로 얼굴 전체가 가려진 경우) 식별이 아예 불가능할 때만 hasFace = false, faceCount = 0, reason에 짧은 한국어 1문장 사유.',
                  ].join('\n'),
                },
              ],
            },
            config: {
              mediaResolution: MediaResolution.MEDIA_RESOLUTION_HIGH,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  hasFace: { type: Type.BOOLEAN },
                  faceCount: { type: Type.INTEGER },
                  reason: { type: Type.STRING },
                  ymin: { type: Type.INTEGER },
                  xmin: { type: Type.INTEGER },
                  ymax: { type: Type.INTEGER },
                  xmax: { type: Type.INTEGER },
                },
                required: ['hasFace', 'faceCount', 'reason', 'ymin', 'xmin', 'ymax', 'xmax'],
              },
            },
          }),
        2
      );

      const raw = cleanJsonString(response.text || '');
      if (!raw) {
        return res.json({ hasFace: true, faceCount: 1, reason: '' });
      }
      const parsed = JSON.parse(raw) as {
        hasFace?: boolean;
        faceCount?: number;
        reason?: string;
        ymin?: number;
        xmin?: number;
        ymax?: number;
        xmax?: number;
      };

      let count = typeof parsed.faceCount === 'number' ? parsed.faceCount : parsed.hasFace ? 1 : 0;
      if (parsed.hasFace === true && count === 0) {
        count = 1;
      }

      if (count >= 2) {
        return res.json({
          hasFace: false,
          faceCount: count,
          reason:
            parsed.reason && parsed.reason.trim()
              ? parsed.reason
              : `사진에서 ${count}명의 얼굴이 감지되었습니다. 1명만 나온 단독 사진을 올려주세요.`,
        });
      }

      const validBox =
        typeof parsed.ymin === 'number' &&
        typeof parsed.xmin === 'number' &&
        typeof parsed.ymax === 'number' &&
        typeof parsed.xmax === 'number' &&
        parsed.ymax > parsed.ymin &&
        parsed.xmax > parsed.xmin
          ? {
              ymin: Math.max(0, Math.min(1000, parsed.ymin)),
              xmin: Math.max(0, Math.min(1000, parsed.xmin)),
              ymax: Math.max(0, Math.min(1000, parsed.ymax)),
              xmax: Math.max(0, Math.min(1000, parsed.xmax)),
            }
          : undefined;

      return res.json({
        hasFace: Boolean(parsed.hasFace) || count === 1,
        faceCount: count,
        reason: parsed.reason || '',
        faceBox: validBox,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Face check error:', msg);
      if (/Unable to process input image|INVALID_ARGUMENT/i.test(msg)) {
        return res.json({
          hasFace: false,
          faceCount: 0,
          reason: '이미지가 너무 작거나 손상되어 얼굴을 확인할 수 없습니다.',
        });
      }
      return res.json({ hasFace: true, faceCount: 1, reason: '' });
    }
  });

  app.post('/api/analyze-face', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            'Gemini API 키가 설정되지 않았습니다. Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.',
        });
      }

      const { imageBase64, mimeType, faceCropBase64 } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        faceCropBase64?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: '분석할 이미지 데이터가 필요합니다.' });
      }

      const normalizedMime = mimeType && ALLOWED_MIME_TYPES.has(mimeType) ? mimeType : 'image/jpeg';
      const cleanedBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
      const cleanedCrop =
        typeof faceCropBase64 === 'string'
          ? faceCropBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '')
          : undefined;

      if (!cleanedBase64 || cleanedBase64.length < 100) {
        return res.status(400).json({ error: '유효한 이미지 파일이 아닙니다. 다른 사진으로 시도해 주세요.' });
      }

      if (cleanedBase64.length > 9_000_000) {
        return res.status(413).json({
          error: '이미지 용량이 너무 큽니다. 6MB 이하의 사진을 업로드해 주세요.',
        });
      }

      const parsed = await generateIndependentFaceReport(normalizedMime, cleanedBase64, cleanedCrop);

      const clamp99 = (n: unknown) =>
        Math.max(0, Math.min(99, Math.round(typeof n === 'number' ? n : 0)));
      const clamp100 = (n: unknown) =>
        Math.max(0, Math.min(100, Math.round(typeof n === 'number' ? n : 50)));

      if (parsed.topMatch) {
        parsed.topMatch.similarity = clamp99(parsed.topMatch.similarity);
      }
      if (Array.isArray(parsed.otherMatches)) {
        parsed.otherMatches = parsed.otherMatches.map((m) => ({
          ...m,
          similarity: clamp99(m.similarity),
        }));
      }
      if (parsed.animalLookalike) {
        parsed.animalLookalike.similarity = clamp99(parsed.animalLookalike.similarity);
      }
      if (parsed.radarMetrics) {
        parsed.radarMetrics = {
          eyes: clamp99(parsed.radarMetrics.eyes),
          nose: clamp99(parsed.radarMetrics.nose),
          mouth: clamp99(parsed.radarMetrics.mouth),
          contour: clamp99(parsed.radarMetrics.contour),
          vibe: clamp99(parsed.radarMetrics.vibe),
        };
      }
      if (parsed.attractivenessScore) {
        parsed.attractivenessScore = {
          ...parsed.attractivenessScore,
          score: clamp100(parsed.attractivenessScore.score),
          symmetryAndBalance: clamp100(parsed.attractivenessScore.symmetryAndBalance),
          featureClarity: clamp100(parsed.attractivenessScore.featureClarity),
          impressionAppeal: clamp100(parsed.attractivenessScore.impressionAppeal),
        };
      }

      return res.json(parsed);
    } catch (err: unknown) {
      const status = extractStatusCode(err);
      const rawMsg = err instanceof Error ? err.message : String(err);
      console.error('Face analysis error:', { status, message: rawMsg });

      if (rawMsg === 'RESTRICTED_CONTENT') {
        return res.status(422).json({
          error:
            '사진의 화질이나 가려짐, 또는 안전 기준에 따라 분석이 제한되었습니다. 밝은 일반 인물 사진으로 다시 시도해 주세요.',
        });
      }

      if (rawMsg === 'EMPTY_RESPONSE') {
        return res.status(502).json({
          error: '분석 결과를 생성하지 못했습니다. 다른 사진으로 다시 시도해 주세요.',
        });
      }

      if (status === 400 || status === 403) {
        return res.status(status).json({
          error:
            'API 키 인증에 실패했거나 요청 형식이 올바르지 않습니다. Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.',
        });
      }

      if (status === 429) {
        return res.status(429).json({
          error:
            '무료 API 요청 한도를 초과했습니다. 잠시 후 다시 시도하거나 Settings > Secrets 패널에서 결제 연동 API 키를 확인해 주세요.',
        });
      }

      if (status === 503 || status === 504) {
        return res.status(503).json({
          error: 'AI 분석 서버 응답이 일시적으로 지연되고 있습니다. 잠시 후 다시 시도해 주세요.',
        });
      }

      if (err instanceof SyntaxError) {
        return res.status(502).json({
          error: '분석 응답 형식을 정리하는 중 문제가 발생했습니다. 다시 한 번 시도해 주세요.',
        });
      }

      return res.status(500).json({
        error: '얼굴 분석 중 오류가 발생했습니다. 다른 사진으로 다시 시도해 주세요.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
