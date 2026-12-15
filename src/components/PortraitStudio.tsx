import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RotateCcw, Upload, X, AlertCircle } from 'lucide-react';

const ANALYSIS_STEPS = [
  '단독 인물 사진인지 확인하고 있습니다',
  '상·중·하안부 실제 비율을 측정하고 있습니다',
  '이목구비 형태와 닮은꼴 후보를 대조하고 있습니다',
  '닮은꼴 일치율과 리포트를 정리하고 있습니다',
];

interface PortraitStudioProps {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  previewUrl: string | null;
  cameraRequestCount: number;
  onFileSelected: (file: File) => void;
  onCameraCaptured: (video: HTMLVideoElement) => Promise<void>;
  onReset: () => void;
  onCancelAnalysis: () => void;
  isAnalyzing: boolean;
  errorMessage: string | null;
}

export const PortraitStudio: React.FC<PortraitStudioProps> = ({
  fileInputRef,
  previewUrl,
  cameraRequestCount,
  onFileSelected,
  onCameraCaptured,
  onReset,
  onCancelAnalysis,
  isAnalyzing,
  errorMessage,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!isAnalyzing) {
      setStepIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % ANALYSIS_STEPS.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isAnalyzing]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('이 브라우저에서는 카메라 촬영을 지원하지 않습니다. 파일 업로드를 이용해 주세요.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);

      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError('카메라 접근 권한이 거부되었거나 장치를 찾을 수 없습니다.');
    }
  };

  useEffect(() => {
    if (cameraRequestCount > 0) {
      void startCamera();
    }
  }, [cameraRequestCount]);

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      setCameraError('카메라 화면을 불러오는 중입니다. 1초 후 다시 촬영해 주세요.');
      return;
    }
    await onCameraCaptured(video);
    stopCamera();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalyzing) return;
    const file = e.dataTransfer.files?.[0];
    if (
      file &&
      (file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif|bmp|gif)$/i.test(file.name))
    ) {
      stopCamera();
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      stopCamera();
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <section id="studio" className="max-w-[1200px] mx-auto px-6 pt-10 pb-14 lg:pt-14 lg:pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-10 lg:gap-14">
        {/* Left column: Concise headline, short line, actions */}
        <div className="lg:col-span-5 flex flex-col justify-center gap-6">
          <div className="space-y-4">
            <h1
              className="text-[clamp(2.25rem,3.6vw,3.3rem)] font-bold leading-[1.18] tracking-tight text-[#111111]"
              style={{ textWrap: 'balance' }}
            >
              닮은 인물 찾기
            </h1>

            <p className="text-[15px] leading-[1.65] text-[#525252]">
              얼굴 사진을 올리면 닮은 인물과 얼굴 비율을 분석해 드립니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleInputChange}
              className="sr-only"
              aria-label="얼굴 사진 업로드"
            />
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => {
                stopCamera();
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#E11D48] rounded-lg hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              <span>사진 파일 선택</span>
            </button>

            <button
              type="button"
              disabled={isAnalyzing}
              onClick={isCameraOpen ? stopCamera : startCamera}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#111111] bg-white border border-[#E5E5E5] rounded-lg hover:bg-[#F5F5F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isCameraOpen ? <X className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              <span>{isCameraOpen ? '카메라 닫기' : '카메라로 촬영'}</span>
            </button>
          </div>
        </div>

        {/* Right column: Dominant Portrait Frame / Dropzone / Live Camera */}
        <div className="lg:col-span-7 flex flex-col">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isAnalyzing) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative flex-1 min-h-[400px] lg:min-h-[480px] rounded-2xl border transition-colors overflow-hidden bg-white flex flex-col justify-center ${
              isDragging
                ? 'border-[#E11D48] bg-[#FFF1F2]/40'
                : 'border-[#E5E5E5]'
            }`}
          >
            {isCameraOpen ? (
              <div className="relative w-full h-full min-h-[400px] lg:min-h-[480px] bg-[#111111] flex flex-col justify-between">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
                <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between gap-4">
                  <p className="text-xs text-white/90">
                    얼굴을 중앙에 맞추고 촬영해 주세요
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-4 py-2 text-xs font-medium text-white bg-white/15 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureFrame}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#E11D48] rounded-lg hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      촬영하고 분석하기
                    </button>
                  </div>
                </div>
              </div>
            ) : previewUrl ? (
              <div className="relative w-full h-full min-h-[400px] lg:min-h-[480px] bg-[#F5F5F5]">
                <img
                  src={previewUrl}
                  alt="업로드된 얼굴 사진 미리보기"
                  referrerPolicy="no-referrer"
                  className="w-full h-full max-h-[580px] object-cover"
                />

                {!isAnalyzing && (
                  <button
                    type="button"
                    onClick={onReset}
                    aria-label="사진 지우고 새로 고르기"
                    className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111111] bg-white/95 border border-[#E5E5E5] rounded-lg hover:bg-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>사진 바꾸기</span>
                  </button>
                )}

                {isAnalyzing && (
                  <div className="absolute inset-0 bg-[#111111]/65 backdrop-blur-[2px] flex flex-col items-center justify-center p-8 text-center">
                    <div className="w-10 h-10 border-2 border-white/30 border-t-white rounded-full animate-spin mb-5" />
                    <p className="text-base font-semibold text-white mb-1.5">
                      얼굴을 정밀 분석하고 있습니다
                    </p>
                    <p className="text-sm text-white/80 mb-6">
                      {ANALYSIS_STEPS[stepIndex]}
                    </p>
                    <button
                      type="button"
                      onClick={onCancelAnalysis}
                      className="px-4 py-2 text-xs font-medium text-white bg-white/15 border border-white/25 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      분석 취소
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className="w-full h-full min-h-[400px] lg:min-h-[480px] p-8 flex flex-col items-center justify-center text-center cursor-pointer group"
              >
                <div className="w-14 h-14 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-center mb-5 group-hover:border-[#111111] transition-colors">
                  <ImagePlus className="w-6 h-6 text-[#111111]" />
                </div>
                <p className="text-base font-semibold text-[#111111] mb-1.5">
                  사진을 끌어다 놓거나 클릭해 업로드하세요
                </p>
                <p className="text-xs text-[#737373]">JPG · PNG · WebP · 1인 단독 사진</p>
              </div>
            )}
          </div>

          {(errorMessage || cameraError) && (
            <div
              role="alert"
              className="mt-4 p-4 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] flex items-start gap-3 text-sm text-[#9F1239]"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="font-medium">{errorMessage || cameraError}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
