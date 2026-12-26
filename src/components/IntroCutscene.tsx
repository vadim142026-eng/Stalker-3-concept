import React, { useEffect, useRef, useState } from 'react';
import { FastForward } from 'lucide-react';
import type { AudioEngine } from '../game/audio';

interface IntroCutsceneProps {
  audio: AudioEngine;
  onFinish: () => void;
}

const SCENES = [
  {
    duration: 5.2,
    tag: 'ЗАПИС 01 · ЧАЕС · 2006',
    text: 'Другий вибух перетворив серце Прип\'яті на аномальну пекло. Небо палає, а сама земля відтепер має власну волю.',
  },
  {
    duration: 5.0,
    tag: 'ЗАПИС 02 · ПЕРИМЕТР · ДОЩ',
    text: 'Військові кордони, вертольоти над Рудим лісом, сирени. Зона замкнулася — але люди все одно йдуть углиб.',
  },
  {
    duration: 5.2,
    tag: 'ЗАПИС 03 · КОРДОН · 03:17',
    text: 'Крізь нічну зливу проривається вантажівка смерті. Лише одна іскра світла на дорозі до Села новачків.',
  },
  {
    duration: 4.8,
    tag: 'ЗАПИС 04 · АНОМАЛЬНЕ ПОЛЕ',
    text: 'Кожен крок може стати останнім. Тут не діють закони фізики — лише болт у руці й холодний розум.',
  },
  {
    duration: 5.0,
    tag: 'ЗАПИС 05 · ПОКЛИК ЧОРНОБИЛЯ',
    text: 'Біля багаття стихає гітара. Перевір ПДА, поправ зброю — твій шлях починається зараз, сталкере.',
  },
];

const TOTAL_DUR = SCENES.reduce((acc, s) => acc + s.duration, 0);

