import React, { useMemo, useState } from 'react';
import {
  Map as MapIcon,
  Backpack,
  ClipboardList,
  Shield,
  Menu as MenuIcon,
  X,
  Save,
  Zap,
  Settings,
  LogOut,
  Cross,
  Utensils,
  Wrench,
  Crosshair,
  Sparkles,
  KeyRound,
  HardHat,
  Radar,
  Trash2,
  Radio,
  Eye,
  Skull,
} from 'lucide-react';
import {
  ACTS,
  ARMORS,
  ARTIFACTS,
  BACKPACKS,
  DETECTORS,
  FACTIONS,
  HELMETS,
  ITEMS,
  MUTANT_DEFS,
  WEAPONS,
} from '../game/config';
import { ArtifactId, FactionId, HUDStateSnapshot, ItemDef, ItemId, MutantType } from '../game/types';
import { GameEngine } from '../game/engine';
import { TopoMap } from './TopoMap';
import { StalkerPaperDoll } from './StalkerPaperDoll';

interface PDAModalProps {
  hud: HUDStateSnapshot;
  engine: GameEngine;
  onClose: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
}

type PDATab = 'map' | 'inventory' | 'quests' | 'factions' | 'menu';

const CATEGORY_ICON: Record<ItemDef['category'], React.ComponentType<{ size?: number; className?: string }>> = {
  med: Cross,
  food: Utensils,
  repair: Wrench,
  ammo: Crosshair,
  artifact: Sparkles,
  quest: KeyRound,
  helmet: HardHat,
  armor: Shield,
  backpack: Backpack,
  detector: Radar,
  radio: Radio,
  nvg: Eye,
};

