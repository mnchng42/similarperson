export interface TopLookalikeMatch {
  name: string;
  role: string;
  origin: string;
  similarity: number;
  sharedFeatures: string;
  vibeKeywords: string[];
}

export interface SecondaryLookalikeMatch {
  name: string;
  role: string;
  category: string;
  matchedPart: string;
  similarity: number;
  reason: string;
}

export interface AnimalLookalike {
  animalName: string;
  secondaryAnimalName: string;
  primaryPercent: number;
  secondaryPercent: number;
  similarity: number;
  traitSummary: string;
  description: string;
}

export interface ProportionMetrics {
  faceShapeType: string;
  upperMidLowerRatio: string;
  upperPercent: number;
  midPercent: number;
  lowerPercent: number;
  impressionType: string;
  charmPoint: string;
}

export interface RadarMetrics {
  eyes: number;
  nose: number;
  mouth: number;
  contour: number;
  vibe: number;
}

export interface FeatureItem {
  tag: string;
  detail: string;
}

export interface FeatureBreakdown {
  eyeShape: FeatureItem;
  eyebrowsAndForehead: FeatureItem;
  noseLine: FeatureItem;
  mouthAndSmile: FeatureItem;
  jawAndProportion: FeatureItem;
  moodTemperature: FeatureItem;
}

export interface StylingGuide {
  hairAndGlasses: string;
  colorAndFashion: string;
  photoAngleTip: string;
}

export interface AttractivenessScore {
  score: number;
  tierLabel: string;
  symmetryAndBalance: number;
  featureClarity: number;
  impressionAppeal: number;
  summary: string;
}

export interface FaceAnalysisResult {
  hasFace: boolean;
  faceWarning?: string;
  overallVibeTitle: string;
  overallSummary: string;
  radarMetrics: RadarMetrics;
  proportionMetrics: ProportionMetrics;
  topMatch: TopLookalikeMatch;
  otherMatches: SecondaryLookalikeMatch[];
  animalLookalike: AnimalLookalike;
  featureBreakdown: FeatureBreakdown;
  stylingGuide: StylingGuide;
  attractivenessScore: AttractivenessScore;
}

export interface HistoryEntry {
  id: string;
  createdAt: string;
  thumbnailDataUrl: string;
  result: FaceAnalysisResult;
}