export const IntroCutscene: React.FC<IntroCutsceneProps> = ({ audio, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const finishedRef = useRef(false);

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    audio.setCutsceneDrone(false);
    onFinish();
  };

  useEffect(() => {
    audio.unlock();
    audio.setCutsceneDrone(true);
    audio.playRadioStaticBurst();
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter') {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      audio.setCutsceneDrone(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let elapsed = 0;
    let last = performance.now();
    let currentScene = 0;
    let typeAccum = 0;
    let lastTyped = 0;
    let lightning = 0;

    const rain = Array.from({ length: 130 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.55 + Math.random() * 0.55,
      l: 14 + Math.random() * 14,
    }));
    const embers = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.04,
      vy: -0.08 - Math.random() * 0.14,
      sz: 1.5 + Math.random() * 2.5,
      p: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const drawScene = (idx: number, lt: number, dur: number, W: number, H: number) => {
      const p = Math.min(1, lt / dur);
      const panX = (p - 0.5) * 44;
      const scale = 1.0 + p * 0.07;

      ctx.save();
      ctx.translate(W / 2 + panX, H / 2);
      ctx.scale(scale, scale);
      ctx.translate(-W / 2, -H / 2);

      if (idx === 0) {
        // Scene 1: Burning crimson sky over CNPP reactor #4
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#14080a');
        sky.addColorStop(0.45, '#4c1614');
        sky.addColorStop(0.75, '#9e3819');
        sky.addColorStop(1, '#120d0c');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Glowing horizon haze behind sarcophagus
        const rad = ctx.createRadialGradient(W * 0.5, H * 0.62, 20, W * 0.5, H * 0.62, W * 0.42);
        rad.addColorStop(0, 'rgba(255, 165, 65, 0.48)');
        rad.addColorStop(1, 'rgba(255, 65, 25, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, W, H);

        // CNPP silhouette
        const groundY = H * 0.72;
        ctx.fillStyle = '#0c0b0c';
        ctx.fillRect(0, groundY, W, H - groundY);
        // Main block
        ctx.fillRect(W * 0.32, groundY - H * 0.2, W * 0.36, H * 0.2);
        // Sarcophagus roof step
        ctx.fillRect(W * 0.39, groundY - H * 0.28, W * 0.19, H * 0.08);
        // Iconic red-white ventilation chimney
        ctx.fillRect(W * 0.46, groundY - H * 0.44, 18, H * 0.22);
        ctx.fillStyle = 'rgba(220, 75, 45, 0.75)';
        ctx.fillRect(W * 0.46, groundY - H * 0.41, 18, 6);
        ctx.fillRect(W * 0.46, groundY - H * 0.34, 18, 6);
        // Cooling tower silhouette right
        ctx.fillStyle = '#110d0e';
        ctx.beginPath();
        ctx.moveTo(W * 0.74, groundY);
        ctx.lineTo(W * 0.77, groundY - H * 0.24);
        ctx.lineTo(W * 0.85, groundY - H * 0.24);
        ctx.lineTo(W * 0.88, groundY);
        ctx.closePath();
        ctx.fill();

        // Jagged lightning bolt
        if (lightning > 0.2) {
          ctx.strokeStyle = `rgba(255, 240, 220, ${lightning})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          let lx = W * 0.26 + Math.sin(elapsed * 5) * 40;
          let ly = H * 0.08;
          ctx.moveTo(lx, ly);
          for (let i = 0; i < 6; i++) {
            lx += (i % 2 === 0 ? 22 : -18);
            ly += H * 0.09;
            ctx.lineTo(lx, ly);
          }
          ctx.stroke();
        }
      } else if (idx === 1) {
        // Scene 2: Rainy perimeter, pine forest, flying Mi-8 helicopter with searchlight
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0a1218');
        sky.addColorStop(0.58, '#1e2e36');
        sky.addColorStop(1, '#0d1412');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Moving clouds band
        ctx.fillStyle = 'rgba(42, 60, 68, 0.35)';
        for (let i = 0; i < 6; i++) {
          const cx = ((i * 290 - elapsed * 18) % (W + 400) + W + 400) % (W + 400) - 200;
          ctx.beginPath();
          ctx.ellipse(cx, H * 0.24 + (i % 2) * 35, 180, 42, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Pine treeline silhouette
        const groundY = H * 0.72;
        ctx.fillStyle = '#070b0a';
        ctx.fillRect(0, groundY, W, H - groundY);
        for (let x = 0; x < W + 40; x += 34) {
          const th = 55 + ((x * 17) % 62);
          ctx.beginPath();
          ctx.moveTo(x, groundY);
          ctx.lineTo(x + 17, groundY - th);
          ctx.lineTo(x + 34, groundY);
          ctx.closePath();
          ctx.fill();
        }

        // Flying helicopter + sweeping searchlight
        const hx = W * 0.16 + p * W * 0.68;
        const hy = H * 0.32 + Math.sin(elapsed * 2.2) * 9;
        // Searchlight cone
        const sg = ctx.createLinearGradient(hx, hy + 10, hx + 80, groundY);
        sg.addColorStop(0, 'rgba(255, 244, 195, 0.38)');
        sg.addColorStop(1, 'rgba(255, 244, 195, 0.02)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(hx + 16, hy + 10);
        ctx.lineTo(hx + 135, groundY + 10);
        ctx.lineTo(hx - 15, groundY + 10);
        ctx.closePath();
        ctx.fill();

        // Mi-8 body
        ctx.fillStyle = '#090d0e';
        ctx.fillRect(hx - 36, hy - 8, 56, 18);
        ctx.fillRect(hx - 68, hy - 4, 34, 6); // tail boom
        ctx.fillRect(hx - 70, hy - 14, 6, 16); // tail fin
        // Spinning rotor blur
        const rw = 52 + Math.sin(elapsed * 55) * 28;
        ctx.fillStyle = 'rgba(210, 224, 230, 0.45)';
        ctx.fillRect(hx - 8 - rw / 2, hy - 16, rw, 3);
        ctx.fillStyle = '#ff3838';
        ctx.fillRect(hx - 70, hy - 15, 3, 3);
      } else if (idx === 2) {
        // Scene 3: "Death truck" driving through night Cordon road with flickering headlights
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#070a0f');
        sky.addColorStop(0.56, '#141e21');
        sky.addColorStop(1, '#0c0f0c');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        const horizon = H * 0.56;
        // Perspective wet asphalt road
        ctx.fillStyle = '#181a1b';
        ctx.beginPath();
        ctx.moveTo(W * 0.44, horizon);
        ctx.lineTo(W * 0.56, horizon);
        ctx.lineTo(W * 0.96, H);
        ctx.lineTo(W * 0.04, H);
        ctx.closePath();
        ctx.fill();
        // Animated dashed road lines
        ctx.fillStyle = 'rgba(210, 198, 152, 0.35)';
        for (let i = 0; i < 6; i++) {
          const z = ((i / 6) + p * 0.95) % 1;
          const ry = horizon + z * z * (H - horizon);
          const rw = 2 + z * 10;
          const rh = 6 + z * 28;
          ctx.fillRect(W * 0.5 - rw / 2, ry, rw, rh);
        }

        // Approaching truck silhouette + flickering headlights
        const tx = W * 0.5;
        const ty = horizon + 26 + p * 82;
        const ts = 0.55 + p * 0.72;
        const flicker = Math.sin(elapsed * 29) > -0.6 ? 1 : 0.35;

        // Twin headlight cones
        for (const side of [-1, 1]) {
          const lx = tx + side * 34 * ts;
          const ly = ty + 8 * ts;
          const lg = ctx.createRadialGradient(lx, ly, 4, lx + side * 35, ly + 85, 220 * ts);
          lg.addColorStop(0, `rgba(255, 232, 165, ${0.72 * flicker})`);
          lg.addColorStop(1, 'rgba(255, 210, 120, 0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lx, ly + 25, 210 * ts, 0, Math.PI * 2);
          ctx.fill();
        }
        // Truck cab silhouette
        ctx.fillStyle = '#090b0b';
        ctx.fillRect(tx - 46 * ts, ty - 48 * ts, 92 * ts, 56 * ts);
        ctx.fillRect(tx - 38 * ts, ty - 74 * ts, 76 * ts, 28 * ts);
        ctx.fillStyle = '#ffeeb0';
        ctx.globalAlpha = flicker;
        ctx.fillRect(tx - 39 * ts, ty - 4 * ts, 14 * ts, 8 * ts);
        ctx.fillRect(tx + 25 * ts, ty - 4 * ts, 14 * ts, 8 * ts);
        ctx.globalAlpha = 1;
      } else if (idx === 3) {
        // Scene 4: Anomaly field with blue Electro arcs & swirling purple Vortex
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#090d16');
        sky.addColorStop(0.6, '#142026');
        sky.addColorStop(1, '#0d140f');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Swirling vortex left
        const vx = W * 0.3;
        const vy = H * 0.56;
        for (let i = 0; i < 5; i++) {
          const ph = (elapsed * 0.8 + i * 0.2) % 1;
          ctx.strokeStyle = `rgba(195, 145, 240, ${(1 - ph) * 0.7})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(vx, vy, 120 * (1 - ph * 0.85), elapsed * 2 + i, elapsed * 2 + i + Math.PI * 1.4);
          ctx.stroke();
        }
        // Electro arcs right
        const ex = W * 0.7;
        const ey = H * 0.52;
        const eg = ctx.createRadialGradient(ex, ey, 8, ex, ey, 160);
        eg.addColorStop(0, 'rgba(90, 235, 255, 0.55)');
        eg.addColorStop(1, 'rgba(0, 140, 200, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, ey, 160, 0, Math.PI * 2);
        ctx.fill();
        for (let a = 0; a < 4; a++) {
          ctx.strokeStyle = a % 2 === 0 ? '#e6fcff' : '#57e3ff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          let ax = ex;
          let ay = ey;
          ctx.moveTo(ax, ay);
          const ang = elapsed * 2.5 + a * 1.57;
          for (let s = 1; s <= 4; s++) {
            ax += Math.cos(ang) * 28 + Math.sin(elapsed * 30 + s * 4 + a) * 14;
            ay += Math.sin(ang) * 28 + Math.cos(elapsed * 26 + s * 3 + a) * 14;
            ctx.lineTo(ax, ay);
          }
          ctx.stroke();
        }
        // Floating bolt silhouette across screen
        const bx = W * 0.14 + p * W * 0.55;
        const by = H * 0.62 - Math.sin(p * Math.PI) * H * 0.22;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(elapsed * 12);
        ctx.fillStyle = '#dce4e8';
        ctx.fillRect(-6, -3, 12, 6);
        ctx.fillStyle = '#73ff45';
        ctx.fillRect(-2, -3, 4, 6);
        ctx.restore();
      } else {
        // Scene 5: Lone stalker silhouette sitting by campfire with warm flickering glow
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#090b0f');
        bg.addColorStop(0.6, '#141715');
        bg.addColorStop(1, '#0d0c09');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        const fx = W * 0.5;
        const fy = H * 0.66;
        const flicker = 0.85 + Math.sin(elapsed * 12) * 0.14;
        const fg = ctx.createRadialGradient(fx, fy, 12, fx, fy, 260 * flicker);
        fg.addColorStop(0, 'rgba(255, 165, 62, 0.52)');
        fg.addColorStop(0.5, 'rgba(220, 95, 25, 0.18)');
        fg.addColorStop(1, 'rgba(255, 80, 10, 0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, W, H);

        // Campfire flames
        ctx.fillStyle = '#e65117';
        ctx.beginPath();
        ctx.moveTo(fx - 26, fy + 10);
        ctx.lineTo(fx, fy - 48 * flicker);
        ctx.lineTo(fx + 26, fy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffbe3d';
        ctx.beginPath();
        ctx.moveTo(fx - 14, fy + 10);
        ctx.lineTo(fx + Math.sin(elapsed * 15) * 4, fy - 30 * flicker);
        ctx.lineTo(fx + 14, fy + 10);
        ctx.closePath();
        ctx.fill();

        // Stalker silhouette left of fire
        ctx.fillStyle = '#090908';
        ctx.beginPath();
        ctx.arc(fx - 92, fy - 58, 22, 0, Math.PI * 2); // hooded head
        ctx.fill();
        ctx.fillRect(fx - 122, fy - 36, 56, 62); // torso + pack
        ctx.fillRect(fx - 134, fy - 28, 20, 44); // backpack
        ctx.fillRect(fx - 102, fy + 22, 46, 22); // knees
        // Subtle warm rim edge from fire
        ctx.fillStyle = 'rgba(255, 175, 85, 0.55)';
        ctx.fillRect(fx - 68, fy - 34, 3, 56);
        ctx.fillRect(fx - 73, fy - 66, 3, 20);
      }

      ctx.restore();

      // Persistent rain streaks on scenes 0..3
      if (idx <= 3) {
        ctx.strokeStyle = 'rgba(190, 215, 225, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const r of rain) {
          const rx = r.x * W;
          const ry = r.y * H;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - r.l * 0.25, ry + r.l);
        }
        ctx.stroke();
      }
      // Rising embers on scenes 0 & 4
      if (idx === 0 || idx === 4) {
        for (const em of embers) {
          ctx.fillStyle = idx === 0 ? '#ff9944' : '#ffd266';
          ctx.globalAlpha = 0.5 + Math.sin(elapsed * 5 + em.p) * 0.4;
          ctx.fillRect(em.x * W, em.y * H, em.sz, em.sz);
        }
        ctx.globalAlpha = 1;
      }

      // Crossfade edges of each scene
      const fade = lt < 0.55 ? 1 - lt / 0.55 : lt > dur - 0.55 ? (lt - (dur - 0.55)) / 0.55 : 0;
      if (fade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${Math.min(1, fade)})`;
        ctx.fillRect(0, 0, W, H);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;
      lightning = Math.max(0, lightning - dt * 2.4);
      if (Math.random() < dt * 0.35 && currentScene === 0) {
        lightning = 0.9;
        audio.playThunder();
      }

      for (const r of rain) {
        r.y += r.s * dt * 1.45;
        r.x -= r.s * dt * 0.22;
        if (r.y > 1.05) {
          r.y = -0.05;
          r.x = Math.random() * 1.15;
        }
      }
      for (const em of embers) {
        em.x += em.vx * dt;
        em.y += em.vy * dt;
        if (em.y < -0.05) {
          em.y = 1.02;
          em.x = Math.random();
        }
      }

      if (elapsed >= TOTAL_DUR) {
        handleSkip();
        return;
      }

      let acc = 0;
      let sIdx = 0;
      for (let i = 0; i < SCENES.length; i++) {
        if (elapsed < acc + SCENES[i].duration) {
          sIdx = i;
          break;
        }
        acc += SCENES[i].duration;
      }
      if (sIdx !== currentScene) {
        currentScene = sIdx;
        setSceneIdx(sIdx);
        lastTyped = 0;
        setTypedLen(0);
        audio.playRadioStaticBurst();
      }

      const fullLen = SCENES[currentScene].text.length;
      typeAccum += dt;
      if (typeAccum > 0.032 && lastTyped < fullLen) {
        typeAccum = 0;
        lastTyped++;
        setTypedLen(lastTyped);
        if (lastTyped % 2 === 0) audio.playTypeTick();
      }

      drawScene(currentScene, elapsed - acc, SCENES[currentScene].duration, canvas.width, canvas.height);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cur = SCENES[sceneIdx] ?? SCENES[0];
  const shown = cur.text.slice(0, typedLen);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between select-none overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Top Letterbox */}
      <div className="relative z-10 h-[12vh] min-h-[54px] max-h-[96px] bg-black/95 border-b border-[#2c3329]/60 flex items-end justify-between px-5 pb-3">
        <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#e69b28]">
          {cur.tag}
        </div>
        <button
          type="button"
          onClick={handleSkip}
          className="tactical-btn flex items-center gap-1.5 px-3 py-1.5 rounded text-[11px] font-bold uppercase tracking-wider text-[#e8d9b0] hover:text-white cursor-pointer"
        >
          <FastForward size={13} />
          ПРОПУСТИТИ [SPACE]
        </button>
      </div>

      {/* Bottom Letterbox with Typewriter Subtitles */}
      <div className="relative z-10 h-[16vh] min-h-[82px] max-h-[126px] bg-black/95 border-t border-[#2c3329]/60 flex flex-col items-center justify-center px-6 text-center">
        <p className="max-w-2xl text-sm sm:text-base font-mono text-[#ece4cf] leading-relaxed drop-shadow">
          {shown}
          <span className="inline-block w-2 h-4 bg-[#e69b28] ml-1 align-middle animate-pulse" />
        </p>
        <div className="mt-2.5 flex items-center gap-1.5">
          {SCENES.map((_, i) => (
            <span
              key={i}
              className={`h-1 rounded-full transition-all duration-300 ${
                i === sceneIdx ? 'w-6 bg-[#e69b28]' : i < sceneIdx ? 'w-3 bg-[#74876c]' : 'w-2 bg-[#2c332a]'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
