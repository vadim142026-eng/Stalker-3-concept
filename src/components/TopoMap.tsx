import React, { useEffect, useRef, useState } from 'react';
import { Building2, Crosshair, Map as MapIcon, MapPinOff, Minus, Plus } from 'lucide-react';
import { ANOMALY_DEFS, BIOME_LIST, FACTIONS } from '../game/config';
import { WorldMapData } from '../game/types';

interface TopoMapProps {
  data: WorldMapData;
  onSetWaypoint?: (x: number | null, y?: number) => void;
}

const COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const TopoMap: React.FC<TopoMapProps> = ({ data, onSetWaypoint }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1.15);
  const [showBlueprint, setShowBlueprint] = useState(Boolean(data.activeBuilding));
  const [pan, setPan] = useState<{ x: number; y: number }>({
    x: data.playerX,
    y: data.playerY,
  });
  const dragRef = useRef<{ active: boolean; lx: number; ly: number; sx: number; sy: number; moved: boolean }>({
    active: false,
    lx: 0,
    ly: 0,
    sx: 0,
    sy: 0,
    moved: false,
  });

  useEffect(() => {
    if (!data.activeBuilding) setShowBlueprint(false);
  }, [data.activeBuilding]);

  const centerOnPlayer = () => {
    setPan({ x: data.playerX, y: data.playerY });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Indoor Blueprint Mode
    if (showBlueprint && data.activeBuilding) {
      const bp = data.activeBuilding;
      ctx.fillStyle = '#0c1b24';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(86, 194, 214, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy < H; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }
      const pad = 48;
      const scale = Math.min((W - pad * 2) / bp.w, (H - pad * 2) / bp.h);
      const bx = (wx: number) => (W - bp.w * scale) / 2 + (wx - bp.x) * scale;
      const by = (wy: number) => (H - bp.h * scale) / 2 + (wy - bp.y) * scale;

      ctx.fillStyle = 'rgba(20, 52, 68, 0.65)';
      ctx.fillRect(bx(bp.x), by(bp.y), bp.w * scale, bp.h * scale);

      ctx.fillStyle = '#73e8ff';
      for (const wall of bp.walls) {
        ctx.fillRect(bx(wall.x), by(wall.y), Math.max(3, wall.w * scale), Math.max(3, wall.h * scale));
      }
      for (const d of bp.doors) {
        ctx.fillStyle = d.open ? '#5cd65c' : '#e69b28';
        ctx.fillRect(bx(d.x), by(d.y), Math.max(4, d.w * scale), Math.max(4, d.h * scale));
      }
      for (const f of bp.furniture) {
        ctx.fillStyle = f.type === 'quest_board' ? '#ffb84d' : 'rgba(130, 210, 230, 0.35)';
        ctx.fillRect(bx(f.x), by(f.y), Math.max(4, f.w * scale), Math.max(4, f.h * scale));
      }
      for (const c of bp.containers) {
        ctx.fillStyle = c.looted ? 'rgba(130,150,155,0.45)' : '#ffe066';
        ctx.fillRect(bx(c.x) - 5, by(c.y) - 5, 10, 10);
      }
      ctx.fillStyle = '#9cefff';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`КРЕСЛЕННЯ: ${bp.name.toUpperCase()}`, W / 2, 26);

      ctx.save();
      ctx.translate(bx(data.playerX), by(data.playerY));
      ctx.rotate(data.playerAngle);
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -5);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // Military topographic parchment-olive paper base
    ctx.fillStyle = '#181e16';
    ctx.fillRect(0, 0, W, H);

    const baseScale = Math.min(W / data.worldW, H / data.worldH);
    const scale = baseScale * zoom;
    const wxToX = (wx: number) => (wx - pan.x) * scale + W / 2;
    const wyToY = (wy: number) => (wy - pan.y) * scale + H / 2;

    // Biome tint regions (muted topo tint, not harsh rectangles)
    for (const b of BIOME_LIST) {
      const rx = wxToX(b.rect.x * 32);
      const ry = wyToY(b.rect.y * 32);
      const rw = b.rect.w * 32 * scale;
      const rh = b.rect.h * 32 * scale;
      ctx.fillStyle = b.ground;
      ctx.globalAlpha = 0.42;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(130, 152, 114, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);
    }

    // Procedural elevation contour lines (ізолінії)
    ctx.strokeStyle = 'rgba(145, 168, 120, 0.16)';
    ctx.lineWidth = 1;
    const hills = [
      { x: 460, y: 1520, r: 260 },
      { x: 1450, y: 1460, r: 300 },
      { x: 1320, y: 820, r: 280 },
      { x: 2480, y: 1550, r: 240 },
      { x: 2350, y: 420, r: 290 },
      { x: 640, y: 780, r: 230 },
    ];
    for (const h of hills) {
      for (let ring = 1; ring <= 4; ring++) {
        ctx.beginPath();
        const rad = (h.r * ring) / 4;
        ctx.ellipse(wxToX(h.x), wyToY(h.y), rad * scale * 1.25, rad * scale * 0.78, 0.28, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Water bodies (Swamp, Yantar lake, Zaton river)
    ctx.fillStyle = '#204248';
    ctx.beginPath();
    ctx.ellipse(wxToX(380), wyToY(1680), 230 * scale, 110 * scale, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(wxToX(440), wyToY(880), 170 * scale, 90 * scale, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a5861';
    ctx.lineWidth = Math.max(4, 24 * scale);
    ctx.beginPath();
    ctx.moveTo(wxToX(2180), wyToY(2048));
    ctx.quadraticCurveTo(wxToX(2420), wyToY(1560), wxToX(2820), wyToY(1380));
    ctx.stroke();

    // Forest cluster stipples
    ctx.fillStyle = 'rgba(42, 74, 42, 0.42)';
    const forests = [
      [180, 1100], [660, 1280], [920, 1740], [1820, 1280], [2680, 1020],
      [780, 320], [1640, 260], [2160, 620], [1220, 1860],
    ];
    for (const [fx, fy] of forests) {
      ctx.beginPath();
      ctx.arc(wxToX(fx), wyToY(fy), 110 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Winding main asphalt highway & dirt trails
    ctx.strokeStyle = '#706d62';
    ctx.lineWidth = Math.max(2, 16 * scale);
    ctx.beginPath();
    ctx.moveTo(wxToX(1480), wyToY(2040));
    ctx.quadraticCurveTo(wxToX(1420), wyToY(1440), wxToX(1480), wyToY(960));
    ctx.quadraticCurveTo(wxToX(1560), wyToY(560), wxToX(2320), wyToY(320));
    ctx.stroke();

    ctx.strokeStyle = '#5c5240';
    ctx.lineWidth = Math.max(1.5, 9 * scale);
    ctx.beginPath();
    ctx.moveTo(wxToX(0), wyToY(1480));
    ctx.lineTo(wxToX(1480), wyToY(1480));
    ctx.lineTo(wxToX(2620), wyToY(1440));
    ctx.stroke();

    // Railway track across middle Zone
    const railY = wyToY(1180);
    ctx.strokeStyle = '#9aa09a';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(wxToX(0), railY);
    ctx.lineTo(wxToX(data.worldW), railY);
    ctx.stroke();
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = Math.max(2, 6 * scale);
    ctx.strokeStyle = 'rgba(72, 58, 42, 0.8)';
    ctx.beginPath();
    ctx.moveTo(wxToX(0), railY);
    ctx.lineTo(wxToX(data.worldW), railY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Military coordinate grid (A1..H8)
    const cellW = data.worldW / 8;
    const cellH = data.worldH / 8;
    ctx.strokeStyle = 'rgba(182, 200, 152, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const gx = wxToX(i * cellW);
      const gy = wyToY(i * cellH);
      ctx.beginPath();
      ctx.moveTo(gx, wyToY(0));
      ctx.lineTo(gx, wyToY(data.worldH));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wxToX(0), gy);
      ctx.lineTo(wxToX(data.worldW), gy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(186, 204, 158, 0.55)';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < 8; i++) {
      ctx.fillText(COLS[i], wxToX((i + 0.5) * cellW), Math.max(12, wyToY(0) + 12));
      ctx.fillText(String(i + 1), Math.max(10, wxToX(0) + 10), wyToY((i + 0.5) * cellH) + 3);
    }

    // Anomaly hazard zones
    for (const a of data.anomalies) {
      const ax = wxToX(a.x);
      const ay = wyToY(a.y);
      const ar = Math.max(3, a.radius * scale * 1.15);
      ctx.fillStyle = ANOMALY_DEFS[a.type].glow;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(ax, ay, ar, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = ANOMALY_DEFS[a.type].color;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Buildings with footprints & courtyards
    for (const b of data.buildings) {
      const bx = wxToX(b.x);
      const by = wyToY(b.y);
      const bw = Math.max(3, b.w * scale);
      const bh = Math.max(3, b.h * scale);
      // Courtyard outline
      ctx.fillStyle = 'rgba(82, 78, 62, 0.26)';
      ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
      // Footprint
      ctx.fillStyle = b.isShelter ? '#7a755f' : '#585c54';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#1b1f19';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);
    }

    // Campfires
    for (const cf of data.campfires) {
      ctx.fillStyle = '#ff9933';
      ctx.beginPath();
      ctx.arc(wxToX(cf.x), wyToY(cf.y), Math.max(2.5, 4 * scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // Traders & Named NPCs
    for (const n of data.npcs) {
      if (!n.alive) continue;
      if (!n.isTrader && zoom < 1.5) continue;
      const nx = wxToX(n.x);
      const ny = wyToY(n.y);
      ctx.fillStyle = n.isTrader ? '#ffcf40' : FACTIONS[n.faction].primary;
      ctx.strokeStyle = '#0c0f0c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(nx, ny, n.isTrader ? 4.2 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Biome labels (placed cleanly in centers without overlap)
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    for (const b of BIOME_LIST) {
      const lx = wxToX((b.rect.x + b.rect.w / 2) * 32);
      const ly = wyToY((b.rect.y + b.rect.h / 2) * 32) - 8;
      ctx.strokeStyle = 'rgba(10, 14, 10, 0.9)';
      ctx.lineWidth = 3;
      ctx.strokeText(b.name.toUpperCase(), lx, ly);
      ctx.fillStyle = '#e8dfc2';
      ctx.fillText(b.name.toUpperCase(), lx, ly);
    }

    // Revealed building names at higher zoom with collision check
    if (zoom >= 1.7) {
      ctx.font = 'bold 8px monospace';
      const used: { x: number; y: number }[] = [];
      for (const b of data.buildings) {
        const lx = wxToX(b.x + b.w / 2);
        const ly = wyToY(b.y) - 5;
        if (used.some((u) => Math.abs(u.x - lx) < 58 && Math.abs(u.y - ly) < 12)) continue;
        used.push({ x: lx, y: ly });
        ctx.strokeStyle = 'rgba(8, 12, 8, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.strokeText(b.name, lx, ly);
        ctx.fillStyle = '#d4e0c8';
        ctx.fillText(b.name, lx, ly);
      }
    }

    // Active quest biome marker
    const mainQ = data.quests.find((q) => q.isMain && !q.claimed && q.targetBiome);
    if (mainQ && mainQ.targetBiome) {
      const tb = BIOME_LIST.find((b) => b.id === mainQ.targetBiome);
      if (tb) {
        const qx = wxToX((tb.rect.x + tb.rect.w / 2) * 32);
        const qy = wyToY((tb.rect.y + tb.rect.h / 2) * 32) + 8;
        ctx.strokeStyle = '#ffcf40';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(qx, qy, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffcf40';
        ctx.beginPath();
        ctx.arc(qx, qy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sarcophagus / Unit 4 iconic landmark badge
    const sarcX = wxToX(74 * 32);
    const sarcY = wyToY(6 * 32);
    ctx.fillStyle = 'rgba(0, 229, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(sarcX, sarcY, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#a8f6ff';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('☢ САРКОФАГ', sarcX, sarcY - 20);

    // Bright orange custom waypoint marker
    if (data.waypoint) {
      const wpx = wxToX(data.waypoint.x);
      const wpy = wyToY(data.waypoint.y);
      ctx.strokeStyle = '#ff8c24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wpx, wpy, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff8c24';
      ctx.beginPath();
      ctx.arc(wpx, wpy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Directional player arrow
    const px = wxToX(data.playerX);
    const py = wyToY(data.playerY);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(data.playerAngle);
    ctx.fillStyle = '#6cf07a';
    ctx.strokeStyle = '#091009';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [data, zoom, pan, showBlueprint]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      lx: e.clientX,
      ly: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || !canvasRef.current || showBlueprint) return;
    const dx = e.clientX - dragRef.current.lx;
    const dy = e.clientY - dragRef.current.ly;
    if (Math.hypot(e.clientX - dragRef.current.sx, e.clientY - dragRef.current.sy) > 6) {
      dragRef.current.moved = true;
    }
    dragRef.current.lx = e.clientX;
    dragRef.current.ly = e.clientY;
    const scale = Math.min(canvasRef.current.width / data.worldW, canvasRef.current.height / data.worldH) * zoom;
    setPan((prev) => ({
      x: Math.max(0, Math.min(data.worldW, prev.x - dx / scale)),
      y: Math.max(0, Math.min(data.worldH, prev.y - dy / scale)),
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasClick = dragRef.current.active && !dragRef.current.moved && !showBlueprint;
    dragRef.current.active = false;
    if (wasClick && onSetWaypoint && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * canvasRef.current.width;
      const cy = ((e.clientY - rect.top) / rect.height) * canvasRef.current.height;
      const scale = Math.min(canvasRef.current.width / data.worldW, canvasRef.current.height / data.worldH) * zoom;
      const wx = pan.x + (cx - canvasRef.current.width / 2) / scale;
      const wy = pan.y + (cy - canvasRef.current.height / 2) / scale;
      if (data.waypoint && Math.hypot(data.waypoint.x - wx, data.waypoint.y - wy) < 110) {
        onSetWaypoint(null);
      } else {
        onSetWaypoint(wx, wy);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.95, Math.min(3.5, z + (e.deltaY < 0 ? 0.25 : -0.25))));
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="relative rounded border border-[#3d4d37] overflow-hidden bg-[#141a13]">
        <canvas
          ref={canvasRef}
          width={680}
          height={420}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className="w-full h-[290px] sm:h-[360px] touch-none cursor-grab active:cursor-grabbing"
        />

        {/* Map Zoom & Center Controls */}
        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, z + 0.35))}
            className="w-8 h-8 rounded bg-[#141b14]/92 border border-[#4a5c44] flex items-center justify-center text-[#dce3d4] hover:border-[#e69b28] cursor-pointer"
            aria-label="Збільшити карту"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.95, z - 0.35))}
            className="w-8 h-8 rounded bg-[#141b14]/92 border border-[#4a5c44] flex items-center justify-center text-[#dce3d4] hover:border-[#e69b28] cursor-pointer"
            aria-label="Зменшити карту"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            onClick={centerOnPlayer}
            className="w-8 h-8 rounded bg-[#141b14]/92 border border-[#4a5c44] flex items-center justify-center text-[#6cf07a] hover:border-[#6cf07a] cursor-pointer"
            title="Центрувати на гравці"
          >
            <Crosshair size={14} />
          </button>
          {data.activeBuilding && (
            <button
              type="button"
              onClick={() => setShowBlueprint((s) => !s)}
              className={`w-8 h-8 rounded border flex items-center justify-center cursor-pointer ${
                showBlueprint
                  ? 'bg-[#0e3242] border-[#56e5ff] text-[#a8f6ff]'
                  : 'bg-[#141b14]/92 border-[#4a5c44] text-[#9ec7d4]'
              }`}
              title={showBlueprint ? 'Показати карту Зони' : 'Показати креслення будівлі'}
            >
              {showBlueprint ? <MapIcon size={14} /> : <Building2 size={14} />}
            </button>
          )}
          {data.waypoint && onSetWaypoint && (
            <button
              type="button"
              onClick={() => onSetWaypoint(null)}
              className="w-8 h-8 rounded bg-[#2b1a0c]/92 border border-[#ff8c24] flex items-center justify-center text-[#ffbd70] hover:bg-[#3d2510] cursor-pointer"
              title="Прибрати власну мітку"
            >
              <MapPinOff size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Tactical Map Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-mono text-[#aebaa6] px-1">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#6cf07a] inline-block" /> Гравець
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ff8c24] inline-block" /> Власна мітка (клік)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ffcf40] inline-block" /> Торговець / Квест
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#7a755f] inline-block border border-[#1b1f19]" /> Укриття
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#57e3ff]/70 inline-block" /> Аномалія
        </span>
        <span className="ml-auto text-[#7f8f77]">
          {showBlueprint ? 'Схема приміщення' : `Масштаб: ${Math.round(zoom * 100)}%`}
        </span>
      </div>
    </div>
  );
};
