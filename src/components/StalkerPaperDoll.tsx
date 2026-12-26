import React, { useEffect, useRef } from 'react';
import { ARMORS, BACKPACKS, HELMETS, WEAPONS } from '../game/config';
import { EquippedGear, WeaponId } from '../game/types';

interface StalkerPaperDollProps {
  equipped: EquippedGear;
  weaponId: WeaponId;
}

export const StalkerPaperDoll: React.FC<StalkerPaperDollProps> = ({ equipped, weaponId }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const armor = ARMORS[equipped.armor] ?? ARMORS.leather_jacket;
    const helmet = HELMETS[equipped.helmet] ?? HELMETS.hood;
    const pack = BACKPACKS[equipped.backpack] ?? BACKPACKS.canvas_bag;
    const wDef = WEAPONS[weaponId] ?? WEAPONS.pm;

    let raf = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      const W = 96;
      const H = 128;
      ctx.clearRect(0, 0, W, H);

      // Tactical pedestal glow backdrop
      const glow = ctx.createRadialGradient(48, 66, 8, 48, 66, 56);
      glow.addColorStop(0, 'rgba(230, 155, 40, 0.16)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Pedestal ring
      ctx.strokeStyle = 'rgba(130, 165, 118, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(48, 112, 26, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(48, 112, 20, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const breath = Math.sin(t * 2.4) * 1.4;
      const sway = Math.sin(t * 1.3) * 0.6;
      ctx.save();
      ctx.translate(sway, 0);

      // Backpack behind torso
      ctx.fillStyle = pack.straps;
      ctx.fillRect(26, 36 + breath, 44, 34);
      ctx.fillStyle = pack.color;
      ctx.fillRect(28, 38 + breath, 40, 30);
      // Side bedroll for tourist/tactical packs
      if (equipped.backpack !== 'canvas_bag') {
        ctx.fillStyle = '#5c4b34';
        ctx.fillRect(25, 31 + breath, 46, 7);
      }

      // Boots & legs
      ctx.fillStyle = armor.vest;
      ctx.fillRect(35, 72, 11, 30);
      ctx.fillRect(50, 72, 11, 30);
      // Knee pads
      ctx.fillStyle = '#20221f';
      ctx.fillRect(34, 83, 13, 6);
      ctx.fillRect(49, 83, 13, 6);
      // Heavy boots
      ctx.fillStyle = '#141312';
      ctx.fillRect(32, 100, 15, 11);
      ctx.fillRect(49, 100, 15, 11);

      // Torso jacket & armored plates
      ctx.fillStyle = armor.primary;
      ctx.fillRect(30, 38 + breath, 36, 36);
      // Shoulder pauldrons
      ctx.fillStyle = armor.trim;
      ctx.fillRect(22, 39 + breath, 10, 16);
      ctx.fillRect(64, 39 + breath, 10, 16);
      // Exosuit hydraulic struts
      if (equipped.armor === 'exosuit') {
        ctx.fillStyle = '#9ea6a8';
        ctx.fillRect(19, 44 + breath, 3, 28);
        ctx.fillRect(74, 44 + breath, 3, 28);
        ctx.fillRect(31, 74, 3, 30);
        ctx.fillRect(62, 74, 3, 30);
      }
      // Armored chest plate
      ctx.fillStyle = armor.vest;
      ctx.fillRect(34, 41 + breath, 28, 22);
      // Pouches
      ctx.fillStyle = '#23221d';
      ctx.fillRect(35, 56 + breath, 7, 6);
      ctx.fillRect(45, 56 + breath, 7, 6);
      ctx.fillRect(54, 56 + breath, 7, 6);
      // Belt & buckle
      ctx.fillStyle = '#1f1b16';
      ctx.fillRect(30, 66 + breath * 0.5, 36, 5);
      ctx.fillStyle = '#d1a854';
      ctx.fillRect(45, 66 + breath * 0.5, 6, 5);

      // Arms
      ctx.fillStyle = armor.primary;
      ctx.fillRect(23, 48 + breath, 8, 22);
      ctx.fillRect(65, 48 + breath, 8, 22);
      // Gloves
      ctx.fillStyle = '#1f1e1b';
      ctx.fillRect(24, 67 + breath, 7, 7);
      ctx.fillRect(65, 67 + breath, 7, 7);

      // Neck & head/helmet
      ctx.fillStyle = '#202220';
      ctx.fillRect(42, 33 + breath, 12, 6);
      ctx.fillStyle = helmet.color;
      ctx.fillRect(35, 11 + breath, 26, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(37, 11 + breath, 22, 4);
      // Visor / lenses
      ctx.fillStyle = helmet.visorColor;
      if (equipped.helmet === 'gasmask') {
        ctx.fillRect(39, 19 + breath, 7, 7);
        ctx.fillRect(50, 19 + breath, 7, 7);
        ctx.fillStyle = '#242926';
        ctx.fillRect(43, 27 + breath, 10, 8);
      } else {
        ctx.fillRect(39, 19 + breath, 18, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(41, 20 + breath, 5, 2);
      }
      // Headlamp dot on sphere/gasmask
      ctx.fillStyle = '#ffe594';
      ctx.fillRect(46, 13 + breath, 4, 3);

      // Weapon held across chest/side
      ctx.save();
      ctx.translate(48, 62 + breath);
      ctx.rotate(-0.22);
      const len = weaponId === 'pm' ? 20 : weaponId === 'shotgun' ? 28 : 40;
      ctx.fillStyle = wDef.color;
      ctx.fillRect(-len * 0.35, -3, len, 6);
      if (weaponId === 'shotgun' || weaponId === 'ak74m') {
        ctx.fillStyle = '#6e4526';
        ctx.fillRect(-len * 0.55, -2, len * 0.25, 5);
      }
      if (weaponId === 'vss') {
        ctx.fillStyle = '#262b26';
        ctx.fillRect(len * 0.2, -4, len * 0.45, 7);
      }
      ctx.fillStyle = '#181a18';
      ctx.fillRect(len * 0.6, -2, 6, 4);
      ctx.restore();

      ctx.restore();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [equipped, weaponId]);

  return (
    <canvas
      ref={ref}
      width={96}
      height={128}
      className="w-[126px] h-[168px] mx-auto"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};
