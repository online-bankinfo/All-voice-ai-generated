import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from '@google/genai';
import {
  Sparkles,
  Volume2,
  Trash,
  Play,
  RotateCcw,
  Languages,
  ArrowRight,
  Download,
  AlertCircle,
  Activity,
  User,
  ExternalLink,
  Info
} from 'lucide-react';
import { VoiceProfile, SpokenRecord } from './types';
import { GemniVoices, VoiceSelector } from './components/VoiceSelector';
import { PresetLibrary } from './components/PresetLibrary';
import { SpokenHistory } from './components/SpokenHistory';
import { AudioWaveform } from './components/AudioWaveform';
import { decodeGeminiAudio, downloadBase64Audio } from './audioUtils';

// Define Global interface for AIStudio to allow adding keys in preview
declare global {
  interface AIStudio {
    openSelectKey: () => Promise<void>;
  }
  interface Window {
    aistudio?: AIStudio;
  }
}

// Global Consts
const DEFAULT_BANGLA_TEXT = 'আসসালামু আলাইকুম! আপনি কি আপনার পণ্য বা ব্যবসার বিক্রির জন্য চমৎকার বিজ্ঞাপন ও প্রমোশনাল ভিডিও তৈরি করতে চান? আমাদের অতি মিষ্টি নারী কণ্ঠ (পাক) বা আকর্ষণীয় প্রফেশনাল পুরুষ কণ্ঠে অসাধারণ ও স্পষ্ট ফেসবুক মার্কেটিং ভয়েস জেনারেট করুন। যেকোনো লেখা লিখে নিচের স্টাইল নির্বাচন করুন এবং "বাংলায় শুনুন" বাটনে ক্লিক করুন!';

const speechToneMetadata: Record<string, { label: string; descriptionBg: string; emoji: string }> = {
  sweet_marketing: {
    label: "মধুর ও হাসিখুশি (Sweet Ad)",
    descriptionBg: "ফেসবুক ও সোশ্যাল মিডিয়া ভিডিও বিজ্ঞাপনের জন্য দারুণ মিষ্টি ও হাসিমুখের কণ্ঠ",
    emoji: "💝"
  },
  high_energy: {
    label: "উত্তেজনাপূর্ণ ও অফার (Promo Speaker)",
    descriptionBg: "বিশেষ মেগা সেল, ধামাকা অফার বা রেডিও প্রমো বিজ্ঞাপনের আকর্ষক কণ্ঠ",
    emoji: "🔥"
  },
  professional_steady: {
    label: "স্পষ্ট ও প্রফেশনাল (Review Video)",
    descriptionBg: "প্রোডাক্টের বিবরণ, রিভিউ ভিডিও বা বিশ্বস্ত উপস্থাপনার জন্য সাবলীল কর্পোরেট কণ্ঠ",
    emoji: "🎙️"
  },
  plain_reading: {
    label: "স্বাভাবিক বাক্যপাঠ (Standard)",
    descriptionBg: "সহজ ও সাধারণ গতিতে যেকোনো বই বা বড় আর্টিকেল রিডিং শুনুন",
    emoji: "🗣️"
  }
};

