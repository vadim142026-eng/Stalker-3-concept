import React, { useRef, useState } from 'react';
import { RotateCcw, Save, X } from 'lucide-react';
import { DEFAULT_HUD_LAYOUT } from '../game/config';
import { GameSettings, HUDElementId, HUDElementLayout } from '../game/types';

interface ControlEditorModalProps {
  settings: GameSettings;
  onSave: (next: GameSettings) => void;
  onClose: () => void;
}

const LABELS: Record<HUDElementId, string> = {
  move_stick: 'РУХ',
  aim_stick: 'ВОГОНЬ',
  btn_action: 'ДІЯ',
  btn_med: 'МЕД',
  btn_reload: 'R',
  btn_swap: 'ЗБР',
  btn_crouch: 'СТЕЛС',
  btn_bolt: 'БОЛТ',
  btn_detector: 'ДЕТ',
  btn_flash: 'ЛІХ',
};

export const ControlEditorModal: React.FC<ControlEditorModalProps> = ({ settings, onSave, onClose }) => {
  const [layout, setLayout] = useState<Record<HUDElementId, HUDElementLayout>>(() =>
    structuredClone(settings.controls.customLayout ?? DEFAULT_HUD_LAYOUT)
  );
  const [selectedId, setSelectedId] = useState<HUDElementId>('btn_flash');
  const dragRef = useRef<{
    id: HUDElementId;
    startX: number;
    startY: number;
    origOX: number;
    origOY: number;
  } | null>(null);

  const selected = layout[selectedId];

  const handlePointerDown = (id: HUDElementId, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setSelectedId(id);
    const el = layout[id];
    dragRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      origOX: el.offsetX,
      origOY: el.offsetY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const cur = layout[d.id];
    const nextOX =
      cur.anchor === 'bottom-left'
        ? Math.max(32, Math.min(480, d.origOX + dx))
        : Math.max(32, Math.min(480, d.origOX - dx));
    const nextOY = Math.max(32, Math.min(380, d.origOY - dy));
    setLayout((prev) => ({
      ...prev,
      [d.id]: { ...prev[d.id], offsetX: Math.round(nextOX), offsetY: Math.round(nextOY) },
    }));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleReset = () => {
    setLayout(structuredClone(DEFAULT_HUD_LAYOUT));
  };

  const handleSave = () => {
    onSave({
      ...settings,
      controls: {
        ...settings.controls,
        customLayout: layout,
      },
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] select-none overflow-hidden">
      {/* Subtle tactical alignment grid */}
      <div
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, #3a4a34 1px, transparent 1px), linear-gradient(to bottom, #3a4a34 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      {/* Top editor control bar */}
      <div className="relative z-10 max-w-lg mx-auto mt-3 mx-3 sm:mx-auto p-3 rounded border border-[#e69b28]/65 bg-[#0f1410]/96 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#e69b28]">
              РЕДАКТОР КЕРУВАННЯ
            </div>
            <div className="text-[10px] font-mono text-[#9ba892]">
              Перетягуйте кнопки та джойстики · Вибрано: <b className="text-white">{LABELS[selectedId]}</b>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded border border-[#3a4536] text-[#cbd4c6] hover:bg-[#1e261c] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-[10px] font-mono text-[#cbd4c6] mb-3">
          <label className="flex flex-col gap-1">
            <span>Розмір: {Math.round(selected.scale * 100)}%</span>
            <input
              type="range"
              min={70}
              max={140}
              value={Math.round(selected.scale * 100)}
              onChange={(e) =>
                setLayout((prev) => ({
                  ...prev,
                  [selectedId]: { ...prev[selectedId], scale: Number(e.target.value) / 100 },
                }))
              }
              className="accent-[#e69b28]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>Прозорість: {Math.round(selected.opacity * 100)}%</span>
            <input
              type="range"
              min={30}
              max={100}
              value={Math.round(selected.opacity * 100)}
              onChange={(e) =>
                setLayout((prev) => ({
                  ...prev,
                  [selectedId]: { ...prev[selectedId], opacity: Number(e.target.value) / 100 },
                }))
              }
              className="accent-[#e69b28]"
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded bg-[#364d2c] border border-[#6cf07a]/70 text-[#d8f7dc] text-xs font-bold uppercase tracking-wider hover:bg-[#415e35] cursor-pointer"
          >
            <Save size={14} /> Зберегти розкладку
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#232922] border border-[#4a5443] text-[#d6ccb4] text-xs font-mono uppercase hover:bg-[#2c342b] cursor-pointer"
          >
            <RotateCcw size={13} /> Скинути
          </button>
        </div>
      </div>

      {/* Draggable HUD preview elements */}
      {(Object.values(layout) as HUDElementLayout[]).map((el) => {
        const isStick = el.id === 'move_stick' || el.id === 'aim_stick';
        const isSelected = el.id === selectedId;
        const size = isStick ? 96 : 42;
        const posStyle: React.CSSProperties =
          el.anchor === 'bottom-left'
            ? {
                left: `${el.offsetX - size / 2}px`,
                bottom: `${el.offsetY - size / 2}px`,
              }
            : {
                right: `${el.offsetX - size / 2}px`,
                bottom: `${el.offsetY - size / 2}px`,
              };

        return (
          <button
            key={el.id}
            type="button"
            onPointerDown={(e) => handlePointerDown(el.id, e)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              ...posStyle,
              width: `${size}px`,
              height: `${size}px`,
              opacity: el.opacity,
              transform: `scale(${el.scale})`,
            }}
            className={`absolute rounded-full touch-none flex items-center justify-center font-bold font-mono text-[10px] border-2 cursor-move ${
              el.id === 'aim_stick'
                ? 'bg-[#63221d]/65 border-[#e86b5e] text-[#ffd4cf]'
                : isStick
                ? 'bg-[#263024]/65 border-[#95ad88] text-[#dce6d5]'
                : 'tactical-btn text-[#efe3be]'
            } ${isSelected ? 'ring-2 ring-[#ffcf40] ring-offset-2 ring-offset-black' : ''}`}
          >
            {LABELS[el.id]}
          </button>
        );
      })}
    </div>
  );
};
