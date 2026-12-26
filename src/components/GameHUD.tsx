import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Home,
  Droplet,
  Crosshair,
  Flashlight,
  Radar,
  ShieldAlert,
  X,
  Hand,
  Cross,
  RotateCw,
  Repeat,
  Footprints,
  CircleDot,
  Radio,
  Eye,
  Navigation,
  Pill,
  Utensils,
  Zap,
  Bandage,
} from 'lucide-react';
import { DEFAULT_HUD_LAYOUT, DETECTORS, FACTIONS, ITEMS, WEAPONS } from '../game/config';
import { GameEngine } from '../game/engine';
import { GameSettings, HUDElementId, HUDStateSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HUDStateSnapshot;
  settings: GameSettings;
  engine: GameEngine;
  onOpenPDA: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  settings,
  engine,
  onOpenPDA,
  onPause,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const [isTouchOrCompact, setIsTouchOrCompact] = useState(false);

  // Multitouch virtual joystick state
  const moveTouchId = useRef<number | null>(null);
  const aimTouchId = useRef<number | null>(null);
  const movePadRef = useRef<HTMLDivElement | null>(null);
  const aimPadRef = useRef<HTMLDivElement | null>(null);
  const [moveKnob, setMoveKnob] = useState({ x: 0, y: 0 });
  const [aimKnob, setAimKnob] = useState({ x: 0, y: 0 });
  const [pressedBtn, setPressedBtn] = useState<string | null>(null);
  const touchHandledRef = useRef<number>(0);

  const triggerActionBtn = (id: string, fn: () => void, isTouch: boolean) => {
    if (isTouch) {
      touchHandledRef.current = performance.now();
      setPressedBtn(id);
      fn();
      window.setTimeout(() => setPressedBtn((cur) => (cur === id ? null : cur)), 130);
    } else if (performance.now() - touchHandledRef.current > 350) {
      fn();
    }
  };

  useEffect(() => {
    engine.setMinimapCanvas(minimapRef.current);
    return () => engine.setMinimapCanvas(null);
  }, [engine]);

  useEffect(() => {
    const check = () => {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchOrCompact(hasTouch || window.innerWidth <= 900);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const handleStickMove = (
    clientX: number,
    clientY: number,
    pad: HTMLDivElement | null,
    isMove: boolean
  ) => {
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    const dead = Math.hypot(nx, ny) < 0.14;
    if (isMove) {
      setMoveKnob({ x: dx, y: dy });
      engine.setMoveStick(dead ? 0 : nx, dead ? 0 : ny);
    } else {
      setAimKnob({ x: dx, y: dy });
      const firing = Math.hypot(nx, ny) > 0.45;
      engine.setAimStick(dead ? 0 : nx, dead ? 0 : ny, firing);
    }
  };

  const onMoveTouchStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    if (!t || moveTouchId.current !== null) return;
    moveTouchId.current = t.identifier;
    handleStickMove(t.clientX, t.clientY, movePadRef.current, true);
  };

  const onMoveTouchMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === moveTouchId.current) {
        handleStickMove(t.clientX, t.clientY, movePadRef.current, true);
      }
    }
  };

  const onMoveTouchEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === moveTouchId.current) {
        moveTouchId.current = null;
        setMoveKnob({ x: 0, y: 0 });
        engine.setMoveStick(0, 0);
      }
    }
  };

  const onAimTouchStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    if (!t || aimTouchId.current !== null) return;
    aimTouchId.current = t.identifier;
    handleStickMove(t.clientX, t.clientY, aimPadRef.current, false);
  };

  const onAimTouchMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === aimTouchId.current) {
        handleStickMove(t.clientX, t.clientY, aimPadRef.current, false);
      }
    }
  };

  const onAimTouchEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === aimTouchId.current) {
        aimTouchId.current = null;
        setAimKnob({ x: 0, y: 0 });
        engine.setAimStick(0, 0, false);
      }
    }
  };

  const hudOpacity = settings.controls.hudOpacity / 100;
  const hudLayout = settings.controls.customLayout ?? DEFAULT_HUD_LAYOUT;
  const dialogueOpen = Boolean(hud.activeDialogue);
  const detectorName = (DETECTORS[hud.playerEquipped.detector] ?? DETECTORS.echo).name;

  const getElStyle = (id: HUDElementId, size: number): React.CSSProperties => {
    const el = hudLayout[id] ?? DEFAULT_HUD_LAYOUT[id];
    const base: React.CSSProperties =
      el.anchor === 'bottom-left'
        ? { left: `${el.offsetX - size / 2}px`, bottom: `${el.offsetY - size / 2}px` }
        : { right: `${el.offsetX - size / 2}px`, bottom: `${el.offsetY - size / 2}px` };
    return {
      ...base,
      width: `${size}px`,
      height: `${size}px`,
      opacity: el.opacity,
      transform: `scale(${el.scale})`,
    };
  };

  const actionButtons: {
    id: HUDElementId;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    activeClass: string;
    onPress: () => void;
    badge?: string;
  }[] = [
    {
      id: 'btn_action',
      label: 'ДІЯ',
      icon: Hand,
      activeClass: hud.contextPrompt ? 'tactical-btn-active-amber animate-soft-pulse' : '',
      onPress: () => engine.interact(),
    },
    {
      id: 'btn_med',
      label: 'МЕД',
      icon: Cross,
      activeClass: hud.medkitCount > 0 ? 'tactical-btn-red' : 'opacity-65',
      onPress: () => engine.useQuickMedkit(),
      badge: hud.medkitCount > 0 ? String(hud.medkitCount) : undefined,
    },
    {
      id: 'btn_reload',
      label: 'R',
      icon: RotateCw,
      activeClass: hud.weaponJammed ? 'tactical-btn-active-amber animate-soft-pulse' : '',
      onPress: () => engine.startReload(),
    },
    {
      id: 'btn_swap',
      label: 'ЗБР',
      icon: Repeat,
      activeClass: '',
      onPress: () => engine.switchWeapon(),
    },
    {
      id: 'btn_crouch',
      label: 'СТЕЛС',
      icon: Footprints,
      activeClass: hud.crouching ? 'tactical-btn-active-green' : '',
      onPress: () => engine.toggleCrouch(),
    },
    {
      id: 'btn_bolt',
      label: 'БОЛТ',
      icon: CircleDot,
      activeClass: '',
      onPress: () => engine.throwBolt(),
    },
    {
      id: 'btn_detector',
      label: 'ДЕТ',
      icon: Radar,
      activeClass: hud.detectorActive ? 'tactical-btn-active-green' : '',
      onPress: () => engine.toggleDetector(),
    },
    {
      id: 'btn_flash',
      label: 'ЛІХ',
      icon: Flashlight,
      activeClass: hud.flashlightOn ? 'tactical-btn-active-amber' : '',
      onPress: () => engine.toggleFlashlight(),
    },
  ];

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3"
      style={{ opacity: hudOpacity }}
    >
      {/* Subtle green heal shimmer vignette pulse */}
      {hud.healPulse > 0 && (
        <div
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            opacity: Math.min(0.75, hud.healPulse * 0.75),
            boxShadow: 'inset 0 0 90px 18px rgba(82, 232, 114, 0.42)',
          }}
        />
      )}

      {/* Green phosphor dual-tube NVG overlay */}
      {hud.nvgOn && <div className="nvg-overlay fixed inset-0 z-[4]" />}

      {/* Short horror glitch flash on unknown_entity encounter */}
      {hud.horrorGlitch > 0 && (
        <div
          className="horror-glitch-overlay fixed inset-0 z-[25]"
          style={{ opacity: Math.min(0.85, hud.horrorGlitch * 1.4) }}
        />
      )}

      {/* Screen-edge directional orange custom waypoint arrow */}
      {hud.waypointArrow?.visible && !dialogueOpen && (
        <div
          className="pointer-events-none fixed z-20 flex flex-col items-center gap-0.5"
          style={{
            left: `${hud.waypointArrow.x}px`,
            top: `${hud.waypointArrow.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div
            className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#ff8c24] bg-[#241305]/90 text-[#ffbd70] shadow-[0_0_12px_rgba(255,140,36,0.65)]"
            style={{ transform: `rotate(${hud.waypointArrow.angle + Math.PI / 2}rad)` }}
          >
            <Navigation size={14} className="fill-current" />
          </div>
          <span className="rounded bg-black/80 px-1 py-0.5 text-[9px] font-bold text-[#ffbe76] tabular-nums">
            {hud.waypointArrow.distMeters}м
          </span>
        </div>
      )}

      {/* Thin top proximity building-name hint (replaces roof text labels) */}
      {hud.nearBuildingName && !hud.inShelter && !dialogueOpen && (
        <div className="pointer-events-none fixed left-1/2 top-2.5 z-20 -translate-x-1/2 border border-[#e69b28]/60 bg-[#121712]/88 px-3 py-1 text-[11px] font-bold tracking-wider text-[#f3dca2] shadow-lg backdrop-blur-[1px]">
          <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#5cd65c] align-middle" />
          {hud.nearBuildingName}
        </div>
      )}

      {/* Top Row */}
      <div className={`flex items-start justify-between gap-2 transition-opacity ${dialogueOpen ? 'opacity-25' : ''}`}>
        {/* Top-Left Vitals & Status Cluster */}
        <div className="flex flex-col gap-1.5">
          <div className="pda-frame flex flex-col gap-1 px-2.5 py-2 min-w-[178px]">
            {/* HP bar with ghost drain */}
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-6 font-bold text-[#ff766b]">HP</span>
              <div className="relative h-2.5 flex-1 bg-[#101410] border border-[#323d30]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#8c322b]"
                  style={{ width: `${Math.max(0, Math.min(100, hud.hpGhost))}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#d9483b]"
                  style={{ width: `${Math.max(0, Math.min(100, hud.hp))}%` }}
                />
              </div>
              <span className="w-7 text-right font-bold tabular-nums">{hud.hp}</span>
            </div>
            {/* Stamina bar */}
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-6 font-bold text-[#72e072]">СТ</span>
              <div className="relative h-2 flex-1 bg-[#101410] border border-[#323d30]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#5cd65c]"
                  style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
                />
              </div>
              <span className="w-7 text-right tabular-nums">{hud.stamina}</span>
            </div>
            {/* Radiation bar */}
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-6 font-bold text-[#f2d04b]">РАД</span>
              <div className="relative h-2 flex-1 bg-[#101410] border border-[#323d30]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#e6c229]"
                  style={{ width: `${Math.max(0, Math.min(100, hud.radiation))}%` }}
                />
              </div>
              <span className="w-7 text-right tabular-nums">{hud.radiation}</span>
            </div>
            {/* Hunger bar */}
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-6 font-bold text-[#e69b28]">ЇЖА</span>
              <div className="relative h-2 flex-1 bg-[#101410] border border-[#323d30]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#d9842b]"
                  style={{ width: `${Math.max(0, Math.min(100, hud.hunger))}%` }}
                />
              </div>
              <span className="w-7 text-right tabular-nums">{hud.hunger}</span>
            </div>
          </div>

          {/* Location, Time, Ammo, Shelter & Bleeding cues */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <span className="bg-[rgba(18,23,18,0.86)] border border-[var(--pda-border)] px-2 py-0.5 font-semibold text-[var(--pda-text)]">
              {hud.biomeName} · {hud.timeStr}
            </span>
            <span className="bg-[rgba(18,23,18,0.86)] border border-[var(--pda-border)] px-2 py-0.5 text-[#a7c2c4]">
              {hud.weatherLabel}
            </span>
            <span className="bg-[rgba(18,23,18,0.86)] border border-[var(--pda-border)] px-2 py-0.5 text-[var(--pda-amber)] font-bold">
              {hud.weaponName} {hud.weaponMag}/{hud.weaponReserve}
              {hud.ammoType === 'ap' ? ' AP' : ''}
            </span>
            {hud.inShelter && (
              <span className="flex items-center gap-1 bg-[#172e17] border border-[var(--pda-green)] px-2 py-0.5 text-[10px] font-bold text-[var(--pda-green)]">
                <Home size={11} /> УКРИТТЯ
              </span>
            )}
            {hud.bleeding && (
              <span className="flex items-center gap-1 bg-[#3d1714] border border-[var(--pda-red)] px-2 py-0.5 text-[10px] font-bold text-[#ff8e85]">
                <Droplet size={11} /> КРОВОТЕЧА
              </span>
            )}
            {hud.weaponJammed && (
              <span className="bg-[#3d2810] border border-[var(--pda-amber)] px-2 py-0.5 text-[10px] font-bold text-[#ffd27d]">
                КЛИН [R]
              </span>
            )}
          </div>

          {/* Emission alert bar */}
          {(hud.emissionPhase === 'warning' || hud.emissionPhase === 'active') && (
            <div className="flex items-center gap-2 border border-[#d9483b] bg-[rgba(70,15,12,0.92)] px-2.5 py-1 text-xs font-bold text-[#ffc9c2] tabular-nums">
              <ShieldAlert size={14} />
              <span>
                {hud.emissionPhase === 'warning'
                  ? `УВАГА: ВИКИД ЗА ${hud.emissionTimer}с — ШУКАЙТЕ УКРИТТЯ!`
                  : `ВИКИД АКТИВНИЙ (${hud.emissionTimer}с) · ${hud.inShelter ? 'ВИ В БЕЗПЕЦІ' : 'НЕГАЙНО В БУДІВЛЮ!'}`}
              </span>
            </div>
          )}

          {/* Event messages */}
          <div className="flex flex-col gap-1 max-w-xs">
            {hud.messages.map((m) => (
              <div
                key={m.id}
                className="px-2 py-0.5 text-[11px] font-semibold bg-[rgba(14,18,14,0.8)] border-l-2"
                style={{
                  borderColor:
                    m.tone === 'danger'
                      ? '#d9483b'
                      : m.tone === 'warn'
                      ? '#e69b28'
                      : m.tone === 'success'
                      ? '#5cd65c'
                      : '#46b8d9',
                }}
              >
                {m.text}
              </div>
            ))}
          </div>
        </div>

        {/* Top-Right Minimap (tap opens PDA) + Utility Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Увімкнути звук' : 'Вимкнути звук'}
              onClick={(e) => {
                e.currentTarget.blur();
                engine.toggleMute();
              }}
              className="pda-btn flex h-8 w-8 items-center justify-center"
            >
              {hud.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Пауза"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="pda-btn flex h-8 w-8 items-center justify-center"
            >
              <Pause size={15} />
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPDA();
            }}
            aria-label="Відкрити ПДА"
            className="pda-frame overflow-hidden p-0.5 hover:border-[var(--pda-amber)]"
          >
            <canvas ref={minimapRef} width={104} height={104} className="block pixel-canvas" />
            <div className="bg-[#141914] py-0.5 text-center text-[9px] font-bold tracking-wider text-[var(--pda-amber)]">
              {hud.activeBuildingId ? 'КРЕСЛЕННЯ [TAB]' : 'ПДА [TAB]'}
            </div>
          </button>

          {hud.hasNvg && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                engine.toggleNvg();
              }}
              className={`flex w-[112px] items-center justify-center gap-1 border px-2 py-1 text-[10px] font-bold tracking-wide cursor-pointer ${
                hud.nvgOn
                  ? 'border-[#5eff72] bg-[#103016] text-[#9affaa] shadow-[0_0_10px_rgba(94,255,114,0.45)]'
                  : 'border-[var(--pda-border)] bg-[rgba(18,23,18,0.88)] text-[#a9baa5] hover:border-[#5eff72]'
              }`}
              title="Перемкнути ПНБ [N]"
            >
              <Eye size={12} />
              <span>{hud.nvgOn ? 'ПНБ: УВІМК' : 'ПНБ [N]'}</span>
            </button>
          )}

          {/* Compact Detector Panel when equipped */}
          {hud.detectorActive && (
            <div className="pda-frame flex w-[112px] flex-col gap-1 p-1.5 text-[10px]">
              <div className="flex items-center justify-between text-[var(--pda-blue)] font-bold">
                <span className="flex items-center gap-1 truncate">
                  <Radar size={11} className="shrink-0" /> {detectorName.replace(/[«»]/g, '')}
                </span>
                <span className="tabular-nums">
                  {hud.detectorNearestDist < 320 ? `${hud.detectorNearestDist}м` : '---'}
                </span>
              </div>
              <div className="h-2 bg-[#0d1212] border border-[#2f4547]">
                <div
                  className="h-full bg-[#4ee6ff]"
                  style={{ width: `${Math.round(hud.detectorSignal * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Compact Stalker Radio Pill when turned on */}
          {hud.radioOn && (
            <div className="pda-frame flex w-[142px] flex-col gap-1 border-[#a8823c] bg-[#1a1610]/92 p-1.5 text-[9px]">
              <div className="flex items-center justify-between gap-1 text-[#f2c464] font-bold">
                <span className="flex items-center gap-1 truncate">
                  <Radio size={11} className="shrink-0 animate-pulse" />
                  <span>ВЕГА</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => engine.cycleRadioMode()}
                    className="border border-[#6e5832] bg-[#2a2216] px-1 py-0.5 text-[8px] font-bold text-[#ffe3a3] hover:border-[#e69b28]"
                    title="Змінити хвилю"
                  >
                    {hud.radioMode === 'guitar' ? 'ГІТ' : hud.radioMode === 'static' ? 'ЕФІР' : 'МІКС'}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => engine.toggleRadio()}
                    aria-label="Вимкнути радіо"
                    className="border border-[#5c4338] bg-[#2b1a16] px-1 py-0.5 text-[8px] text-[#ffb8ae] hover:border-[#d9483b]"
                  >
                    ×
                  </button>
                </div>
              </div>
              <div className="truncate text-[8.5px] text-[#cfc2a3]">{hud.radioTrackName}</div>
            </div>
          )}
        </div>
      </div>

      {/* Center Context Prompt & Desktop Quick Strip */}
      {!dialogueOpen && (
        <div className="flex flex-col items-center gap-2 pb-1">
          {hud.contextPrompt && !hud.activeLoot && !hud.activeTrade && !hud.activeBoard && (
            <button
              type="button"
              onClick={() => engine.interact()}
              className="pointer-events-auto pda-btn-primary animate-soft-pulse px-4 py-1.5 text-xs tracking-wide"
            >
              [E] {hud.contextPrompt.label}
            </button>
          )}

          {/* 5-Slot Quick-Bar Inventory (keys 1-5 or single tap) */}
          <div className="pointer-events-auto flex items-center gap-1 bg-[rgba(14,19,14,0.9)] border border-[#445440] p-1 shadow-lg">
            {hud.quickBar.map((slot, idx) => {
              const Icon =
                slot.id === 'medkit'
                  ? Cross
                  : slot.id === 'bandage'
                  ? Bandage
                  : slot.id === 'antirad'
                  ? Pill
                  : slot.id === 'canned_food'
                  ? Utensils
                  : Zap;
              const colorCls =
                slot.id === 'medkit'
                  ? 'text-[#ff786e]'
                  : slot.id === 'bandage'
                  ? 'text-[#ebe3d5]'
                  : slot.id === 'antirad'
                  ? 'text-[#5cd6f2]'
                  : slot.id === 'canned_food'
                  ? 'text-[#f2ad54]'
                  : 'text-[#66e6d8]';
              return (
                <button
                  key={slot.id}
                  type="button"
                  tabIndex={-1}
                  disabled={slot.qty <= 0}
                  onClick={() => engine.useQuickSlot(idx)}
                  title={`${slot.label} [${slot.keyHint}]`}
                  className={`relative flex h-10 w-11 flex-col items-center justify-center border transition-colors ${
                    slot.qty > 0
                      ? 'border-[#4a5c44] bg-[#1a2219] hover:border-[var(--pda-amber)] cursor-pointer'
                      : 'border-[#2c342a] bg-[#111511] opacity-40 cursor-not-allowed'
                  }`}
                >
                  <span className="absolute left-0.5 top-0 text-[8px] font-bold text-[#95a68e]">
                    {slot.keyHint}
                  </span>
                  <Icon size={14} className={colorCls} />
                  <span className="text-[8px] font-bold text-[#f0dca8] tabular-nums">×{slot.qty}</span>
                </button>
              );
            })}
          </div>

          {/* Bottom Desktop Quick Strip (hidden on touch/compact where radial arc buttons appear) */}
          {!isTouchOrCompact && (
            <div className="pointer-events-auto flex items-center gap-1.5 bg-[rgba(16,21,16,0.86)] border border-[var(--pda-border)] px-2 py-1 text-[10px]">
              <button type="button" tabIndex={-1} onClick={() => engine.throwBolt()} className="pda-btn px-2 py-1">
                G Болт
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => engine.toggleDetector()}
                className={`px-2 py-1 ${hud.detectorActive ? 'pda-btn-green' : 'pda-btn'}`}
              >
                F Детектор
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => engine.toggleFlashlight()}
                className={`flex items-center gap-1 px-2 py-1 ${hud.flashlightOn ? 'pda-btn-primary' : 'pda-btn'}`}
              >
                <Flashlight size={11} /> L Ліхтар
              </button>
              {hud.hasNvg && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => engine.toggleNvg()}
                  className={`flex items-center gap-1 px-2 py-1 ${hud.nvgOn ? 'pda-btn-green' : 'pda-btn'}`}
                >
                  <Eye size={11} /> N ПНБ
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={() => engine.toggleCrouch()}
                className={`px-2 py-1 ${hud.crouching ? 'pda-btn-green' : 'pda-btn'}`}
              >
                C Стелс
              </button>
              <button type="button" tabIndex={-1} onClick={() => engine.useQuickMedkit()} className="pda-btn px-2 py-1">
                Q Мед ({hud.medkitCount})
              </button>
              <button type="button" tabIndex={-1} onClick={() => engine.startReload()} className="pda-btn px-2 py-1">
                R Перезарядка
              </button>
              <button type="button" tabIndex={-1} onClick={() => engine.switchWeapon()} className="pda-btn px-2 py-1">
                X Зброя
              </button>
              {hud.hasRadio && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => engine.toggleRadio()}
                  className={`flex items-center gap-1 px-2 py-1 ${hud.radioOn ? 'pda-btn-primary' : 'pda-btn'}`}
                >
                  <Radio size={11} /> V Радіо
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Multitouch Controls — custom-layout-driven non-overlapping radial arc */}
      {isTouchOrCompact && !dialogueOpen && (
        <div className="pointer-events-none fixed inset-0 z-10">
          {/* Left virtual movement joystick */}
          <div
            ref={movePadRef}
            data-hud-id="move_stick"
            onTouchStart={onMoveTouchStart}
            onTouchMove={onMoveTouchMove}
            onTouchEnd={onMoveTouchEnd}
            onTouchCancel={onMoveTouchEnd}
            style={getElStyle('move_stick', 96)}
            className="pointer-events-auto absolute rounded-full border-2 border-[var(--pda-border-bright)] bg-[rgba(20,26,20,0.48)] shadow-[inset_0_0_16px_rgba(0,0,0,0.65)]"
          >
            <div
              className="absolute left-1/2 top-1/2 h-10 w-10 rounded-full border border-[var(--pda-amber)] bg-[rgba(230,155,40,0.4)] shadow-md"
              style={{ transform: `translate(calc(-50% + ${moveKnob.x}px), calc(-50% + ${moveKnob.y}px))` }}
            />
          </div>

          {/* Right virtual aim/fire joystick */}
          <div
            ref={aimPadRef}
            data-hud-id="aim_stick"
            onTouchStart={onAimTouchStart}
            onTouchMove={onAimTouchMove}
            onTouchEnd={onAimTouchEnd}
            onTouchCancel={onAimTouchEnd}
            style={getElStyle('aim_stick', 96)}
            className="pointer-events-auto absolute rounded-full border-2 border-[var(--pda-red)] bg-[rgba(40,18,16,0.52)] shadow-[inset_0_0_16px_rgba(0,0,0,0.65)]"
          >
            <div
              className="flex items-center justify-center absolute left-1/2 top-1/2 h-10 w-10 rounded-full border border-[#ff766b] bg-[rgba(217,72,59,0.48)] shadow-md"
              style={{ transform: `translate(calc(-50% + ${aimKnob.x}px), calc(-50% + ${aimKnob.y}px))` }}
            >
              <Crosshair size={16} className="text-[#ffd2cd]" />
            </div>
          </div>

          {/* Radial Arc Tactical Action Buttons (guaranteed non-overlapping) */}
          {actionButtons.map(({ id, label, icon: Icon, activeClass, onPress, badge }) => (
            <button
              key={id}
              type="button"
              data-hud-id={id}
              aria-label={label}
              onTouchStart={(e) => {
                e.stopPropagation();
                triggerActionBtn(id, onPress, true);
              }}
              onClick={() => triggerActionBtn(id, onPress, false)}
              style={getElStyle(id, 44)}
              className={`pointer-events-auto absolute flex flex-col items-center justify-center rounded-full tactical-btn select-none ${activeClass} ${
                pressedBtn === id ? 'brightness-125' : ''
              }`}
            >
              <Icon size={14} className="shrink-0" />
              <span className="mt-0.5 text-[7.5px] font-bold leading-none tracking-tight">{label}</span>
              {badge && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#e69b28] px-0.5 text-[8px] font-extrabold text-black shadow">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Loot Container Modal */}
      {hud.activeLoot && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-3">
          <div className="pda-frame w-full max-w-sm p-3 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--pda-border)] pb-2">
              <span className="font-bold text-[var(--pda-amber)]">{hud.activeLoot.label}</span>
              <button
                type="button"
                aria-label="Закрити вікно луту"
                onClick={() => engine.closeLoot()}
                className="pda-btn h-7 w-7 flex items-center justify-center"
              >
                <X size={14} />
              </button>
            </div>
            <div className="my-2.5 space-y-1.5">
              <div className="flex justify-between border border-[var(--pda-border)] bg-[#141914] px-2.5 py-1.5">
                <span>Гроші</span>
                <span className="font-bold text-[var(--pda-amber)] tabular-nums">+{hud.activeLoot.money} RU</span>
              </div>
              {hud.activeLoot.items.map((it) => (
                <div
                  key={it.id}
                  className="flex justify-between border border-[var(--pda-border)] bg-[#141914] px-2.5 py-1.5"
                >
                  <span>{ITEMS[it.id].name}</span>
                  <span className="font-bold tabular-nums">×{it.qty}</span>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => engine.takeAllLoot()} className="pda-btn-primary w-full py-2 font-bold">
              Забрати все [E]
            </button>
          </div>
        </div>
      )}

      {/* NPC Trade / Dialogue / Quest Modal */}
      {hud.activeTrade && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-3">
          <div className="pda-frame flex max-h-[88vh] w-full max-w-2xl flex-col text-xs">
            <div className="flex items-center justify-between border-b border-[var(--pda-border)] bg-[#141914] px-3 py-2">
              <div>
                <span className="font-bold text-[var(--pda-amber)]">{hud.activeTrade.npcName}</span>
                <span className="ml-2 text-[var(--pda-muted)]">
                  {FACTIONS[hud.activeTrade.faction].name}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-[var(--pda-green)] tabular-nums">{hud.money} RU</span>
                <button
                  type="button"
                  aria-label="Закрити торгівлю"
                  onClick={() => engine.closeTrade()}
                  className="pda-btn h-7 w-7 flex items-center justify-center"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="border-b border-[var(--pda-border)] bg-[#181e18] px-3 py-2 text-[var(--pda-text)]">
              «{hud.activeTrade.dialog}»
            </div>

            <div className="pda-scroll grid flex-1 gap-3 p-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="font-bold text-[var(--pda-amber)]">КУПИТИ</div>
                {hud.activeTrade.stock.map((s) => (
                  <div
                    key={s.itemId}
                    className="flex items-center justify-between border border-[var(--pda-border)] bg-[#141914] px-2 py-1.5"
                  >
                    <span>
                      {ITEMS[s.itemId].name} {ITEMS[s.itemId].category === 'ammo' ? '(×20)' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => engine.buyItem(s.itemId)}
                      className="pda-btn px-2 py-0.5 text-[10px] font-bold text-[var(--pda-amber)] tabular-nums"
                    >
                      {s.price} RU
                    </button>
                  </div>
                ))}
                {hud.activeTrade.weaponStock.length > 0 && (
                  <>
                    <div className="pt-2 font-bold text-[var(--pda-blue)]">ЗБРОЯ</div>
                    {hud.activeTrade.weaponStock.map((wid) => {
                      const owned = hud.playerWeapons.some((w) => w.id === wid);
                      return (
                        <div
                          key={wid}
                          className="flex items-center justify-between border border-[var(--pda-border)] bg-[#141914] px-2 py-1.5"
                        >
                          <span>{WEAPONS[wid].name}</span>
                          <button
                            type="button"
                            disabled={owned}
                            onClick={() => engine.buyWeapon(wid)}
                            className="pda-btn px-2 py-0.5 text-[10px] font-bold tabular-nums"
                          >
                            {owned ? 'Є' : `${WEAPONS[wid].price} RU`}
                          </button>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-bold text-[var(--pda-green)]">ПРОДАТИ З РЮКЗАКА</div>
                {hud.playerInventory.map((it) => {
                  const price = Math.round(ITEMS[it.id].price * 0.65 * (1 + hud.beltStats.carryBonus));
                  return (
                    <div
                      key={it.id}
                      className="flex items-center justify-between border border-[var(--pda-border)] bg-[#141914] px-2 py-1.5"
                    >
                      <span>
                        {ITEMS[it.id].name} ×{it.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => engine.sellItem(it.id)}
                        className="pda-btn-green px-2 py-0.5 text-[10px] font-bold tabular-nums"
                      >
                        +{price} RU
                      </button>
                    </div>
                  );
                })}
                {hud.activeTrade.quest && (
                  <div className="mt-3 border border-[var(--pda-amber)] bg-[#231d14] p-2">
                    <div className="font-bold text-[var(--pda-amber)]">{hud.activeTrade.quest.title}</div>
                    <div className="mt-0.5 text-[10px] text-[var(--pda-text)]">
                      {hud.activeTrade.quest.description}
                    </div>
                    {hud.activeTrade.quest.completed && !hud.activeTrade.quest.claimed && (
                      <button
                        type="button"
                        onClick={() => engine.claimQuestReward(hud.activeTrade!.quest!.id)}
                        className="pda-btn-primary mt-2 w-full py-1 text-[10px]"
                      >
                        Отримати {hud.activeTrade.quest.rewardMoney} RU
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