const App = () => {
  // App states
  const [inputText, setInputText] = useState<string>(DEFAULT_BANGLA_TEXT);
  const [selectedVoice, setSelectedVoice] = useState<VoiceProfile>(GemniVoices[0]);
  const [speed, setSpeed] = useState<number>(1.0);
  const [speechTone, setSpeechTone] = useState<string>('sweet_marketing');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState<string | null>(null);
  const [history, setHistory] = useState<SpokenRecord[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Translation/Generation helper states
  const [translateInput, setTranslateInput] = useState<string>('');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isBeautifying, setIsBeautifying] = useState<boolean>(false);

  // Audio refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const analyserNodeRef = useRef<AnalyserNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const playbackStartTimeRef = useRef<number>(0);
  const playbackOffsetRef = useRef<number>(0);

  // Load history from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('bangla_tts_history');
      if (stored) {
        setHistory(JSON.parse(stored));
      }
    } catch (e) {
      console.error('Failed to parse state from localStorage:', e);
    }
  }, []);

  // Save history to localStorage on change
  const saveHistory = (newHistory: SpokenRecord[]) => {
    setHistory(newHistory);
    try {
      // Strip out the heavy audioBase64 field to avoid exceeding 5MB quota limit in physical local storage
      const sanitizedHistory = newHistory.map(record => ({
        ...record,
        audioBase64: '' // Keep field so type structure remains valid, but empty out bulky string
      }));
      localStorage.setItem('bangla_tts_history', JSON.stringify(sanitizedHistory));
    } catch (e) {
      console.error('Failed to write history in localStorage:', e);
    }
  };

  // Get API key
  const getApiKey = (): string => {
    return process.env.GEMINI_API_KEY || process.env.API_KEY || '';
  };

  // Helper: setup audio context
  const getAudioContext = (): AudioContext => {
    if (!audioCtxRef.current) {
      // Create with compatible audio configurations
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 24000
      });
    }
    return audioCtxRef.current;
  };

  // Stop active playback
  const stopPlayback = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {
        // Suppress errors if source already stopped
      }
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
    setCurrentlyPlayingId(null);
  };

  // Play audio buffer with customized speed and analyser feedback
  const playAudioBuffer = (buffer: AudioBuffer, recordId: string | null = null) => {
    stopPlayback();
    
    const audioCtx = getAudioContext();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    // Set up real-time Analyser for Audio Waveform
    if (!analyserNodeRef.current) {
      analyserNodeRef.current = audioCtx.createAnalyser();
    }
    const analyser = analyserNodeRef.current;

    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    
    // Set customized speed multiplier here ("fast super")
    source.playbackRate.setValueAtTime(speed, audioCtx.currentTime);
    
    // Wire node to destination with Analyser in-between
    source.connect(analyser);
    analyser.connect(audioCtx.destination);

    source.onended = () => {
      // Only toggle state off if this was the current active playback node
      if (sourceNodeRef.current === source) {
        setIsPlaying(false);
        setCurrentlyPlayingId(null);
      }
    };

    sourceNodeRef.current = source;
    audioBufferRef.current = buffer;
    setIsPlaying(true);
    setCurrentlyPlayingId(recordId);
    
    playbackStartTimeRef.current = audioCtx.currentTime;
    playbackOffsetRef.current = 0;
    
    source.start(0);
  };

  // Synthesize Bangla speech request through Gemini Text-to-Speech
  const handleSpeak = async () => {
    if (!inputText.trim()) {
      setErrorMsg('অনুগ্রহ করে টেক্সট বক্সে কিছু বাংলা লিখুন!');
      return;
    }

    setErrorMsg(null);
    stopPlayback();
    setIsGenerating(true);

    const apiKey = getApiKey();
    if (!apiKey) {
      setErrorMsg('Gemini API কী পাওয়া যায়নি। অনুগ্রহ করে Settings বা Secrets প্যানেলে আপনার API কী যুক্ত করুন।');
      setIsGenerating(false);
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      
      // Request synthesis with Modality.AUDIO from gemini-3.1-flash-tts-preview
      // We send pure, clean input speech text without any English prefixes to guarantee flawless native pronunciation
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-tts-preview',
        contents: [{ parts: [{ text: inputText }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice.id },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('মডেল থেকে ভয়েস ডাটা পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন বা অন্য কন্ঠ নির্বাচন করুন।');
      }

      // Initialize audio state
      const audioCtx = getAudioContext();
      const decodedBuffer = await decodeGeminiAudio(audioCtx, base64Audio, 24000);

      // Create a history record to store locally
      const formatTimestamp = () => {
        const d = new Date();
        return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')} (${d.toLocaleDateString('bn-BD')})`;
      };

      const newRecord: SpokenRecord = {
        id: 'rec_' + Date.now(),
        text: inputText.substring(0, 150) + (inputText.length > 150 ? '...' : ''),
        voiceName: selectedVoice.name.split(" ")[0],
        voiceId: selectedVoice.id,
        speed: speed,
        timestamp: formatTimestamp(),
        audioBase64: base64Audio
      };

      // Play buffer immediately
      playAudioBuffer(decodedBuffer, newRecord.id);

      // Append to local storage history
      saveHistory([newRecord, ...history.slice(0, 9)]);

    } catch (e: any) {
      console.error('Synthesis failed:', e);
      setErrorMsg(e?.message || 'ভয়েস জেনারেট করার সময় সমস্যা হয়েছে। আপনার ইন্টানেট কানেকশন বা এপিআই কী পরীক্ষা করুন।');
    } finally {
      setIsGenerating(false);
    }
  };

  // Replay a saved track offline from local history (regenerates on the fly if cleared for quota limits)
  const handleReplayRecord = async (record: SpokenRecord) => {
    if (currentlyPlayingId === record.id && isPlaying) {
      stopPlayback();
      return;
    }

    setErrorMsg(null);
    let base64Audio = record.audioBase64;

    // If audio is empty (cleared dynamically to defend localStorage limit), retrieve it from Gemini on-demand!
    if (!base64Audio) {
      setCurrentlyPlayingId(record.id);
      setIsPlaying(true);
      const apiKey = getApiKey();
      if (!apiKey) {
        setErrorMsg('অন-ডিমান্ড অডিও পুনরায় জেনারেট করার জন্য Gemini API কী পাওয়া যায়নি।');
        setCurrentlyPlayingId(null);
        setIsPlaying(false);
        return;
      }
      try {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-tts-preview',
          contents: [{ parts: [{ text: record.text }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: record.voiceId },
              },
            },
          },
        });

        const generatedData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!generatedData) {
          throw new Error('মডেল থেকে ভয়েস ডাটা পাওয়া যায়নি।');
        }
        base64Audio = generatedData;

        // Keep it strictly cached inside React state memory for immediate subsequent clicks
        setHistory(prev => prev.map(item => item.id === record.id ? { ...item, audioBase64: generatedData } : item));
      } catch (e: any) {
        console.error('Dynamic recovery failed:', e);
        setErrorMsg('রিয়েল-টাইমে ভয়েস রিকভারি করতে ব্যর্থ হয়েছে: ' + (e?.message || 'সংযোগ জটিলতা'));
        setCurrentlyPlayingId(null);
        setIsPlaying(false);
        return;
      }
    }

    try {
      const audioCtx = getAudioContext();
      const decodedBuffer = await decodeGeminiAudio(audioCtx, base64Audio, 24000);
      
      // Keep track of speed and override during playback
      const originalSpeed = speed;
      setSpeed(record.speed);
      playAudioBuffer(decodedBuffer, record.id);
    } catch (e) {
      console.error('Replay failed:', e);
      setErrorMsg('সংরক্ষিত অডিওটি প্লে করতে ব্যর্থ হয়েছে।');
    }
  };

  // Download support for history records (includes on-demand regeneration if missing!)
  const handleDownloadRecord = async (record: SpokenRecord) => {
    setErrorMsg(null);
    let base64Audio = record.audioBase64;

    if (!base64Audio) {
      setIsGenerating(true);
      const apiKey = getApiKey();
      if (!apiKey) {
        setErrorMsg('ডাউনলোড অডিও পুনরায় জেনারেট করার জন্য Gemini API কী পাওয়া যায়নি।');
        setIsGenerating(false);
        return;
      }
      try {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-tts-preview',
          contents: [{ parts: [{ text: record.text }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: record.voiceId },
              },
            },
          },
        });

        const generatedData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!generatedData) {
          throw new Error('মডেল থেকে ভয়েস ডাটা পাওয়া যায়নি।');
        }
        base64Audio = generatedData;
        
        // Save in state memory cache
        setHistory(prev => prev.map(item => item.id === record.id ? { ...item, audioBase64: generatedData } : item));
      } catch (e: any) {
        console.error('On-demand download recovery failed:', e);
        setErrorMsg('অডিও ডাব করতে ব্যর্থ হয়েছে: ' + (e?.message || 'কানেকশন এরর'));
        setIsGenerating(false);
        return;
      } finally {
        setIsGenerating(false);
      }
    }

    try {
      downloadBase64Audio(base64Audio, `speech-${record.id}.wav`);
    } catch (e) {
      console.error('Download trigger failed:', e);
      setErrorMsg('ফাইলটি ডাউনলোড করতে ব্যর্থ হয়েছে।');
    }
  };

  // Optimizes and humanizes drafting text to create flawless, high-converting copy with human pauses
  const handleBeautifyText = async () => {
    if (!inputText.trim()) {
      setErrorMsg('হিউম্যানাইজ ও স্ক্রিপ্ট রূপান্তর করার জন্য টেক্সট বক্সে কিছু বাংলা লিখুন!');
      return;
    }

    setErrorMsg(null);
    setIsBeautifying(true);
    const apiKey = getApiKey();

    if (!apiKey) {
      setErrorMsg('Gemini API কী পাওয়া যায়নি। অনুগ্রহ করে Settings বা Secrets প্যানেলে আপনার API কী যুক্ত করুন।');
      setIsBeautifying(false);
      return;
    }

    let marketingStyleGuide = '';
    if (speechTone === 'sweet_marketing') {
      marketingStyleGuide = `
      - Tone: Exceptionally sweet, warm, friendly, polite, smiling, welcoming, and deeply compassionate native Bengali voice-over artist/spokesperson.
      - Objective: Rewrite the draft into extremely persuasive, smooth, and high-converting marketing copywriting that builds immediate customer trust. Standard dialect (চলিত ভাষা) only.
      - Vocabulary: Use engaging, trust-building, and customer-loving words (e.g., 'প্রিয় গ্রাহক', 'ভারী চমৎকার', 'নিশ্চিন্তে', 'আপনার সুবিধার্থে', 'মনের মতো', 'অসাধারণ').
      - Breath & Cadence: Strategically place commas (,), full stops (।), and exclamation marks (!) where a human narrator would naturally pause to breathe or stress an emotional point. This teaches the Text-to-Speech system to pace itself and speak with beautiful rise-and-fall cadence.
      `;
    } else if (speechTone === 'high_energy') {
      marketingStyleGuide = `
      - Tone: Upbeat, highly enthusiastic, commanding, fast-paced, and energetic radio promo/megasale speaker.
      - Objective: Make the script sound like an urgent clearance sale announcement, festive discount campaign, or limited time megadeal that grabs attention immediately.
      - Vocabulary: Short, punchy, action-oriented, and high-impact phrases (e.g., 'স্পেশাল ধামাকা অফার!', 'দারুণ সুযোগ!', 'মিস করলেই পস্তাবেন!').
      - Breath & Cadence: Short rhythmic sentences separated by exclamation marks and commas for high-impact staccato delivery.
      `;
    } else if (speechTone === 'professional_steady') {
      marketingStyleGuide = `
      - Tone: Highly articulate, sophisticated, logical, experienced corporate spokesperson, or detailed brand Reviewer.
      - Objective: Formulate a highly informative, rational, expert review or detailed product explanation. Establishes deep intellectual trust and clear authoritative branding.
      - Vocabulary: Accurate, formal, respectful, and highly professional vocabulary.
      - Breath & Cadence: Regular, steady structures, with complete characters and distinct syllables, using commas and full stops to enforce a smooth, professional, and convincing presentation.
      `;
    } else {
      marketingStyleGuide = `
      - Tone: Clean, standard, calming, and highly natural native Bengali storybook/narrator reading style.
      - Objective: Deliver readable, standard colloquial text that sounds friendly and smooth.
      `;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are a legendary Bengali advertising copywriter, voiceover director, and Facebook digital marketing expert.
Please transform the input draft text into masterfully written, highly-converting, extremely professional, and warm spoken-style Bengali advertising copy based on these rules:
${marketingStyleGuide}

CRITICAL INSTRUCTIONS:
1. Return ONLY the refined Bengali text output. Do NOT include any English translations, note prefixes, greeting explanations, bracketed guidelines, or surrounding quotes.
2. Ensure standard, grammatically correct, and pure modern Bengali language (চলিত ভাষা).
3. Do not change the fundamental truth or product identity of the user's content, but elevate the persuasion, emotional trust, and human breathing/tempo structures to the absolute limit.
4. Keep the output fully in standard Bengali charset.

Draft script to optimize:
${inputText}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
      });

      if (response.text) {
        setInputText(response.text.trim());
      }
    } catch (e: any) {
      console.error('Humanization failed:', e);
      setErrorMsg('স্ক্রিপ্ট হিউম্যানাইজ করার সময় সমস্যা হয়েছে: ' + (e?.message || 'সংযোগ বিভ্রাট'));
    } finally {
      setIsBeautifying(false);
    }
  };

  // Convert English input to natural Bengali speech text
  const handleTranslate = async () => {
    if (!translateInput.trim()) {
      setErrorMsg('অনুবাদ করার জন্য ইংরেজি টেক্সট লিখুন!');
      return;
    }

    setErrorMsg(null);
    setIsTranslating(true);
    const apiKey = getApiKey();

    if (!apiKey) {
      setErrorMsg('Gemini API কী পাওয়া যায়নি।');
      setIsTranslating(false);
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are a native Bengali translator. Translate the following English text into native, natural-sounding, and beautifully spoken Bengali (বাংলা). Return ONLY the translated Bengali text, without any English translation, brackets, introduction, or markers.

English Text: ${translateInput}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
      });

      if (response.text) {
        setInputText(response.text.trim());
        setTranslateInput('');
        // Smooth scroll to speech container
        document.getElementById('speech-input-section')?.scrollIntoView({ behavior: 'smooth' });
      }
    } catch (e) {
      console.error('Translation failed:', e);
      setErrorMsg('অনুবাদ করার সময় কোনো সমস্যা হয়েছে।');
    } finally {
      setIsTranslating(false);
    }
  };

  // History delete helpers
  const handleDeleteRecord = (id: string) => {
    if (currentlyPlayingId === id) stopPlayback();
    saveHistory(history.filter(item => item.id !== id));
  };

  const handleClearAllHistory = () => {
    stopPlayback();
    saveHistory([]);
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-x-hidden p-4 md:p-6 pb-24">
      {/* Dynamic Ambient Blur Backgrounds */}
      <div className="absolute top-10 left-10 w-96 h-96 rounded-full ambient-blob-1 pointer-events-none" />
      <div className="absolute bottom-20 right-2 w-96 h-96 rounded-full ambient-blob-2 pointer-events-none" />

      {/* Main Container */}
      <main className="relative z-10 w-full max-w-7xl mx-auto space-y-6">
        
        {/* Navigation Headboard */}
        <header className="flex flex-col md:flex-row items-center justify-between gap-4 border-b border-slate-900 pb-5 bg-slate-950/20 p-4 rounded-2xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-500 to-blue-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <Volume2 className="w-6 h-6 text-slate-100 animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                <span>বাংলা টেক্সট-টু-স্পিচ রিডার</span>
                <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20">
                  GEMINI SPEECH PRO
                </span>
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                উন্নত এআই প্রযুক্তির মাধ্যমে সুন্দর পুরুষ ও নারী কণ্ঠে এবং অতি দ্রুত বা স্বাভাবিক গতিতে বাক্য পাঠ করুন
              </p>
            </div>
          </div>
          
          {/* Support links/APIs info */}
          <div className="flex items-center gap-3 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
            <span className="w-2 h-2 rounded-full bg-teal-500 animate-ping" />
            <span className="text-xs font-medium text-slate-300 font-mono">
              Mode: gemini-3.1-flash-tts-preview
            </span>
          </div>
        </header>

        {/* Global Error Banner */}
        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 p-3.5 rounded-xl text-red-300 text-xs font-medium flex items-center gap-3 animate-headShake">
            <AlertCircle className="w-4.5 h-4.5 text-red-400 flex-shrink-0" />
            <div className="flex-1">
              <span className="font-bold">ত্রুটি (Error):</span> {errorMsg}
            </div>
            <button 
              onClick={() => setErrorMsg(null)}
              className="text-red-400 hover:text-red-200 font-bold px-1.5 py-0.5 hover:bg-red-950/30 rounded"
              type="button"
            >
              বন্ধ করুন
            </button>
          </div>
        )}

        {/* Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT: Translation, Core Input, Player Controls (8 columns) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* 1. Translator Box */}
            <section className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800/80 backdrop-blur-sm space-y-4">
              <div className="flex items-center gap-2">
                <Languages className="w-4.5 h-4.5 text-blue-400" />
                <h2 className="text-sm font-bold text-slate-200">
                  ইংরেজি থেকে বাংলা অনুবাদ বলুন (Translate English to Beautiful Bangla First)
                </h2>
              </div>
              
              <div className="relative">
                <textarea
                  value={translateInput}
                  onChange={(e) => setTranslateInput(e.target.value)}
                  placeholder="Type or paste English text here... (e.g. 'Hello everyone, hope you are doing outstanding today!')"
                  rows={2}
                  className="w-full bg-slate-950/60 border border-slate-800 focus:border-blue-500 rounded-xl p-3.5 pr-20 text-sm text-slate-200 placeholder-slate-500 hover:border-slate-800 transition-colors duration-200 resize-none outline-none font-mono"
                />
                
                <button
                  type="button"
                  onClick={handleTranslate}
                  disabled={isTranslating || !translateInput.trim()}
                  className="absolute right-3.5 bottom-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-1.5 px-3.5 rounded-lg text-xs flex items-center gap-1 hover:scale-[1.03] transition-all disabled:opacity-40 disabled:pointer-events-none shadow-md shadow-blue-950/30"
                >
                  {isTranslating ? (
                    <span>অনুবাদ হচ্ছে...</span>
                  ) : (
                    <>
                      <span>অনুবাদ করুন</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* 2. Core Synth Reader */}
            <section id="speech-input-section" className="bg-slate-900/50 p-5 rounded-2xl border border-slate-800 glow-teal shadow-xl space-y-4">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-ping" />
                  <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <span>বাংলা স্ক্রিপ্ট লিখুন বা এআই দিয়ে অপ্টিমাইজ করুন</span>
                  </h2>
                </div>
                
                {/* Gemini Humanize Tool */}
                <button
                  onClick={handleBeautifyText}
                  disabled={isBeautifying || !inputText.trim()}
                  type="button"
                  className="bg-purple-500/10 border border-purple-500/30 hover:border-purple-400/60 hover:bg-purple-500/20 text-purple-200 font-bold py-1.5 px-3 rounded-xl text-xs flex items-center gap-2 hover:scale-[1.02] transition-all disabled:opacity-40 cursor-pointer shadow-lg shadow-purple-950/40"
                  title="Make your raw draft sound exactly like a professional, sweet-voiced human narrator with marketing trust cues."
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-spin" />
                  <span>{isBeautifying ? 'স্ক্রিপ্ট হিউম্যানাইজ হচ্ছে...' : '🪄 এআই ভয়েস হিউম্যানাইজার ও স্ক্রিপ্ট ব্রেইন'}</span>
                </button>
              </div>

              {/* Added: Clear instructions on how to make synthesized speech sound 100% human-like */}
              <div className="bg-purple-950/20 border border-purple-900/40 p-3 rounded-xl flex items-start gap-2.5 text-xs text-purple-300">
                <Sparkles className="w-4.5 h-4.5 text-purple-400 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-purple-200">১০০% স্বাভাবিক মানুষের মতো ক্লিয়ার ও মিষ্ট গলা পেতে টিপস:</span> আপনার কাঁচা খসড়া লেখাটি লিখে ডানপাশের বেগুনি <span className="font-semibold text-white">"এআই ভয়েস হিউম্যানাইজার"</span> বাটনটিতে ক্লিক করুন। এটি আপনার পুরো লেখাকে একটি প্রফেশনাল বিজ্ঞাপনী কথোপকথনের মতো সাজিয়ে দেবে এবং যথোপযুক্ত স্থানে কমা, দাড়ি ও বিরামচিহ্ন যুক্ত করবে, যা ভয়েস জেনারেটরের রোবটিক ভাব দূর করে মানুষের মতো সুন্দর শ্বাস ও স্বাভাবিক কন্ঠস্বর ফিরিয়ে দেয়।
                </div>
              </div>

              {/* Speech Input Box */}
              <div className="relative">
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="টেক্সট বক্সে বাংলা তথ্য বা গল্প লিখুন..."
                  rows={4}
                  maxLength={1000}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-teal-500 rounded-xl p-4 text-slate-100 placeholder-slate-600 text-base leading-relaxed hover:border-slate-800 transition-colors resize-none outline-none font-sans"
                />
                
                {/* Clear and length limit elements */}
                <div className="absolute right-3.5 bottom-4 flex items-center gap-2.5">
                  <span className="text-[10px] font-mono text-slate-500">
                    {inputText.length}/1000 Characters
                  </span>
                  
                  {inputText && (
                    <button
                      type="button"
                      onClick={() => setInputText('')}
                      className="text-slate-500 hover:text-slate-300 p-1 hover:bg-slate-900 rounded-md transition-colors"
                    >
                      🗣️ মুছুন (Clear)
                    </button>
                  )}
                </div>
              </div>

              {/* Added: Marketing Tones & Expression Preset Selector */}
              <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-900/80 space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-900 pb-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
                      <span>মার্কেটিং এক্সপ্রেশন এবং কণ্ঠের সুরের ধরন (Voice Tone & Ad Emotion)</span>
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      ফেসবুক বিজ্ঞাপন, অফার বা পণ্যের প্রচারণার জন্য আপনার ভয়েস স্টাইল সিলেক্ট করুন
                    </p>
                  </div>
                  {/* Active Indicator Badge */}
                  <div className="text-[9px] font-mono font-bold bg-purple-500/10 text-purple-300 border border-purple-500/20 px-2 py-0.5 rounded uppercase">
                    Tone: {speechTone === 'sweet_marketing' ? 'Sweet Ad' : speechTone === 'high_energy' ? 'Promo Promo' : speechTone === 'professional_steady' ? 'Corporate' : 'Standard'}
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <button
                    onClick={() => setSpeechTone('sweet_marketing')}
                    type="button"
                    className={`p-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                      speechTone === 'sweet_marketing'
                        ? 'bg-teal-500/10 text-teal-300 border-teal-500/40 font-extrabold shadow-md shadow-teal-950/20 ring-1 ring-teal-500/20'
                        : 'bg-slate-900/40 text-slate-400 border-slate-800/80 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-sm mb-0.5">💝</span>
                    <span>মধুর ও হাসিখুশি</span>
                    <span className="text-[8px] opacity-65 font-medium mt-0.5">ফেসবুক বিজ্ঞাপন স্পেশাল</span>
                  </button>

                  <button
                    onClick={() => setSpeechTone('high_energy')}
                    type="button"
                    className={`p-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                      speechTone === 'high_energy'
                        ? 'bg-teal-500/10 text-teal-300 border-teal-500/40 font-extrabold shadow-md shadow-teal-950/20 ring-1 ring-teal-500/20'
                        : 'bg-slate-900/40 text-slate-400 border-slate-800/80 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-sm mb-0.5">🔥</span>
                    <span>উত্তেজনাপূর্ণ ও অফার</span>
                    <span className="text-[8px] opacity-65 font-medium mt-0.5">ডিসকাউন্ট প্রমোশন</span>
                  </button>

                  <button
                    onClick={() => setSpeechTone('professional_steady')}
                    type="button"
                    className={`p-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                      speechTone === 'professional_steady'
                        ? 'bg-teal-500/10 text-teal-300 border-teal-500/40 font-extrabold shadow-md shadow-teal-950/20 ring-1 ring-teal-500/20'
                        : 'bg-slate-900/40 text-slate-400 border-slate-800/80 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-sm mb-0.5">🎙️</span>
                    <span>স্পষ্ট ও কর্পোরেট</span>
                    <span className="text-[8px] opacity-65 font-medium mt-0.5">বিবরণ ও রিভিউ ভিডিও</span>
                  </button>

                  <button
                    onClick={() => setSpeechTone('plain_reading')}
                    type="button"
                    className={`p-2.5 rounded-lg text-xs font-semibold border flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                      speechTone === 'plain_reading'
                        ? 'bg-teal-500/10 text-teal-300 border-teal-500/40 font-extrabold shadow-md shadow-teal-950/20 ring-1 ring-teal-500/20'
                        : 'bg-slate-900/40 text-slate-400 border-slate-800/80 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-sm mb-0.5">🗣️</span>
                    <span>সাধারণ বাক্যপাঠ</span>
                    <span className="text-[8px] opacity-65 font-medium mt-0.5">স্বাভাবিক রিডিং স্টাইল</span>
                  </button>
                </div>
              </div>

              {/* Speech Output Speeds Panel ("fast super!") */}
              <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-900/80 space-y-3.5">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-teal-400" />
                      <span>বলার গতি সেট করুন (Playback Speed Controls)</span>
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      "Fast Super" গতির জন্য স্পিড ২.০x বা ২.৫x নির্বাচন করুন
                    </p>
                  </div>
                  
                  {/* Digital Meter display */}
                  <div className="bg-slate-900 border border-slate-800 font-mono text-xs text-teal-400 font-bold px-2.5 py-1 rounded">
                    CURRENT: {speed.toFixed(1)}x
                  </div>
                </div>

                {/* Speed buttons preset list */}
                <div className="grid grid-cols-4 gap-2">
                  <button
                    onClick={() => setSpeed(1.0)}
                    type="button"
                    className={`py-1.5 px-2 rounded-lg text-xs font-mono font-bold border transition-all ${
                      speed === 1.0
                        ? 'bg-teal-500 text-slate-950 border-teal-500 font-extrabold shadow'
                        : 'bg-slate-900 text-slate-400 border-slate-800/80 hover:bg-slate-800'
                    }`}
                  >
                    1.0x (স্বাভাবিক)
                  </button>
                  <button
                    onClick={() => setSpeed(1.5)}
                    type="button"
                    className={`py-1.5 px-2 rounded-lg text-xs font-mono font-bold border transition-all ${
                      speed === 1.5
                        ? 'bg-teal-500 text-slate-950 border-teal-500 font-extrabold shadow'
                        : 'bg-slate-900 text-slate-400 border-slate-800/80 hover:bg-slate-800'
                    }`}
                  >
                    1.5x (দ্রুত)
                  </button>
                  <button
                    onClick={() => setSpeed(2.0)}
                    type="button"
                    className={`py-1.5 px-2 rounded-lg text-xs font-mono font-bold border transition-all ${
                      speed === 2.0
                        ? 'bg-teal-500 text-slate-950 border-teal-500 font-extrabold shadow-md'
                        : 'bg-slate-900 text-slate-400 border-slate-800/80 hover:bg-slate-800'
                    }`}
                  >
                    2.0x (সুপার স্পিড)
                  </button>
                  <button
                    onClick={() => setSpeed(2.5)}
                    type="button"
                    className={`py-1.5 px-2 rounded-lg text-xs font-mono font-bold border transition-all ${
                      speed === 2.5
                        ? 'bg-gradient-to-r from-teal-500 to-amber-500 text-slate-950 border-amber-400 font-extrabold shadow-md animate-pulse'
                        : 'bg-slate-900 text-slate-400 border-slate-800/80 hover:bg-slate-800'
                    }`}
                    title="SUPER FAST SPEECH SPEED - CHOSEN VOICE READS RAPIDLY"
                  >
                    2.5x (ফাস্ট সুপার!)
                  </button>
                </div>

                {/* Slider bar for custom speeds */}
                <div className="flex items-center gap-3 pt-1">
                  <span className="text-[10px] text-slate-500 font-mono">0.5x</span>
                  <input
                    type="range"
                    min="0.5"
                    max="2.5"
                    step="0.1"
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="flex-1 accent-teal-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg outline-none"
                  />
                  <span className="text-[10px] text-slate-500 font-mono">2.5x</span>
                </div>
              </div>

              {/* Action Play Trigger Area */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                
                {/* SPEAK PLAY BUTTON */}
                <button
                  type="button"
                  onClick={handleSpeak}
                  disabled={isGenerating || !inputText.trim()}
                  className="flex-1 bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-400 hover:to-cyan-500 text-slate-950 font-bold py-3.5 px-5 rounded-xl transition-all duration-300 transform hover:scale-[1.015] active:scale-[0.99] flex items-center justify-center gap-2.5 disabled:opacity-45 disabled:pointer-events-none disabled:transform-none shadow-lg shadow-teal-500/20"
                >
                  {isGenerating ? (
                    <>
                      <div className="w-5 h-5 rounded-full border-2 border-slate-950 border-t-transparent animate-spin" />
                      <span className="font-extrabold">ভয়েস জেনারেট হচ্ছে... (Synthesizing Speech)</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-5.5 h-5.5 fill-current" />
                      <span className="font-extrabold text-base">বাংলায় শুনুন (Speak Bangla Aloud!)</span>
                    </>
                  )}
                </button>

                {/* STOP ACTIVE PLAYBACK BUTTON */}
                {isPlaying && (
                  <button
                    type="button"
                    onClick={stopPlayback}
                    className="py-3.5 px-5 rounded-xl bg-red-950/40 border border-red-500/30 hover:border-red-400 hover:bg-red-950/60 text-red-400 font-bold transition-all text-sm flex items-center justify-center gap-1.5 animate-pulse"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>বন্ধ করুন (Stop)</span>
                  </button>
                )}
              </div>
            </section>

            {/* 3. Audio Visualization Screen */}
            <AudioWaveform isPlaying={isPlaying} analyserNode={analyserNodeRef.current} />

            {/* 4. Categorized presets lists */}
            <PresetLibrary onSelectPreset={(val) => setInputText(val)} />
            
          </div>

          {/* RIGHT: Voice Personas Panel, Saved Tracks (4 columns) */}
          <div className="lg:col-span-12 space-y-6">
            
            {/* Voices Grid Selector (Full Width for clean bento distribution) */}
            <section className="bg-slate-900/30 p-5 rounded-2xl border border-slate-800 Backdrop-blur-sm">
              <VoiceSelector
                selectedVoiceId={selectedVoice.id}
                onSelectVoice={(voice) => setSelectedVoice(voice)}
              />
            </section>
            
            {/* History Grid (Full Width for easy timeline reading) */}
            <section className="bg-slate-900/30 p-5 rounded-2xl border border-slate-800/80 backdrop-blur-sm">
              <SpokenHistory
                history={history}
                onReplay={handleReplayRecord}
                onDownload={handleDownloadRecord}
                onDelete={handleDeleteRecord}
                onClearAll={handleClearAllHistory}
                currentlyPlayingId={currentlyPlayingId}
              />
            </section>

          </div>

        </div>

      </main>

      {/* Persistent Information footer bar */}
      <footer className="fixed bottom-0 left-0 right-0 bg-[#090A0D]/90 border-t border-slate-900 py-3 text-center text-xs text-slate-500 backdrop-blur-md z-40">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-slate-600" />
            <span>প্রস্তুতকৃত অ্যাপ্লিকেশন: Google Gemini TTS এপিআই দ্বারা চালিত অডিও সিস্টেম।</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] bg-slate-900 px-2 py-0.5 rounded border border-slate-800">HTML ID-enabled</span>
            <span>Local Standard Time: {new Date().toLocaleTimeString()}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  const root = createRoot(rootEl);
  root.render(<App />);
}
