import React, { useState } from 'react';
import { Download, LayoutGrid, RotateCcw } from 'lucide-react';
import type { FaceAnalysisResult, FeatureBreakdown, RadarMetrics } from '../types/analysis';
import { exportResultCard } from '../utils/exportCard';

interface AnalysisReportProps {
  result: FaceAnalysisResult;
  previewUrl: string;
  onReset: () => void;
}

type FeatureKey = keyof FeatureBreakdown;

interface FeatureNodeMeta {
  key: FeatureKey;
  label: string;
  cx: number;
  cy: number;
}

const FEATURE_NODES: FeatureNodeMeta[] = [
  { key: 'eyebrowsAndForehead', label: '눈썹·이마', cx: 120, cy: 78 },
  { key: 'eyeShape', label: '눈매·눈빛', cx: 90, cy: 112 },
  { key: 'noseLine', label: '콧대·코끝', cx: 120, cy: 138 },
  { key: 'mouthAndSmile', label: '입매·미소', cx: 120, cy: 174 },
  { key: 'jawAndProportion', label: '얼굴형·턱선', cx: 168, cy: 170 },
  { key: 'moodTemperature', label: '분위기 온도', cx: 120, cy: 222 },
];

const SimilarityRing: React.FC<{ value: number }> = ({ value }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="#F0F0F0"
          strokeWidth="6"
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="#E11D48"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold font-mono tabular-nums text-[#111111]">
          {clamped}%
        </span>
        <span className="text-[10px] text-[#737373]">일치율</span>
      </div>
    </div>
  );
};

