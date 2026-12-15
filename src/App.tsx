import { useEffect, useRef, useState } from 'react';
import { SecurityNoticeModal } from './components/SecurityNoticeModal';
import { PortraitStudio } from './components/PortraitStudio';
import { AnalysisReport } from './components/AnalysisReport';
import { HistorySection } from './components/HistorySection';
import type { FaceAnalysisResult, HistoryEntry } from './types/analysis';
import {
  cropFaceFromDataUrl,
  prepareImageFromFile,
  prepareImageFromVideo,
  type FaceBox,
  type PreparedImage,
} from './utils/image';

const API_BASE_URL = 'https://similarperson.onrender.com';
const HISTORY_STORAGE_KEY = 'facemirror_history_v1';
const MAX_HISTORY_ITEMS = 6;

function isValidVisualResult(result: unknown): result is FaceAnalysisResult {
  if (!result || typeof result !== 'object') return false;
  const r = result as FaceAnalysisResult;
  return Boolean(
    r.topMatch?.name &&
      typeof r.radarMetrics?.eyes === 'number' &&
      typeof r.proportionMetrics?.upperPercent === 'number' &&
      typeof r.featureBreakdown?.eyeShape === 'object' &&
      typeof r.animalLookalike?.primaryPercent === 'number' &&
      typeof r.attractivenessScore?.score === 'number'
  );
}

function loadStoredHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is HistoryEntry =>
        Boolean(entry?.id && entry?.thumbnailDataUrl && isValidVisualResult(entry?.result))
    );
  } catch {
    return [];
  }
}

