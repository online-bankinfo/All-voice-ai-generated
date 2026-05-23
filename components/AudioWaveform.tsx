import React, { useEffect, useRef } from 'react';

interface AudioWaveformProps {
  isPlaying: boolean;
  analyserNode: AnalyserNode | null;
}

export const AudioWaveform: React.FC<AudioWaveformProps> = ({ isPlaying, analyserNode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Responsive Canvas Resizing within container
    const resizeCanvas = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      canvas.width = (rect?.width || 400) * window.devicePixelRatio;
      canvas.height = (rect?.height || 100) * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Array to hold sample data
    let dataArray = new Uint8Array(0);
    if (analyserNode) {
      analyserNode.fftSize = 256;
      const bufferLength = analyserNode.frequencyBinCount;
      dataArray = new Uint8Array(bufferLength);
    }

    let phase = 0;

    const draw = () => {
      const width = canvas.width / window.devicePixelRatio;
      const height = canvas.height / window.devicePixelRatio;

      // Clean background with a slight fade to create subtle trails
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, width, height);

      // Draw grid lines
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      // Horizontal center line
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      if (isPlaying) {
        if (analyserNode) {
          // 1. REAL REAL-TIME WAVEFORM (Captured via microphone or playback feedback!)
          analyserNode.getByteFrequencyData(dataArray);

          const barWidth = (width / dataArray.length) * 1.5;
          let x = 0;

          // Align wave to center
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(20, 184, 166, 0.85)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';

          for (let i = 0; i < dataArray.length; i++) {
            // Normalize frequency value (0 to 255)
            const percent = dataArray[i] / 255;
            // Scale and add small threshold for idle/low-volume bounce
            const amplitude = Math.max(1.5, percent * (height * 0.7));

            // Draw clean audio sound bars
            const barHeight = amplitude;
            const y = height / 2 - barHeight / 2;

            // Gradient fill for sleek futuristic glow
            const gradient = ctx.createLinearGradient(x, y, x, y + barHeight);
            gradient.addColorStop(0, '#10B981'); // Emerald
            gradient.addColorStop(0.5, '#14B8A6'); // Teal
            gradient.addColorStop(1, '#3B82F6'); // Indigo

            ctx.fillStyle = gradient;
            ctx.fillRect(x, y, barWidth - 2, barHeight);

            // Draw micro mirror waves at top and bottom limits
            ctx.fillStyle = 'rgba(20, 184, 166, 0.1)';
            ctx.fillRect(x, y - 6, barWidth - 2, 2);
            ctx.fillRect(x, y + barHeight + 4, barWidth - 2, 2);

            x += barWidth;
          }
        } else {
          // 2. BACKUP PROCEDURAL WAVE (Simulates a beautifully fluctuating speech pattern)
          phase += 0.15;
          ctx.beginPath();
          ctx.strokeStyle = 'url(#teal-blue-grad)';
          
          // Generate a smooth gradient line
          const gradient = ctx.createLinearGradient(0, 0, width, 0);
          gradient.addColorStop(0, '#14B8A6');
          gradient.addColorStop(0.5, '#3B82F6');
          gradient.addColorStop(1, '#8B5CF6');
          ctx.strokeStyle = gradient;
          ctx.lineWidth = 3;
          ctx.lineJoin = 'round';

          for (let x = 0; x < width; x++) {
            // Blend multiple sin waves for realistic voice fluctuation
            const sin1 = Math.sin(x * 0.045 + phase) * 25;
            const sin2 = Math.cos(x * 0.015 - phase * 0.7) * 12;
            const sin3 = Math.sin(x * 0.08 + phase * 2) * 5;
            const mask = Math.sin((x / width) * Math.PI); // Envelope to taper ends
            const y = height / 2 + (sin1 + sin2 + sin3) * mask;

            if (x === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();

          // Second ambient backdrop line (out of phase for compound depth)
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.25)';
          ctx.lineWidth = 1.5;
          for (let x = 0; x < width; x++) {
            const sin1 = Math.sin(x * 0.035 - phase * 1.2) * 20;
            const sin2 = Math.cos(x * 0.025 + phase * 0.5) * 8;
            const mask = Math.sin((x / width) * Math.PI);
            const y = height / 2 + (sin1 + sin2) * mask;

            if (x === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        }
      } else {
        // 3. IDLE IDLING "BREATHING" WAVE (Subtle wave indicating ready status)
        phase += 0.02;
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.4)';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';

        for (let x = 0; x < width; x++) {
          const y = height / 2 + Math.sin(x * 0.015 + phase) * 6 * Math.sin((x / width) * Math.PI);
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isPlaying, analyserNode]);

  return (
    <div className="relative w-full h-24 overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A] p-1 shadow-inner select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div className="absolute right-3 bottom-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500 font-mono">
        {isPlaying ? (
          <>
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-ping" />
            <span className="text-teal-400 font-semibold text-[9px]">SPEECH ACTIVE</span>
          </>
        ) : (
          <span>STANDBY</span>
        )}
      </div>
    </div>
  );
};
