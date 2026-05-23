export interface VoiceProfile {
  id: string;
  name: string;
  gender: 'male' | 'female';
  persona: string;
  descriptionBg: string;
  descriptionEn: string;
  accent: string;
}

export interface PresetItem {
  id: string;
  text: string;
  label: string;
  tags: string[];
}

export interface PresetCategory {
  id: string;
  nameBg: string;
  nameEn: string;
  icon: string;
  items: PresetItem[];
}

export interface SpokenRecord {
  id: string;
  text: string;
  voiceName: string;
  voiceId: string;
  speed: number;
  timestamp: string;
  audioBase64: string; // Stored to replay offline instantly
}
