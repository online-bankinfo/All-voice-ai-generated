import React from 'react';
import { SpokenRecord } from '../types';
import { Play, Download, Trash, RefreshCw, AudioLines, FileText } from 'lucide-react';
import { downloadBase64Audio } from '../audioUtils';

interface SpokenHistoryProps {
  history: SpokenRecord[];
  onReplay: (record: SpokenRecord) => void;
  onDownload: (record: SpokenRecord) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  currentlyPlayingId: string | null;
}

export const SpokenHistory: React.FC<SpokenHistoryProps> = ({
  history,
  onReplay,
  onDownload,
  onDelete,
  onClearAll,
  currentlyPlayingId,
}) => {
  if (history.length === 0) {
    return (
      <div className="bg-slate-900/10 border border-slate-900/60 p-6 rounded-xl text-center flex flex-col items-center justify-center space-y-2.5">
        <AudioLines className="w-8 h-8 text-slate-700 animate-pulse" />
        <p className="text-xs text-slate-500 font-medium font-sans">
          কোনো পূর্ববর্তী রেকর্ড নেই (No Recording History Yet)
        </p>
        <p className="text-[10px] text-slate-600 max-w-xs leading-normal">
          টেক্সট লিখে "প্লে করুন" বাটনে ক্লিক করলে আপনার অডিও জেনারেশনের ইতিহাস এখানে সংরক্ষিত হবে।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 bg-slate-900/30 p-4 rounded-xl border border-slate-800/80">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-1.5">
          <AudioLines className="w-4.5 h-4.5 text-teal-400 stroke-[2]" />
          <h3 className="text-sm font-semibold text-slate-200">
            সাম্প্রতিক ভয়েস রেকর্ড (Spoken History Library)
          </h3>
        </div>
        <button
          onClick={onClearAll}
          type="button"
          className="text-[10px] font-semibold text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 py-1 px-2 rounded-md hover:bg-red-950/20"
        >
          <Trash className="w-3 h-3" />
          <span>সব ইতিহাস মুছুন (Clear All)</span>
        </button>
      </div>

      <div className="max-h-60 overflow-y-auto pr-1 space-y-2.5">
        {history.map((record) => {
          const isPlaying = currentlyPlayingId === record.id;

          return (
            <div
              key={record.id}
              className={`p-3 rounded-lg border transition-all duration-300 flex items-center justify-between gap-4 ${
                isPlaying
                  ? 'bg-teal-950/20 border-teal-500/40 glow-teal'
                  : 'bg-slate-950/40 border-slate-900 hover:border-slate-800'
              }`}
            >
              <div className="space-y-1 min-w-0 flex-1">
                {/* Text string and icon */}
                <div className="flex items-start gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-500 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-slate-300 font-medium leading-relaxed line-clamp-2">
                    "{record.text}"
                  </p>
                </div>

                {/* Badges details */}
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-500 pt-1">
                  <span className="bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded text-teal-400">
                    🗣️ {record.voiceName}
                  </span>
                  <span className="bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded text-blue-400">
                    ⚡ {record.speed.toFixed(1)}x Speed
                  </span>
                  <span className="text-[9px] text-slate-600">
                    🕒 {record.timestamp}
                  </span>
                </div>
              </div>

              {/* Actions group */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Replay trigger */}
                <button
                  onClick={() => onReplay(record)}
                  type="button"
                  title="Replay Audio"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                    isPlaying
                      ? 'bg-teal-500 text-slate-950 animate-bounce'
                      : 'bg-slate-800 hover:bg-slate-700 text-teal-400'
                  }`}
                >
                  {isPlaying ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin duration-3000" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>

                {/* Instant WAV download */}
                <button
                  onClick={() => onDownload(record)}
                  type="button"
                  title="Download WAV File"
                  className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>

                {/* Single history record delete */}
                <button
                  onClick={() => onDelete(record.id)}
                  type="button"
                  title="Delete Record"
                  className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 hover:border-red-900/50 hover:bg-red-950/30 flex items-center justify-center text-slate-500 hover:text-red-400 transition-all"
                >
                  <Trash className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
