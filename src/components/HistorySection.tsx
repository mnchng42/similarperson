import React from 'react';
import { Trash2 } from 'lucide-react';
import type { HistoryEntry } from '../types/analysis';

interface HistorySectionProps {
  entries: HistoryEntry[];
  onSelectEntry: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
}

export const HistorySection: React.FC<HistorySectionProps> = ({
  entries,
  onSelectEntry,
  onClearHistory,
}) => {
  return (
    <section id="recent" className="border-t border-[#E5E5E5] bg-[#FAFAFA]">
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#111111]">
              최근 분석 기록
            </h2>
            <p className="text-sm text-[#737373] mt-1">
              이 브라우저에만 임시 보관되는 최근 닮은꼴 기록입니다
            </p>
          </div>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#525252] bg-white border border-[#E5E5E5] rounded-lg hover:text-[#111111] hover:bg-[#F5F5F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>기록 비우기</span>
            </button>
          )}
        </div>

        {entries.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center">
            <p className="text-sm text-[#737373]">
              아직 저장된 분석 기록이 없습니다. 위 스튜디오에서 사진을 올리면 결과가 이곳에 차곡차곡 쌓입니다.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectEntry(entry)}
                className="group text-left rounded-2xl border border-[#E5E5E5] bg-white p-4 flex items-center gap-4 hover:border-[#111111] transition-colors cursor-pointer"
              >
                <div className="w-20 h-24 rounded-xl overflow-hidden bg-[#F5F5F5] shrink-0 border border-[#E5E5E5]">
                  <img
                    src={entry.thumbnailDataUrl}
                    alt={`${entry.result.topMatch.name} 닮은꼴 기록`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-mono tabular-nums text-[#737373]">
                    {entry.createdAt}
                  </p>
                  <p className="text-base font-bold text-[#111111] truncate group-hover:text-[#E11D48] transition-colors">
                    {entry.result.topMatch.name}
                  </p>
                  <p className="text-xs text-[#525252] truncate">
                    <span className="font-mono tabular-nums font-medium text-[#111111]">
                      {entry.result.topMatch.similarity}%
                    </span>
                    {' · '}
                    {entry.result.animalLookalike.animalName}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
