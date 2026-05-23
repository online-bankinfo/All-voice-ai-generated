/**
 * Audio Utilities for Gemini TTS
 * Handles PCM/WAV Decoding & Audio Context Management
 */

/**
 * Decodes a base64 encoded audio string from Gemini TTS.
 * This function first attempts to decode the data natively (supporting standard RIFF/WAV containers),
 * and falls back to decoding raw header-less 16-bit PCM at 24000Hz.
 */
export async function decodeGeminiAudio(
  audioCtx: AudioContext,
  base64Data: string,
  sampleRate = 24000
): Promise<AudioBuffer> {
  const binaryString = window.atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  // 1. Try browser-native decoding (in case it yields a valid WAV/MP3 container)
  try {
    // Clone buffer for native decode
    const nativeBuffer = bytes.buffer.slice(0);
    const decoded = await audioCtx.decodeAudioData(nativeBuffer);
    if (decoded) return decoded;
  } catch (err) {
    console.log(
      'Native container decoding failed. Falling back to robust raw 16-bit PCM parsing...',
      err
    );
  }

  // 2. Custom header-less 16-bit Signed Little-Endian PCM decoder
  // 16-bit PCM has 2 bytes per sample
  const numSamples = Math.floor(bytes.length / 2);
  const bufferCopy = bytes.buffer.slice(0);
  const int16Array = new Int16Array(bufferCopy);

  const audioBuffer = audioCtx.createBuffer(1, numSamples, sampleRate);
  const channelData = audioBuffer.getChannelData(0);

  for (let i = 0; i < numSamples; i++) {
    // Standard 16-bit Signed Integer normalization to float32 (-1.0 to +1.0)
    channelData[i] = int16Array[i] / 32768.0;
  }

  return audioBuffer;
}

/**
 * Helper to download base64 audio as a standard playable WAV file
 */
export function downloadBase64Audio(base64Data: string, filename = 'speech.wav', sampleRate = 24000) {
  const binaryString = window.atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  // Let's create a valid WAV (RIFF) header so media players can play it offline
  const wavHeader = createWavHeader(bytes.length, sampleRate);
  
  const blob = new Blob([wavHeader, bytes], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Writes a standard 44-byte WAV RIFF header
 */
function createWavHeader(dataLength: number, sampleRate: number): Uint8Array {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);

  /* RIFF identifier */
  writeString(view, 0, 'RIFF');
  /* file length */
  view.setUint32(4, 36 + dataLength, true);
  /* WAVE identifier */
  writeString(view, 8, 'WAVE');
  /* format chunk identifier */
  writeString(view, 12, 'fmt ');
  /* format chunk length */
  view.setUint32(16, 16, true);
  /* sample format (raw PCM = 1) */
  view.setUint16(20, 1, true);
  /* channel count (mono = 1) */
  view.setUint16(22, 1, true);
  /* sample rate */
  view.setUint32(24, sampleRate, true);
  /* byte rate (sampleRate * blockAlign, i.e., sampleRate * channels * bytesPerSample) */
  view.setUint32(28, sampleRate * 1 * 2, true);
  /* block align (channelCount * bytesPerSample) */
  view.setUint16(32, 2, true);
  /* bits per sample (16) */
  view.setUint16(34, 16, true);
  /* data chunk identifier */
  writeString(view, 36, 'data');
  /* chunk length */
  view.setUint32(40, dataLength, true);

  return new Uint8Array(header);
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
