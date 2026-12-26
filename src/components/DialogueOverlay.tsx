import React, { useEffect, useRef, useState } from 'react';
import { Award, HelpCircle, LogOut, ShoppingBag, Shield } from 'lucide-react';
import { FACTIONS } from '../game/config';
import type { AudioEngine } from '../game/audio';
import { DialogueChoice, DialogueUIState } from '../game/types';

interface DialogueOverlayProps {
  dialogue: DialogueUIState;
  audio: AudioEngine;
  onSelectChoice: (choiceId: string) => void;
  onClose: () => void;
}

const PortraitCanvas: React.FC<{
  npcName: string;
  faction: DialogueUIState['faction'];
  speaking: boolean;
  emotion?: DialogueUIState['emotion'];
}> = ({ npcName, faction, speaking, emotion = 'calm' }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const f = FACTIONS[faction];
    let hash = 0;
    for (let i = 0; i < npcName.length; i++) hash = (hash * 31 + npcName.charCodeAt(i)) | 0;
    const hasMask = Math.abs(hash) % 2 === 1;
    let raf = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      const W = 64;
      const H = 64;
      ctx.clearRect(0, 0, W, H);

      // Subtle atmospheric CRT portrait backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#121814');
      bg.addColorStop(1, '#20291e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const breath = Math.round(Math.sin(t * 2.2) * 1);

      // Shoulders & tactical suit collar
      ctx.fillStyle = f.primary;
      ctx.fillRect(8, 44 + breath, 48, 22);
      ctx.fillStyle = f.secondary;
      ctx.fillRect(14, 46 + breath, 36, 20);
      // Straps
      ctx.fillStyle = '#252622';
      ctx.fillRect(18, 44 + breath, 5, 22);
      ctx.fillRect(41, 44 + breath, 5, 22);
      // Hood outer silhouette
      ctx.fillStyle = f.helmet;
      ctx.fillRect(14, 8 + breath, 36, 38);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(16, 8 + breath, 32, 5);

      // Inner dark hood frame
      ctx.fillStyle = '#181a18';
      ctx.fillRect(19, 15 + breath, 26, 27);

      if (hasMask) {
        // Respirator gas mask portrait
        ctx.fillStyle = '#3f473c';
        ctx.fillRect(20, 17 + breath, 24, 24);
        // Blinking visor reflection
        const blink = Math.sin(t * 0.9) > 0.94;
        ctx.fillStyle = blink ? '#253336' : '#78b0ba';
        ctx.fillRect(22, 21 + breath, 8, 6);
        ctx.fillRect(34, 21 + breath, 8, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(23, 22 + breath, 3, 2);
        ctx.fillRect(35, 22 + breath, 3, 2);
        // Filter canister (vibrates subtly while speaking)
        const speakOff = speaking ? Math.round(Math.sin(t * 28) * 1) : 0;
        ctx.fillStyle = '#222624';
        ctx.fillRect(27, 30 + breath + speakOff, 10, 10);
        ctx.fillStyle = '#4e5954';
        ctx.fillRect(29, 32 + breath + speakOff, 6, 6);
      } else {
        // Human stalker face with blinking eyes & moving mouth
        ctx.fillStyle = '#c9a17e';
        ctx.fillRect(21, 17 + breath, 22, 23);
        // Brow / hair shadow
        ctx.fillStyle = '#3b2c20';
        ctx.fillRect(21, 16 + breath, 22, 5);
        // Stubble
        ctx.fillStyle = 'rgba(55, 42, 32, 0.35)';
        ctx.fillRect(21, 31 + breath, 22, 9);
        // Eyes (blink every ~3.4s)
        const blinking = t % 3.6 > 3.42;
        if (blinking) {
          ctx.fillStyle = '#2b201a';
          ctx.fillRect(24, 24 + breath, 5, 1.5);
          ctx.fillRect(35, 24 + breath, 5, 1.5);
        } else {
          ctx.fillStyle = '#eae6dc';
          ctx.fillRect(24, 22 + breath, 5, 4);
          ctx.fillRect(35, 22 + breath, 5, 4);
          ctx.fillStyle = '#222c2a';
          ctx.fillRect(26, 23 + breath, 2, 2);
          ctx.fillRect(37, 23 + breath, 2, 2);
        }
        // Nose
        ctx.fillStyle = '#ab8462';
        ctx.fillRect(31, 25 + breath, 2, 6);
        // Brow / emotion expression
        ctx.fillStyle = '#2b1e14';
        if (emotion === 'angry') {
          ctx.fillRect(23, 21 + breath, 6, 2);
          ctx.fillRect(35, 21 + breath, 6, 2);
          ctx.fillRect(28, 22 + breath, 2, 2);
          ctx.fillRect(34, 22 + breath, 2, 2);
        } else if (emotion === 'surprised') {
          ctx.fillRect(23, 19 + breath, 6, 1.5);
          ctx.fillRect(35, 19 + breath, 6, 1.5);
        }
        // Animated speaking mouth
        const mouthH = speaking ? (Math.sin(t * 24) > 0 ? 4 : 2) : emotion === 'surprised' ? 3 : 1.5;
        ctx.fillStyle = speaking && mouthH > 2 ? '#3d1c19' : '#6e4535';
        ctx.fillRect(27, 33 + breath, emotion === 'surprised' && !speaking ? 6 : 10, mouthH);
      }

      // Subtle CRT scanline sheen across portrait
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let y = 0; y < H; y += 3) {
        ctx.fillRect(0, y, W, 1);
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [npcName, faction, speaking, emotion]);

  return (
    <canvas
      ref={ref}
      width={64}
      height={64}
      className="w-20 h-20 sm:w-24 sm:h-24 rounded border-2 border-[#4f5d47] shadow-inner shrink-0"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

function choiceIcon(icon: DialogueChoice['icon']) {
  if (icon === 'trade') return <ShoppingBag size={14} />;
  if (icon === 'quest') return <Award size={14} />;
  if (icon === 'rep') return <Shield size={14} />;
  if (icon === 'info') return <HelpCircle size={14} />;
  return <LogOut size={14} />;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({
  dialogue,
  audio,
  onSelectChoice,
  onClose,
}) => {
  const [typedLen, setTypedLen] = useState(0);
  const [voiceActive, setVoiceActive] = useState(false);

  useEffect(() => {
    setTypedLen(0);
    setVoiceActive(true);
    audio.speakDialogueLine(dialogue.text, dialogue.npcName, dialogue.faction, () => {
      setVoiceActive(false);
    });
    let idx = 0;
    const id = window.setInterval(() => {
      idx++;
      setTypedLen(idx);
      if (idx % 3 === 0 && idx <= dialogue.text.length) {
        audio.playTypeTick();
      }
      if (idx >= dialogue.text.length) {
        window.clearInterval(id);
      }
    }, 22);
    return () => {
      window.clearInterval(id);
      audio.stopSpeech();
    };
  }, [dialogue.text, dialogue.npcName, dialogue.faction, audio]);

  const speaking = typedLen < dialogue.text.length || voiceActive;
  const shownText = dialogue.text.slice(0, typedLen);
  const f = FACTIONS[dialogue.faction];
  const repColor = dialogue.reputation >= 20 ? '#6cf07a' : dialogue.reputation >= -10 ? '#e6c15c' : '#ff6b57';

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between">
      {/* Cinematic sliding top letterbox bar */}
      <div className="h-[8vh] min-h-[38px] max-h-[64px] bg-black/90 border-b border-[#3a4236] pointer-events-auto flex items-center justify-between px-4 animate-[letterboxIn_0.25s_ease-out]">
        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#9eb092]">
          КІНЕМАТОГРАФІЧНИЙ ДІАЛОГ · {f.name}
        </span>
        <button
          type="button"
          onClick={() => {
            audio.stopSpeech();
            onClose();
          }}
          className="text-[10px] font-mono uppercase px-2 py-0.5 border border-[#4a5443] rounded text-[#c8d1c2] hover:bg-[#2a3326] cursor-pointer"
        >
          [ESC] ЗАКРИТИ
        </button>
      </div>

      {/* Bottom PDA cinematic dialogue panel */}
      <div className="pointer-events-auto bg-gradient-to-t from-black via-[#0d120e]/98 to-[#0d120e]/92 border-t-2 border-[#e69b28]/70 px-3 sm:px-6 py-3 sm:py-4 shadow-2xl">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row gap-3 sm:gap-4 items-start">
          {/* Animated pixel portrait */}
          <div className="flex sm:flex-col items-center gap-2 shrink-0">
            <PortraitCanvas
              npcName={dialogue.npcName}
              faction={dialogue.faction}
              speaking={speaking}
              emotion={dialogue.emotion}
            />
            <div className="flex sm:flex-col sm:items-center gap-1.5 sm:gap-0.5">
              <div className="text-xs font-bold text-[#f0dfb4] tracking-wide">{dialogue.npcName}</div>
              <div className="text-[10px] font-mono uppercase text-[#8da183]">{f.name}</div>
              <div className="text-[10px] font-mono" style={{ color: repColor }}>
                РЕП: {dialogue.reputation >= 0 ? `+${dialogue.reputation}` : dialogue.reputation}
              </div>
            </div>
          </div>

          {/* Speech text + choices */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-2.5">
            <div
              className="min-h-[48px] bg-[#141b14] border border-[#2f3b2b] rounded px-3 py-2 text-xs sm:text-sm font-mono text-[#ece3ca] leading-relaxed cursor-pointer"
              onClick={() => setTypedLen(dialogue.text.length)}
            >
              «{shownText}»
              {typedLen < dialogue.text.length && (
                <span className="inline-block w-1.5 h-3.5 bg-[#e69b28] ml-1 align-middle animate-pulse" />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {typedLen < dialogue.text.length ? (
                <button
                  type="button"
                  onClick={() => setTypedLen(dialogue.text.length)}
                  className="px-2.5 py-1 rounded border border-[#5c6d52] bg-[#1a2219] text-[10px] font-mono font-bold text-[#e6d5ad] hover:border-[#e69b28] cursor-pointer"
                >
                  ПРОПУСТИТИ
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectChoice('rumor')}
                  className="px-2.5 py-1 rounded border border-[#4a6b52] bg-[#18261b] text-[10px] font-mono font-bold text-[#9ef2a6] hover:border-[#6cf07a] cursor-pointer"
                >
                  ДАЛІ
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {dialogue.choices.map((ch) => {
                const toneCls =
                  ch.tone === 'amber'
                    ? 'border-[#b87b22] text-[#f5d284] hover:bg-[#332410]'
                    : ch.tone === 'green'
                    ? 'border-[#4b9e56] text-[#8ef59a] hover:bg-[#17301b]'
                    : ch.tone === 'cyan'
                    ? 'border-[#3d8999] text-[#8fe8fa] hover:bg-[#142c33]'
                    : 'border-[#3a4536] text-[#cbd4c6] hover:bg-[#20291e]';
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onSelectChoice(ch.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded border bg-[#121812] text-left text-xs font-mono transition-colors cursor-pointer ${toneCls}`}
                  >
                    <span className="opacity-85 shrink-0">{choiceIcon(ch.icon)}</span>
                    <span className="truncate">{ch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