function saveStoredHistory(entries: HistoryEntry[]) {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<FaceAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadStoredHistory());

  useEffect(() => {
    saveStoredHistory(history);
  }, [history]);

  const runAnalysis = async (image: PreparedImage) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const currentRequestId = ++requestIdRef.current;
    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      // 1단계: 얼굴 유무 빠른 확인 후 얼굴이 없으면 즉시 분석 취소
      const checkRes = await fetch(`${API_BASE_URL}/api/check-face`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
        }),
      });

      if (currentRequestId !== requestIdRef.current) return;

      let faceCropBase64: string | null = null;
      if (checkRes.ok) {
        const checkData = (await checkRes.json()) as {
          hasFace?: boolean;
          faceCount?: number;
          reason?: string;
          faceBox?: FaceBox;
        };
        if (currentRequestId !== requestIdRef.current) return;
        if (checkData.hasFace === false || (typeof checkData.faceCount === 'number' && checkData.faceCount >= 2)) {
          setPreviewUrl(null);
          setAnalysisResult(null);
          if (typeof checkData.faceCount === 'number' && checkData.faceCount >= 2) {
            setErrorMessage(
              checkData.reason ||
                '2명 이상이 나온 사진은 분석하지 않습니다. 한 사람만 나온 단독 사진을 올려주세요.'
            );
          } else {
            setErrorMessage(
              checkData.reason
                ? `얼굴이 확인되지 않아 분석이 취소되었습니다. (${checkData.reason})`
                : '사진에서 얼굴을 찾을 수 없어 분석이 취소되었습니다. 1인 인물 사진으로 다시 올려주세요.'
            );
          }
          return;
        }
        if (checkData.faceBox) {
          faceCropBase64 = await cropFaceFromDataUrl(image.dataUrl, checkData.faceBox);
          if (currentRequestId !== requestIdRef.current) return;
        }
      }

      // 2단계: 전체 닮은꼴 및 비율 정밀 분석
      const response = await fetch(`${API_BASE_URL}/api/analyze-face`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
          ...(faceCropBase64 ? { faceCropBase64 } : {}),
        }),
      });

      const responseText = await response.text();
      if (currentRequestId !== requestIdRef.current) return;

      let payload: Record<string, unknown> | null = null;
      try {
        payload = responseText ? (JSON.parse(responseText) as Record<string, unknown>) : null;
      } catch {
        payload = null;
      }

      if (!response.ok) {
        setAnalysisResult(null);
        setErrorMessage(
          (typeof payload?.error === 'string' && payload.error) ||
            `서버 응답 오류가 발생했습니다 (${response.status}). 잠시 후 다시 시도해 주세요.`
        );
        return;
      }

      if (!payload) {
        setAnalysisResult(null);
        setErrorMessage('분석 결과를 받지 못했습니다. 다시 시도해 주세요.');
        return;
      }

      const result = payload as unknown as FaceAnalysisResult;
      if (!result.hasFace) {
        setPreviewUrl(null);
        setAnalysisResult(null);
        setErrorMessage(
          result.faceWarning
            ? `얼굴이 확인되지 않아 분석이 취소되었습니다. (${result.faceWarning})`
            : '사진에서 뚜렷한 얼굴을 찾지 못해 분석이 취소되었습니다. 정면 또는 반측면이 잘 나온 사진으로 다시 시도해 주세요.'
        );
        return;
      }

      setAnalysisResult(result);

      const newEntry: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toLocaleDateString('ko-KR', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }),
        thumbnailDataUrl: image.thumbnailDataUrl,
        result,
      };

      setHistory((prev) => [newEntry, ...prev].slice(0, MAX_HISTORY_ITEMS));

      window.requestAnimationFrame(() => {
        document.getElementById('report')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err: unknown) {
      if (currentRequestId !== requestIdRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setAnalysisResult(null);
      setErrorMessage('네트워크 연결을 확인한 뒤 다시 시도해 주세요.');
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setIsAnalyzing(false);
      }
    }
  };

  const handleFileSelected = async (file: File) => {
    setErrorMessage(null);
    setAnalysisResult(null);
    try {
      const prepared = await prepareImageFromFile(file);
      setPreviewUrl(prepared.dataUrl);
      await runAnalysis(prepared);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '사진을 불러오는 중 문제가 발생했습니다.';
      setErrorMessage(message);
    }
  };

  const handleCameraCaptured = async (video: HTMLVideoElement) => {
    setErrorMessage(null);
    setAnalysisResult(null);
    try {
      const prepared = await prepareImageFromVideo(video);
      setPreviewUrl(prepared.dataUrl);
      await runAnalysis(prepared);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '카메라 촬영에 실패했습니다.';
      setErrorMessage(message);
    }
  };

  const handleCancelAnalysis = () => {
    abortControllerRef.current?.abort();
    requestIdRef.current += 1;
    setIsAnalyzing(false);
    setPreviewUrl(null);
    setAnalysisResult(null);
    setErrorMessage('분석이 취소되었습니다. 다른 사진을 올려주세요.');
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    requestIdRef.current += 1;
    setIsAnalyzing(false);
    setPreviewUrl(null);
    setAnalysisResult(null);
    setErrorMessage(null);
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectHistoryEntry = (entry: HistoryEntry) => {
    setErrorMessage(null);
    setPreviewUrl(entry.thumbnailDataUrl);
    setAnalysisResult(entry.result);
    window.requestAnimationFrame(() => {
      document.getElementById('report')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111111]">
      <SecurityNoticeModal
        isOpen={isSecurityModalOpen}
        onConfirm={() => setIsSecurityModalOpen(false)}
      />

      <main className="flex-1">
        <PortraitStudio
          fileInputRef={fileInputRef}
          previewUrl={previewUrl}
          cameraRequestCount={0}
          onFileSelected={handleFileSelected}
          onCameraCaptured={handleCameraCaptured}
          onReset={handleReset}
          onCancelAnalysis={handleCancelAnalysis}
          isAnalyzing={isAnalyzing}
          errorMessage={errorMessage}
        />

        {analysisResult && previewUrl && (
          <AnalysisReport
            result={analysisResult}
            previewUrl={previewUrl}
            onReset={handleReset}
          />
        )}

        <HistorySection
          entries={history}
          onSelectEntry={handleSelectHistoryEntry}
          onClearHistory={handleClearHistory}
        />
      </main>
    </div>
  );
}
