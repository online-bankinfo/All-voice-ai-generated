import React from 'react';
import { VoiceProfile } from '../types';
import { Check, Sparkles, Volume2, Mic } from 'lucide-react';

interface VoiceSelectorProps {
  selectedVoiceId: string;
  onSelectVoice: (voice: VoiceProfile) => void;
}

export const GemniVoices: VoiceProfile[] = [
  {
    id: 'Puck',
    name: 'পাক (Puck - মিষ্টি নারী কণ্ঠ)',
    gender: 'female',
    persona: 'ফেসবুক মার্কেটিং এর জন্য সেরা মধুর ও প্রাণবন্ত নারী কণ্ঠ (Recommended)',
    descriptionBg: 'এটি অত্যন্ত অমায়িক, মিষ্টি ও হাসিখুশি কণ্ঠ যা ফেসবুক ভিডিও এবং প্রোডাক্ট প্রমোশনে কাস্টমারদের আকর্ষণ করবে।',
    descriptionEn: 'Sweet, smiling, extremely warm and playful native sounding female voice. Ideal for capturing attention in Facebook campaigns.',
    accent: 'মিষ্টি ad নারী কণ্ঠ'
  },
  {
    id: 'Kore',
    name: 'কোরে (Kore - প্রিমিয়াম নারী কণ্ঠ)',
    gender: 'female',
    persona: 'শ্রুতিমধুর ও স্পষ্ট ধারাভাষ্য নারী কণ্ঠ (Clear Brand Spokesperson)',
    descriptionBg: 'ব্র্যান্ডের পরিচিতি, স্পষ্ট বিবরণ এবং গ্রাহক সেবার জন্য অত্যন্ত স্পষ্ট ও সাবলীল মিষ্টি কন্ঠস্বর।',
    descriptionEn: 'Bright, crisp, and exceptionally clear female narrator voice. Perfect for review videos and explainer ads.',
    accent: 'স্পষ্ট ব্র্যান্ড নারী কণ্ঠ'
  },
  {
    id: 'Zephyr',
    name: 'জেফির (Zephyr - স্মার্ট পুরুষ কণ্ঠ)',
    gender: 'male',
    persona: 'উষ্ণ, স্মার্ট এবং প্রফেশনাল পুরুষ কণ্ঠ (Warm Copywriter Male)',
    descriptionBg: 'প্রোডাক্ট রিভিউ, টেকনিক্যাল ভিডিও বা ফেসবুক মার্কেটিংয়ের জন্য সবচেয়ে জনপ্রিয় স্মার্ট ও আকর্ষণীয় পুরুষ কন্ঠ।',
    descriptionEn: 'Warm, empathetic, trustworthy and highly responsive professional male voice. Great for promotional stories.',
    accent: 'আকর্ষণীয় পুরুষ কণ্ঠ'
  },
  {
    id: 'Charon',
    name: 'ক্যারন (Charon - কর্পোরেট পুরুষ কণ্ঠ)',
    gender: 'male',
    persona: 'শান্ত, পরিশীলিত এবং স্ট্যান্ডার্ড পুরুষ কণ্ঠ (Calm & Informative)',
    descriptionBg: '정보চিত্র, টিউটোরিয়াল, সংবাদ বা স্ট্যান্ডার্ড তথ্য কাস্টমারদের মাঝে সুন্দরভাবে উপস্থাপনের উপযোগী শান্ত কন্ঠ।',
    descriptionEn: 'Calm, formal, highly intelligible male voice with premium corporate presentation style.',
    accent: 'তথ্যবহুল পুরুষ কণ্ঠ'
  },
  {
    id: 'Fenrir',
    name: 'ফেনরির (Fenrir - গম্ভীর পুরুষ কণ্ঠ)',
    gender: 'male',
    persona: 'গম্ভীর ও গম্ভীর ধারাভাষ্য পুরুষ কণ্ঠ (Deep Commander Voice)',
    descriptionBg: 'আকর্ষক সিনেমাটিক প্রমোশন, মেগা অফার এবং সিনেমার ট্রেইলারের উপযোগী ওজনে ও গভীরতায় পূর্ণ পুরুষ কণ্ঠ।',
    descriptionEn: 'Deep, rich, and authoritative male voice with dramatic and high-impact cinematic power.',
    accent: 'গম্ভীর সিনেমাটিক কণ্ঠ'
  }
];

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  selectedVoiceId,
  onSelectVoice,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
          <Mic className="w-4 h-4 text-teal-400" />
          <span>কণ্ঠস্বর নির্বাচন করুন (Select Voice Profile)</span>
        </h3>
        <span className="text-[11px] font-mono text-slate-500 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
          5 Voices Available
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {GemniVoices.map((voice) => {
          const isSelected = voice.id === selectedVoiceId;
          const isMale = voice.gender === 'male';

          return (
            <button
              key={voice.id}
              onClick={() => onSelectVoice(voice)}
              type="button"
              className={`relative text-left flex flex-col justify-between p-3 rounded-xl border transition-all duration-300 group outline-none focus:ring-1 focus:ring-teal-500/50 ${
                isSelected
                  ? 'bg-gradient-to-br from-teal-950/40 to-slate-900/60 border-teal-500/80 glow-teal shadow-lg shadow-teal-950/20'
                  : 'bg-slate-900/50 border-slate-800/80 hover:bg-slate-900 hover:border-slate-700/60'
              }`}
            >
              {/* Voice Tag Indicator */}
              <div className="flex items-center justify-between w-full gap-2">
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    isMale
                      ? 'bg-blue-900/40 text-blue-300 border border-blue-800/40'
                      : 'bg-pink-900/40 text-pink-300 border border-pink-800/40'
                  }`}
                >
                  {voice.accent}
                </span>

                {isSelected ? (
                  <span className="w-5 h-5 rounded-full bg-teal-500 flex items-center justify-center text-slate-900 scale-100 transition-transform duration-300">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                ) : (
                  <span className="w-5 h-5 rounded-full border border-slate-700 bg-slate-950 flex items-center justify-center text-slate-400 opacity-50 group-hover:opacity-100 transition-opacity">
                    <Volume2 className="w-3 h-3" />
                  </span>
                )}
              </div>

              {/* Persona details */}
              <div className="mt-2.5">
                <div className="font-bold text-slate-100 flex items-center gap-1.5 leading-tight group-hover:text-teal-400 transition-colors">
                  {voice.name}
                  {voice.id === 'Zephyr' && (
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse fill-amber-450" />
                  )}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-0.5 leading-snug">
                  {voice.persona}
                </div>
              </div>

              {/* Small bio in Bengali */}
              <p className="text-[11px] text-slate-500 mt-2 border-t border-slate-800/80 pt-1.5 leading-normal group-hover:text-slate-400 transition-colors">
                {voice.descriptionBg}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