const LookalikeRadarChart: React.FC<{
  metrics: RadarMetrics;
  matchName: string;
}> = ({ metrics, matchName }) => {
  const axes: { key: keyof RadarMetrics; label: string; value: number }[] = [
    { key: 'eyes', label: '눈매 일치도', value: metrics.eyes },
    { key: 'nose', label: '콧대·코끝', value: metrics.nose },
    { key: 'mouth', label: '입매·표정', value: metrics.mouth },
    { key: 'contour', label: '얼굴형·윤곽', value: metrics.contour },
    { key: 'vibe', label: '전체 분위기', value: metrics.vibe },
  ];

  const center = 140;
  const maxRadius = 82;
  const levels = [0.25, 0.5, 0.75, 1];

  const getPoint = (index: number, ratio: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / axes.length;
    return {
      x: center + Math.cos(angle) * maxRadius * ratio,
      y: center + Math.sin(angle) * maxRadius * ratio,
    };
  };

  const dataPoints = axes.map((axis, idx) =>
    getPoint(idx, Math.max(0.2, Math.min(1, axis.value / 100)))
  );
  const polygonPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <svg
        viewBox="0 0 280 280"
        className="w-60 h-60 shrink-0"
        role="img"
        aria-label={`${matchName}님과의 5가지 부위별 닮은꼴 밸런스 차트`}
      >
        {levels.map((lv) => {
          const pts = axes
            .map((_, idx) => {
              const p = getPoint(idx, lv);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={lv}
              points={pts}
              fill="none"
              stroke="#E5E5E5"
              strokeWidth="1"
            />
          );
        })}

        {axes.map((_, idx) => {
          const end = getPoint(idx, 1);
          return (
            <line
              key={idx}
              x1={center}
              y1={center}
              x2={end.x}
              y2={end.y}
              stroke="#E5E5E5"
              strokeWidth="1"
            />
          );
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(225, 29, 72, 0.14)"
          stroke="#E11D48"
          strokeWidth="2"
        />

        {dataPoints.map((p, idx) => (
          <circle
            key={idx}
            cx={p.x}
            cy={p.y}
            r="4"
            fill="#E11D48"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
        ))}

        {axes.map((axis, idx) => {
          const labelPt = getPoint(idx, 1.27);
          return (
            <text
              key={axis.key}
              x={labelPt.x}
              y={labelPt.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[#404040] text-[11px] font-medium"
            >
              {axis.label}
            </text>
          );
        })}
      </svg>

      <div className="flex-1 w-full space-y-3">
        {axes.map((axis) => (
          <div key={axis.key} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#404040]">{axis.label}</span>
              <span className="font-mono tabular-nums font-semibold text-[#111111]">
                {axis.value}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#EFEFEF] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#E11D48]"
                style={{ width: `${Math.max(0, Math.min(100, axis.value))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AnalysisReport: React.FC<AnalysisReportProps> = ({
  result,
  previewUrl,
  onReset,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState<FeatureKey>('eyeShape');
  const [showAllFeatures, setShowAllFeatures] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await exportResultCard(previewUrl, result);
    } finally {
      setIsExporting(false);
    }
  };

  const activeNode =
    FEATURE_NODES.find((n) => n.key === selectedFeature) || FEATURE_NODES[0];
  const activeFeatureData = result.featureBreakdown[selectedFeature];

  return (
    <section
      id="report"
      aria-label="닮은꼴 분석 리포트"
      className="border-t border-[#E5E5E5] bg-white"
    >
      <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 space-y-16">
        {/* 1. Top Lookalike Hero with Circular Gauge */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-[#E5E5E5] bg-[#F5F5F5] aspect-[3/4]">
              <img
                src={previewUrl}
                alt="분석에 사용된 인물 사진"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between space-y-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#737373]">
                <span>가장 닮은 대표 인물</span>
                <span aria-hidden="true">·</span>
                <span>{result.topMatch.origin}</span>
                <span aria-hidden="true">·</span>
                <span>{result.topMatch.role}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-6">
                <div>
                  <h2 className="text-[clamp(2.25rem,4vw,3.4rem)] font-bold tracking-tight text-[#111111] leading-tight">
                    {result.topMatch.name}
                  </h2>
                  <p className="text-base font-semibold text-[#111111] mt-2">
                    {result.overallVibeTitle}
                  </p>
                </div>

                <SimilarityRing value={result.topMatch.similarity} />
              </div>

              <p className="text-[15px] leading-[1.7] text-[#404040]">
                {result.topMatch.sharedFeatures}
              </p>

              <p className="text-sm leading-[1.7] text-[#525252]">
                {result.overallSummary}
              </p>

              <div className="pt-1 text-xs font-medium text-[#737373]">
                {result.topMatch.vibeKeywords.join(' · ')}
              </div>
            </div>

            <div className="pt-6 border-t border-[#E5E5E5] flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExport}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111111] rounded-lg hover:bg-[#262626] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting ? '카드 만드는 중...' : '결과 카드 저장하기'}</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#111111] bg-[#FAFAFA] border border-[#E5E5E5] rounded-lg hover:bg-[#EFEFEF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>다른 사진으로 분석</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Visual Analytics Row: 5-Axis Radar Chart + 3-Zone Facial Proportions */}
        <div className="pt-12 border-t border-[#E5E5E5] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-6 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 sm:p-7 space-y-5">
            <div>
              <p className="text-xs text-[#737373] mb-1">부위별 닮은꼴 싱크로율</p>
              <h3 className="text-lg font-bold text-[#111111]">
                {result.topMatch.name}님과의 5가지 닮은꼴 밸런스
              </h3>
            </div>
            <LookalikeRadarChart
              metrics={result.radarMetrics}
              matchName={result.topMatch.name}
            />
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div>
              <p className="text-xs text-[#737373] mb-1">안면 비례 리포트</p>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold text-[#111111]">
                  상·중·하안부 비율과 얼굴형
                </h3>
                <span className="text-sm font-mono tabular-nums font-semibold text-[#E11D48]">
                  {result.proportionMetrics.upperMidLowerRatio}
                </span>
              </div>
            </div>

            {/* 3-Zone Proportion Visual Bar */}
            <div className="space-y-3">
              <div className="h-9 w-full rounded-xl overflow-hidden flex border border-[#E5E5E5] bg-white">
                <div
                  className="h-full bg-[#111111] text-white flex items-center justify-center text-xs font-mono tabular-nums"
                  style={{ width: `${result.proportionMetrics.upperPercent}%` }}
                >
                  상 {result.proportionMetrics.upperPercent}%
                </div>
                <div
                  className="h-full bg-[#E11D48] text-white flex items-center justify-center text-xs font-mono tabular-nums"
                  style={{ width: `${result.proportionMetrics.midPercent}%` }}
                >
                  중 {result.proportionMetrics.midPercent}%
                </div>
                <div
                  className="h-full bg-[#525252] text-white flex items-center justify-center text-xs font-mono tabular-nums"
                  style={{ width: `${result.proportionMetrics.lowerPercent}%` }}
                >
                  하 {result.proportionMetrics.lowerPercent}%
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#737373]">
                <span>이마·상안부</span>
                <span>눈·코 중안부</span>
                <span>입·턱 하안부</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5E5E5]">
              <div>
                <p className="text-xs text-[#737373] mb-1">얼굴형 & 인상 계열</p>
                <p className="text-sm font-bold text-[#111111]">
                  {result.proportionMetrics.faceShapeType} ·{' '}
                  {result.proportionMetrics.impressionType}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#737373] mb-1">가장 두드러진 특징</p>
                <p className="text-sm font-semibold text-[#111111]">
                  {result.proportionMetrics.charmPoint}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Cross Lookalikes with Visual Similarity Bars */}
        <div className="pt-12 border-t border-[#E5E5E5] space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h3 className="text-xl font-bold tracking-tight text-[#111111]">
              결이 겹치는 또 다른 닮은꼴
            </h3>
            <span className="text-xs text-[#737373]">
              부위별 싱크로율 비교
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {result.otherMatches.slice(0, 3).map((match, idx) => (
              <article
                key={`${match.name}-${idx}`}
                className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#737373]">
                    <span>
                      {match.category} · {match.role}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#111111]">
                      {match.similarity}%
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-[#E5E5E5] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E11D48]"
                      style={{ width: `${Math.max(0, Math.min(100, match.similarity))}%` }}
                    />
                  </div>

                  <div>
                    <h4 className="text-lg font-bold text-[#111111]">{match.name}</h4>
                    <p className="text-xs font-medium text-[#E11D48] mt-0.5">
                      닮은 부위 · {match.matchedPart}
                    </p>
                  </div>

                  <p className="text-sm leading-relaxed text-[#525252]">
                    {match.reason}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* 4. Interactive SVG Face Map + Animal Mix */}
        <div className="pt-12 border-t border-[#E5E5E5] space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold tracking-tight text-[#111111]">
                부위별 얼굴 맵 & 동물상 조합
              </h3>
              <p className="text-sm text-[#737373] mt-1">
                얼굴 그림의 포인트를 누르면 해당 부위의 인상 키워드와 특징을 바로 확인할 수 있습니다
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAllFeatures((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111111] bg-[#FAFAFA] border border-[#E5E5E5] rounded-lg hover:bg-[#EFEFEF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{showAllFeatures ? '인터랙티브 맵으로 보기' : '6개 부위 한눈에 보기'}</span>
            </button>
          </div>

          {!showAllFeatures ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Interactive SVG Face Landmark Map */}
              <div className="lg:col-span-5 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 flex flex-col items-center justify-center">
                <svg
                  viewBox="0 0 240 270"
                  className="w-full max-w-[260px] h-auto"
                  role="img"
                  aria-label="부위별 얼굴 특징 선택 맵"
                >
                  {/* Minimalist editorial face silhouette */}
                  <path
                    d="M120 34 C78 34 56 68 56 112 C56 164 76 204 120 218 C164 204 184 164 184 112 C184 68 162 34 120 34 Z"
                    fill="#FFFFFF"
                    stroke="#D4D4D4"
                    strokeWidth="1.5"
                  />
                  {/* Eyebrows */}
                  <path
                    d="M78 88 Q94 82 108 88 M132 88 Q146 82 162 88"
                    fill="none"
                    stroke="#A3A3A3"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  {/* Eyes */}
                  <path
                    d="M80 112 Q94 106 108 112 Q94 118 80 112 Z M132 112 Q146 106 160 112 Q146 118 132 112 Z"
                    fill="none"
                    stroke="#A3A3A3"
                    strokeWidth="1.3"
                  />
                  {/* Nose line */}
                  <path
                    d="M120 106 L120 142 Q120 148 114 148"
                    fill="none"
                    stroke="#A3A3A3"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                  {/* Mouth */}
                  <path
                    d="M100 174 Q120 182 140 174"
                    fill="none"
                    stroke="#A3A3A3"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />

                  {/* Clickable Landmark Nodes */}
                  {FEATURE_NODES.map((node) => {
                    const isActive = node.key === selectedFeature;
                    return (
                      <g
                        key={node.key}
                        role="button"
                        tabIndex={0}
                        aria-label={`${node.label} 특징 보기`}
                        onClick={() => setSelectedFeature(node.key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedFeature(node.key);
                          }
                        }}
                        className="cursor-pointer outline-none"
                      >
                        <circle
                          cx={node.cx}
                          cy={node.cy}
                          r={isActive ? 14 : 11}
                          fill={isActive ? '#E11D48' : '#111111'}
                          fillOpacity={isActive ? 0.16 : 0.06}
                        />
                        <circle
                          cx={node.cx}
                          cy={node.cy}
                          r={isActive ? 6 : 4.5}
                          fill={isActive ? '#E11D48' : '#525252'}
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                        />
                      </g>
                    );
                  })}
                </svg>

                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {FEATURE_NODES.map((node) => {
                    const active = node.key === selectedFeature;
                    return (
                      <button
                        key={node.key}
                        type="button"
                        onClick={() => setSelectedFeature(node.key)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#111111] text-white'
                            : 'bg-white border border-[#E5E5E5] text-[#525252] hover:text-[#111111]'
                        }`}
                      >
                        {node.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Selected Landmark Detail + Animal Mix Card */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-6">
                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-7 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <span className="text-xs font-medium text-[#737373]">
                      {activeNode.label} 분석
                    </span>
                    <span className="text-sm font-bold text-[#E11D48]">
                      {activeFeatureData.tag}
                    </span>
                  </div>
                  <p className="text-base leading-[1.75] text-[#111111]">
                    {activeFeatureData.detail}
                  </p>
                </div>

                {/* Animal Lookalike Mix Gauge */}
                <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-7 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#737373] mb-1">동물상 조합 비율</p>
                      <h4 className="text-xl font-bold text-[#111111]">
                        {result.animalLookalike.animalName}
                      </h4>
                    </div>
                    <span className="text-lg font-mono tabular-nums font-bold text-[#E11D48]">
                      {result.animalLookalike.similarity}%
                    </span>
                  </div>

                  <div className="h-7 w-full rounded-lg overflow-hidden flex border border-[#E5E5E5] bg-white">
                    <div
                      className="h-full bg-[#111111] text-white px-3 flex items-center justify-between text-xs font-medium"
                      style={{ width: `${result.animalLookalike.primaryPercent}%` }}
                    >
                      <span className="truncate">{result.animalLookalike.animalName}</span>
                      <span className="font-mono tabular-nums ml-2">
                        {result.animalLookalike.primaryPercent}%
                      </span>
                    </div>
                    <div
                      className="h-full bg-[#E5E5E5] text-[#111111] px-2.5 flex items-center justify-between text-xs font-medium"
                      style={{ width: `${result.animalLookalike.secondaryPercent}%` }}
                    >
                      <span className="truncate">
                        {result.animalLookalike.secondaryAnimalName}
                      </span>
                      <span className="font-mono tabular-nums ml-1">
                        {result.animalLookalike.secondaryPercent}%
                      </span>
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-[#111111]">
                    {result.animalLookalike.traitSummary}
                  </p>
                  <p className="text-sm leading-relaxed text-[#525252]">
                    {result.animalLookalike.description}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURE_NODES.map((node) => {
                const item = result.featureBreakdown[node.key];
                return (
                  <div
                    key={node.key}
                    className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#737373]">
                        {node.label}
                      </span>
                      <span className="text-xs font-bold text-[#E11D48]">
                        {item.tag}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#404040]">
                      {item.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Compact 3-Card Styling & Photogenic Guide */}
        <div className="pt-12 border-t border-[#E5E5E5] space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h3 className="text-xl font-bold tracking-tight text-[#111111]">
              맞춤 스타일링 & 포토 팁
            </h3>
            <span className="text-xs text-[#737373]">
              분위기 지표를 살리는 실전 스타일 제안
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
              <p className="text-xs font-medium text-[#737373]">01 · 헤어 & 안경</p>
              <p className="text-sm leading-relaxed text-[#404040]">
                {result.stylingGuide.hairAndGlasses}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
              <p className="text-xs font-medium text-[#737373]">02 · 컬러 & 스타일</p>
              <p className="text-sm leading-relaxed text-[#404040]">
                {result.stylingGuide.colorAndFashion}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
              <p className="text-xs font-medium text-[#737373]">03 · 잘 나오는 각도</p>
              <p className="text-sm leading-relaxed text-[#404040]">
                {result.stylingGuide.photoAngleTip}
              </p>
            </div>
          </div>
        </div>

        {/* 6. Objective Attractiveness Total Score (0~100) */}
        <div className="pt-12 border-t border-[#E5E5E5] space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold tracking-tight text-[#111111]">
                외모 객관화 종합 점수
              </h3>
              <p className="text-sm text-[#737373] mt-1">
                좌우 대칭, 이목구비 선명도, 전반적 인상 조화를 0점부터 100점 기준으로 평가한 결과입니다
              </p>
            </div>
            <span className="text-xs font-medium text-[#525252]">
              {result.attractivenessScore.tierLabel}
            </span>
          </div>

          <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold font-mono tabular-nums text-[#E11D48]">
                  {result.attractivenessScore.score}
                </span>
                <span className="text-lg font-mono tabular-nums text-[#737373]">
                  / 100점
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-[#E5E5E5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E11D48]"
                    style={{
                      width: `${Math.max(0, Math.min(100, result.attractivenessScore.score))}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#737373]">
                  <span>0</span>
                  <span>50</span>
                  <span>100</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#404040]">
                {result.attractivenessScore.summary}
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-2">
                <p className="text-xs text-[#737373]">대칭 · 비율 조화</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
                  {result.attractivenessScore.symmetryAndBalance}
                  <span className="text-xs font-normal text-[#737373] ml-1">점</span>
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#EFEFEF] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#111111]"
                    style={{ width: `${result.attractivenessScore.symmetryAndBalance}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-2">
                <p className="text-xs text-[#737373]">이목구비 선명도</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
                  {result.attractivenessScore.featureClarity}
                  <span className="text-xs font-normal text-[#737373] ml-1">점</span>
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#EFEFEF] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#111111]"
                    style={{ width: `${result.attractivenessScore.featureClarity}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-2">
                <p className="text-xs text-[#737373]">인상 · 분위기 호감</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
                  {result.attractivenessScore.impressionAppeal}
                  <span className="text-xs font-normal text-[#737373] ml-1">점</span>
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#EFEFEF] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#111111]"
                    style={{ width: `${result.attractivenessScore.impressionAppeal}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
