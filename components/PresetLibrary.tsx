import React, { useState } from 'react';
import { BanglaPresets } from '../presets';
import { PresetItem } from '../types';
import { MessageSquare, Radio, Feather, Zap, Sparkles } from 'lucide-react';

interface PresetLibraryProps {
  onSelectPreset: (text: string) => void;
}

export const PresetLibrary: React.FC<PresetLibraryProps> = ({ onSelectPreset }) => {
  const [activeTab, setActiveTab] = useState<string>('greetings');

  // Map category ID to Lucide icon
  const renderCategoryIcon = (id: string) => {
    switch (id) {
      case 'greetings':
        return <MessageSquare className="w-4 h-4" />;
      case 'news_weather':
        return <Radio className="w-4 h-4" />;
      case 'poetic':
        return <Feather className="w-4 h-4" />;
      case 'twisters':
        return <Zap className="w-4 h-4 w-4 text-amber-500 fill-amber-500/10 animate-pulse" />;
      default:
        return <Sparkles className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-3 bg-slate-900/40 p-4 rounded-xl border border-slate-800/80">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-teal-400" />
            <span>সহজ টেস্ট লাইব্রেরি (Quick-Click Test Library)</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            বাংলা কণ্ঠস্বর বা অস্বাভাবিক গতি ("Fast Super") পরীক্ষার জন্য নিচের যেকোনো একটি প্রিসেটে ক্লিক করুন
          </p>
        </div>
      </div>

      {/* Tabs list */}
      <div className="flex flex-wrap gap-1.5">
        {BanglaPresets.map((category) => {
          const isActive = category.id === activeTab;
          return (
            <button
              key={category.id}
              onClick={() => setActiveTab(category.id)}
              type="button"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 outline-none ${
                isActive
                  ? 'bg-teal-500/10 text-teal-300 border border-teal-500/30 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-800/40 border border-transparent'
              }`}
            >
              {renderCategoryIcon(category.id)}
              <span>{category.nameBg.split(" (")[0]}</span>
            </button>
          );
        })}
      </div>

      {/* Selected category presets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {BanglaPresets.find((cat) => cat.id === activeTab)?.items.map((preset: PresetItem) => (
          <button
            key={preset.id}
            onClick={() => onSelectPreset(preset.text)}
            type="button"
            className="group relative text-left p-3 rounded-xl bg-slate-950/40 hover:bg-slate-950/70 border border-slate-800/60 hover:border-slate-700/60 transition-all duration-300 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-bold text-slate-200 group-hover:text-teal-400 transition-colors">
                  {preset.label}
                </span>
                <span className="text-[9px] font-mono text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                  {preset.id.toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-2 line-clamp-3 leading-relaxed group-hover:text-slate-300 transition-colors">
                "{preset.text}"
              </p>
            </div>

            {/* Tag badges */}
            <div className="flex flex-wrap gap-1 mt-3">
              {preset.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="text-[9px] text-teal-400 bg-teal-505/20 px-1.5 py-0.5 rounded-md font-medium border border-teal-500/10"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