export const PDAModal: React.FC<PDAModalProps> = ({
  hud,
  engine,
  onClose,
  onOpenSettings,
  onReturnTitle,
}) => {
  const [tab, setTab] = useState<PDATab>('map');
  const [selectedItemId, setSelectedItemId] = useState<ItemId | null>(null);

  const mapData = useMemo(() => {
    if (tab !== 'map') return null;
    return engine.getWorldMapData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, hud.playerX, hud.playerY, hud.playerAngle, engine]);

  const activeWeapon = hud.playerWeapons[hud.equippedWeaponIdx] ?? hud.playerWeapons[0];
  const helmetDef = HELMETS[hud.playerEquipped.helmet] ?? HELMETS.hood;
  const armorDef = ARMORS[hud.playerEquipped.armor] ?? ARMORS.leather_jacket;
  const packDef = BACKPACKS[hud.playerEquipped.backpack] ?? BACKPACKS.canvas_bag;
  const detectorDef = DETECTORS[hud.playerEquipped.detector] ?? DETECTORS.echo;

  const selectedInv = hud.playerInventory.find((it) => it.id === selectedItemId) ?? hud.playerInventory[0] ?? null;
  const selectedDef = selectedInv ? ITEMS[selectedInv.id] : null;
  const isGear =
    selectedDef?.category === 'helmet' ||
    selectedDef?.category === 'armor' ||
    selectedDef?.category === 'backpack' ||
    selectedDef?.category === 'detector';
  const isRadio = selectedDef?.category === 'radio';
  const isNvg = selectedDef?.category === 'nvg';
  const isUsable =
    selectedDef &&
    (selectedDef.category === 'med' ||
      selectedDef.category === 'food' ||
      selectedDef.category === 'repair' ||
      selectedDef.isArtifact ||
      isGear ||
      isRadio ||
      isNvg);

  const totalBulletProt = Math.min(82, Math.round((hud.beltStats.bulletProt + hud.equippedStats.armorProt) * 100));
  const totalRadProt = Math.round(hud.equippedStats.radProt * 100);

  const tabList: { id: PDATab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'map', label: 'КАРТА', icon: MapIcon },
    { id: 'inventory', label: 'ІНВЕНТАР', icon: Backpack },
    { id: 'quests', label: 'ЗАВДАННЯ', icon: ClipboardList },
    { id: 'factions', label: 'ФРАКЦІЇ', icon: Shield },
    { id: 'menu', label: 'МЕНЮ / ТЕСТ', icon: MenuIcon },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="pda-frame flex h-full max-h-[640px] w-full max-w-4xl flex-col text-[var(--pda-text)]">
        {/* Top PDA header */}
        <div className="flex items-center justify-between border-b border-[var(--pda-border)] bg-[#141914] px-4 py-2">
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span className="font-bold tracking-wider text-[var(--pda-amber)]">ПДА СТАЛКЕРА</span>
            <span className="hidden text-[var(--pda-muted)] sm:inline">
              {hud.hero} · День {hud.day} · {hud.timeStr}
            </span>
            <span className="font-bold text-[var(--pda-green)]">{hud.money} RU</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити ПДА"
            className="pda-btn flex h-8 w-8 items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        {/* 5 Tabs */}
        <div className="flex border-b border-[var(--pda-border)] bg-[#181d18] overflow-x-auto">
          {tabList.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 px-3 py-2 text-[11px] font-bold whitespace-nowrap transition-colors ${
                tab === id
                  ? 'border-[var(--pda-amber)] bg-[#232b22] text-[var(--pda-amber)]'
                  : 'border-transparent text-[var(--pda-muted)] hover:text-[var(--pda-text)]'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="pda-scroll flex-1 p-3 sm:p-4 text-xs">
          {tab === 'map' && mapData && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[var(--pda-muted)]">
                  Локація: <span className="font-bold text-[var(--pda-text)]">{hud.biomeName}</span> ·{' '}
                  {hud.inShelter ? (
                    <span className="text-[var(--pda-green)]">В укритті ({hud.shelterName})</span>
                  ) : (
                    <span>На відкритому повітрі</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => engine.saveGame(false)}
                  className="pda-btn-green flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold"
                >
                  <Save size={14} />
                  <span>ЗБЕРЕГТИ ГРУ</span>
                </button>
              </div>
              <TopoMap data={mapData} onSetWaypoint={(x, y) => engine.setWaypoint(x, y)} />
            </div>
          )}

          {tab === 'inventory' && (
            <div className="grid gap-4 md:grid-cols-[1.05fr_1fr]">
              {/* Left Column: ЕКІПІРУВАННЯ with animated Paper-Doll */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold tracking-wider text-[var(--pda-amber)]">ЕКІПІРУВАННЯ</span>
                  <button
                    type="button"
                    onClick={() => engine.toggleAmmoType()}
                    className="pda-btn px-2 py-0.5 text-[10px] font-semibold"
                  >
                    Набої: {hud.ammoType === 'ap' ? 'AP (+35%)' : 'Звичайні'} [B]
                  </button>
                </div>

                {/* Paper-Doll surrounded by equipped gear slots */}
                <div className="grid grid-cols-[1fr_118px_1fr] items-center gap-2 border border-[var(--pda-border)] bg-[#141a14] p-2.5">
                  <div className="flex flex-col gap-2">
                    <div className="border border-[#475742] bg-[#1a2219] p-1.5">
                      <div className="flex items-center gap-1 text-[9px] text-[var(--pda-muted)]">
                        <HardHat size={10} /> ШОЛОМ
                      </div>
                      <div className="mt-0.5 truncate text-[10px] font-bold text-[#e7ebd8]">{helmetDef.name}</div>
                      <div className="text-[9px] text-[var(--pda-green)] tabular-nums">
                        +{Math.round(helmetDef.bulletProt * 100)}% кулі · +{Math.round(helmetDef.radProt * 100)}% рад
                      </div>
                    </div>
                    <div className="border border-[#475742] bg-[#1a2219] p-1.5">
                      <div className="flex items-center gap-1 text-[9px] text-[var(--pda-muted)]">
                        <Shield size={10} /> БРОНЕЖИЛЕТ
                      </div>
                      <div className="mt-0.5 truncate text-[10px] font-bold text-[#e7ebd8]">{armorDef.name}</div>
                      <div className="text-[9px] text-[var(--pda-green)] tabular-nums">
                        +{Math.round(armorDef.bulletProt * 100)}% кулі · +{Math.round(armorDef.radProt * 100)}% рад
                      </div>
                    </div>
                  </div>

                  {/* Animated Full-Body Pixel Stalker */}
                  <div className="flex flex-col items-center justify-center rounded border border-[#3d4a3a] bg-[#101510] py-1 shadow-inner">
                    <StalkerPaperDoll equipped={hud.playerEquipped} weaponId={activeWeapon?.id ?? 'pm'} />
                    <div className="mt-0.5 text-[9px] font-bold tracking-wider text-[var(--pda-amber)]">
                      {hud.hero}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="border border-[#475742] bg-[#1a2219] p-1.5">
                      <div className="flex items-center gap-1 text-[9px] text-[var(--pda-muted)]">
                        <Backpack size={10} /> РЮКЗАК
                      </div>
                      <div className="mt-0.5 truncate text-[10px] font-bold text-[#e7ebd8]">{packDef.name}</div>
                      <div className="text-[9px] text-[var(--pda-blue)] tabular-nums">
                        +{packDef.staminaBonus} витр · +{Math.round(packDef.carryBonus * 100)}% ціна
                      </div>
                    </div>
                    <div className="border border-[#475742] bg-[#1a2219] p-1.5">
                      <div className="flex items-center gap-1 text-[9px] text-[var(--pda-muted)]">
                        <Radar size={10} /> ДЕТЕКТОР
                      </div>
                      <div className="mt-0.5 truncate text-[10px] font-bold text-[#e7ebd8]">{detectorDef.name}</div>
                      <div className="text-[9px] text-[var(--pda-blue)] tabular-nums">
                        Радіус {detectorDef.range}м
                      </div>
                    </div>
                  </div>
                </div>

                {/* Weapon Slots */}
                <div className="grid grid-cols-2 gap-1.5">
                  {hud.playerWeapons.map((w, idx) => {
                    const def = WEAPONS[w.id];
                    const active = idx === hud.equippedWeaponIdx;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => engine.switchWeapon(idx)}
                        className={`flex flex-col items-start px-2.5 py-1.5 text-left ${
                          active ? 'pda-btn-primary' : 'pda-btn'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between text-[10px] font-bold">
                          <span className="truncate">{def.name}</span>
                          <span className="opacity-75">#{idx + 1}</span>
                        </div>
                        <div className="text-[9px] opacity-85 tabular-nums">
                          {w.mag}/{def.magSize} · {Math.round(w.condition)}% {w.jammed ? '· КЛИН!' : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* 4-Slot Artifact Belt */}
                <div>
                  <div className="mb-1 text-[10px] font-bold text-[var(--pda-blue)]">
                    ПОЯС АРТЕФАКТІВ (4 слоти)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {hud.playerBelt.map((artId, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={!artId}
                        onClick={() => engine.unequipArtifact(idx)}
                        className={`flex h-14 flex-col items-center justify-center border p-1 text-center text-[9px] transition-colors ${
                          artId
                            ? 'border-[var(--pda-blue)] bg-[#18262b] hover:bg-[#223940] cursor-pointer'
                            : 'border-[var(--pda-border)] bg-[#141914] text-[var(--pda-muted)]'
                        }`}
                      >
                        {artId ? (
                          <>
                            <span
                              className="mb-1 h-3.5 w-3.5 rounded-full shadow-[0_0_8px_currentColor]"
                              style={{ backgroundColor: ARTIFACTS[artId].color, color: ARTIFACTS[artId].color }}
                            />
                            <span className="font-bold leading-tight truncate w-full">{ARTIFACTS[artId].name}</span>
                          </>
                        ) : (
                          <span>Слот {idx + 1}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Aggregated Stats */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 border border-[var(--pda-border)] bg-[#141914] px-2.5 py-2 text-[10px] tabular-nums">
                  <span>Захист від куль: <b className="text-[var(--pda-green)]">{totalBulletProt}%</b></span>
                  <span>Радіозахист: <b className="text-[var(--pda-blue)]">{totalRadProt}%</b></span>
                  <span>Витривалість: <b className="text-[var(--pda-green)]">+{hud.equippedStats.staminaBonus} / +{Math.round(hud.beltStats.staminaRegen * 100)}%</b></span>
                  <span>Реген HP: <b className="text-[var(--pda-green)]">+{hud.beltStats.hpRegen.toFixed(1)}/с</b></span>
                  <span className="col-span-2">
                    Чистий фон поясу:{' '}
                    <b className={hud.beltStats.radPerSec > 0 ? 'text-[#f2cc4b]' : 'text-[var(--pda-green)]'}>
                      {hud.beltStats.radPerSec > 0 ? '+' : ''}
                      {hud.beltStats.radPerSec.toFixed(1)} рад/с
                    </b>
                  </span>
                </div>
              </div>

              {/* Right Column: Grid Inventory + Inspection Bar */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold tracking-wider text-[var(--pda-green)]">
                    РЮКЗАК ({hud.playerInventory.length})
                  </span>
                  <span className="text-[10px] text-[var(--pda-muted)]">Натисніть предмет для огляду</span>
                </div>

                {hud.playerInventory.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center border border-[var(--pda-border)] bg-[#141914] p-6 text-center text-[var(--pda-muted)]">
                    Рюкзак порожній
                  </div>
                ) : (
                  <>
                    <div className="pda-scroll grid max-h-[300px] grid-cols-3 gap-1.5 pr-1 sm:grid-cols-4">
                      {hud.playerInventory.map((item) => {
                        const def = ITEMS[item.id as ItemId];
                        if (!def) return null;
                        const Icon = CATEGORY_ICON[def.category];
                        const isSelected = selectedInv?.id === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedItemId(item.id)}
                            className={`relative flex aspect-square flex-col items-center justify-center gap-1 border p-1.5 text-center transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[var(--pda-amber)] bg-[#2c2516] shadow-[0_0_10px_rgba(230,155,40,0.3)]'
                                : 'border-[var(--pda-border)] bg-[#181e18] hover:border-[#6a7c63] hover:bg-[#202920]'
                            }`}
                          >
                            <div
                              className="flex h-7 w-7 items-center justify-center rounded border border-black/40"
                              style={{ backgroundColor: `${def.color}28`, color: def.color }}
                            >
                              <Icon size={16} />
                            </div>
                            <span className="w-full truncate text-[9px] font-semibold leading-tight text-[#e2e8d9]">
                              {def.name}
                            </span>
                            <span className="absolute right-1 top-0.5 text-[9px] font-bold text-[var(--pda-amber)] tabular-nums">
                              ×{item.qty}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Item Details & Action Bar */}
                    {selectedInv && selectedDef && (
                      <div className="mt-auto border border-[#4e5d48] bg-[#141a14] p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-bold text-[var(--pda-amber)]">
                              <span
                                className="inline-block h-2.5 w-2.5 shrink-0 border border-black/50"
                                style={{ backgroundColor: selectedDef.color }}
                              />
                              <span className="truncate">{selectedDef.name}</span>
                              <span className="text-[10px] text-[var(--pda-muted)] tabular-nums">
                                ×{selectedInv.qty}
                              </span>
                            </div>
                            <div className="mt-1 text-[10px] leading-relaxed text-[#c6d1bf]">
                              {selectedDef.desc}
                            </div>
                            <div className="mt-1 text-[9px] text-[var(--pda-muted)] tabular-nums">
                              Орієнтовна ціна: {selectedDef.price} RU
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {isUsable && (
                            <button
                              type="button"
                              onClick={() =>
                                selectedDef.isArtifact
                                  ? engine.equipArtifact(selectedInv.id as ArtifactId)
                                  : engine.useItem(selectedInv.id)
                              }
                              className={`flex-1 py-1.5 text-[11px] font-bold tracking-wide ${
                                (isRadio && hud.radioOn) || (isNvg && hud.nvgOn) ? 'pda-btn-primary' : 'pda-btn-green'
                              }`}
                            >
                              {selectedDef.isArtifact
                                ? 'НА ПОЯС'
                                : isGear
                                ? 'ОДЯГТИ'
                                : isRadio
                                ? hud.radioOn
                                  ? 'ВИМКНУТИ'
                                  : 'УВІМКНУТИ'
                                : isNvg
                                ? hud.nvgOn
                                  ? 'ВИМКНУТИ ПНБ'
                                  : 'УВІМКНУТИ ПНБ'
                                : 'ВИКОРИСТАТИ'}
                            </button>
                          )}
                          {isRadio && (
                            <button
                              type="button"
                              onClick={() => engine.cycleRadioMode()}
                              className="pda-btn px-2.5 py-1.5 text-[10px] font-bold text-[#f2cf7e]"
                            >
                              {hud.radioMode === 'guitar'
                                ? 'Хвиля: ГІТАРА'
                                : hud.radioMode === 'static'
                                ? 'Хвиля: ЕФІР'
                                : 'Хвиля: МІКС'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => engine.dropItem(selectedInv.id)}
                            className="pda-btn flex items-center justify-center gap-1 px-3 py-1.5 text-[11px] text-[var(--pda-muted)] hover:text-[#ffb0a8]"
                          >
                            <Trash2 size={12} />
                            <span>ВИКИНУТИ</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-2.5">
              {hud.quests.map((q) => (
                <div
                  key={q.id}
                  className={`border p-3 ${
                    q.completed
                      ? 'border-[var(--pda-green)] bg-[#1a291a]'
                      : 'border-[var(--pda-border)] bg-[#181e18]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-bold text-[var(--pda-amber)]">
                      <span>{q.title}</span>
                      {q.giver && (
                        <span className="border border-[#5c4f35] bg-[#211d15] px-1.5 py-0.5 text-[9px] font-semibold text-[#e6cfa1]">
                          {q.giver}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-bold tabular-nums">
                      {q.claimed ? 'ЗАВЕРШЕНО' : `${q.progress} / ${q.targetCount}`}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--pda-text)]">{q.description}</div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-[var(--pda-muted)]">Нагорода: {q.rewardMoney} RU</span>
                    {q.completed && !q.claimed && (
                      <button
                        type="button"
                        onClick={() => engine.claimQuestReward(q.id)}
                        className="pda-btn-primary px-3 py-1 text-[11px]"
                      >
                        Отримати нагороду
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {/* Zone Bestiary (includes secret unknown_entity silhouette until encountered) */}
              <div className="mt-4 border-t border-[var(--pda-border)] pt-3">
                <div className="mb-2 flex items-center gap-1.5 font-bold tracking-wider text-[var(--pda-blue)]">
                  <Skull size={14} />
                  <span>БЕСТІАРІЙ ЗОНИ ({hud.worldState.discoveredMutants.length} / {Object.keys(MUTANT_DEFS).length})</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(Object.keys(MUTANT_DEFS) as MutantType[]).map((mid) => {
                    const def = MUTANT_DEFS[mid];
                    const discovered = hud.worldState.discoveredMutants.includes(mid);
                    const isSecret = mid === 'unknown_entity' && !discovered;
                    return (
                      <div
                        key={mid}
                        className={`border p-2.5 ${
                          isSecret
                            ? 'border-[#33444c] bg-[#0d1214] text-[#708892]'
                            : discovered
                            ? 'border-[#546e4b] bg-[#161e16]'
                            : 'border-[var(--pda-border)] bg-[#141914] opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span className={isSecret ? 'tracking-widest text-[#8ab4c2]' : 'text-[#e8e3d0]'}>
                            {isSecret ? '??? (СЕКРЕТНО)' : def.name}
                          </span>
                          <span className="text-[9px] uppercase text-[var(--pda-muted)]">
                            {discovered ? 'ВИВЧЕНО' : 'НЕ ВІДКРИТО'}
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] leading-relaxed">
                          {isSecret ? 'Зустріньте в Зоні, щоб додати запис.' : def.desc}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'factions' && (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <div className="mb-2 font-bold text-[var(--pda-amber)]">РЕПУТАЦІЯ ФРАКЦІЙ (A-LIFE)</div>
                <div className="space-y-1.5">
                  {(Object.keys(hud.worldState.reputation) as FactionId[]).map((fid) => {
                    const rep = hud.worldState.reputation[fid];
                    return (
                      <div
                        key={fid}
                        className="flex items-center justify-between border border-[var(--pda-border)] bg-[#181e18] px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-3 w-3 border border-black"
                            style={{ backgroundColor: FACTIONS[fid].primary }}
                          />
                          <span>{FACTIONS[fid].name}</span>
                        </div>
                        <span
                          className={`font-bold tabular-nums ${
                            rep > 0 ? 'text-[var(--pda-green)]' : rep < 0 ? 'text-[var(--pda-red)]' : 'text-[var(--pda-muted)]'
                          }`}
                        >
                          {rep > 0 ? `+${rep}` : rep}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 font-bold text-[var(--pda-green)]">КОНТРОЛЬ ТОЧОК</div>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
                  {Object.entries(hud.worldState.controlPoints).map(([pt, fid]) => (
                    <div key={pt} className="border border-[var(--pda-border)] bg-[#141914] px-2 py-1.5">
                      <span className="capitalize text-[var(--pda-muted)]">{pt}: </span>
                      <span className="font-bold">{FACTIONS[fid].name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 font-bold text-[var(--pda-blue)]">ПЕРЕХІД МІЖ АКТАМИ</div>
                <div className="space-y-2">
                  {ACTS.map((act) => (
                    <button
                      key={act.act}
                      type="button"
                      onClick={() => {
                        engine.transitionToAct(act.act);
                        onClose();
                      }}
                      className={`flex w-full flex-col items-start p-2.5 text-left ${
                        hud.act === act.act ? 'pda-btn-primary' : 'pda-btn'
                      }`}
                    >
                      <span className="font-bold">{act.title}</span>
                      <span className="text-[10px] opacity-80">
                        {act.year} · {act.hero} · {act.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'menu' && (
            <div className="mx-auto flex max-w-md flex-col gap-2.5 py-2">
              <button
                type="button"
                onClick={() => engine.saveGame(false)}
                className="pda-btn-green flex items-center justify-center gap-2 py-2.5 font-bold"
              >
                <Save size={15} />
                <span>Зберегти гру зараз</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.triggerEmission();
                  onClose();
                }}
                className="flex items-center justify-center gap-2 border border-[#d9483b] bg-[#3b1815] py-2.5 font-bold text-[#ffb5ad] hover:bg-[#52211d]"
              >
                <Zap size={15} />
                <span>Перевірити Викид (тест атмосфери)</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="pda-btn flex items-center justify-center gap-2 py-2.5 font-semibold"
              >
                <Settings size={15} />
                <span>Налаштування</span>
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="pda-btn flex items-center justify-center gap-2 py-2.5 text-[var(--pda-muted)]"
              >
                <LogOut size={15} />
                <span>Повернутися до головного меню</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
