import React, { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface SecurityNoticeModalProps {
  isOpen: boolean;
  onConfirm: () => void;
}

export const SecurityNoticeModal: React.FC<SecurityNoticeModalProps> = ({
  isOpen,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onConfirm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onConfirm]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111111]/55 backdrop-blur-xs"
      onClick={onConfirm}
    >
      <div
        className="relative w-full max-w-[480px] rounded-2xl border border-[#E5E5E5] bg-white p-6 sm:p-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#E11D48]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#737373]">페이스 미러 이용 안내</p>
              <h2
                id="security-modal-title"
                className="text-xl font-bold tracking-tight text-[#111111]"
              >
                사진 보안 및 처리 안내
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onConfirm}
            aria-label="보안 안내 창 닫기"
            className="p-2 -mr-2 -mt-2 text-[#737373] hover:text-[#111111] rounded-lg hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="divide-y divide-[#E5E5E5] border-y border-[#E5E5E5] text-sm">
          <div className="py-3.5 space-y-1">
            <p className="font-semibold text-[#111111]">01. 분석 전용 일회성 처리</p>
            <p className="text-xs leading-relaxed text-[#525252]">
              업로드하거나 카메라로 촬영한 사진은 오직 현재 화면의 닮은꼴 및 인상 분석
              결과를 생성하는 데에만 사용됩니다.
            </p>
          </div>

          <div className="py-3.5 space-y-1">
            <p className="font-semibold text-[#111111]">02. 서버 미저장 · 즉시 파기</p>
            <p className="text-xs leading-relaxed text-[#525252]">
              원본 이미지는 분석 응답이 완료되는 즉시 서버 메모리에서 소멸되며 별도
              데이터베이스 보관이나 AI 학습에 사용되지 않습니다.
            </p>
          </div>

          <div className="py-3.5 space-y-1">
            <p className="font-semibold text-[#111111]">03. 브라우저 내 기록 관리</p>
            <p className="text-xs leading-relaxed text-[#525252]">
              하단의 최근 분석 기록은 사용자의 현재 브라우저에만 임시 저장되며 언제든지
              직접 비우실 수 있습니다.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onConfirm}
            className="w-full sm:w-auto px-6 py-2.5 text-sm font-medium text-white bg-[#111111] rounded-lg hover:bg-[#262626] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            안내 확인하고 시작하기
          </button>
        </div>
      </div>
    </div>
  );
};
