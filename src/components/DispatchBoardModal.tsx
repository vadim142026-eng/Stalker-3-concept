import React from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Crosshair,
  FileText,
  RefreshCw,
  Skull,
  Sparkles,
  X,
} from 'lucide-react';
import { ITEMS, MUTANT_DEFS } from '../game/config';
import { DispatchBoardUIState, QuestDef } from '../game/types';

interface DispatchBoardModalProps {
  board: DispatchBoardUIState;
  activeQuests: QuestDef[];
  onAccept: (contractId: string) => void;
  onClaim: (questId: string) => void;
  onRefresh: () => void;
  onClose: () => void;
}

const CONTRACT_META: Record<
  QuestDef['targetType'],
  { label: string; badgeClass: string; pinColor: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  kill_mutants: {
    label: 'ВІДСТРІЛ МУТАНТІВ',
    badgeClass: 'border-[#c45b4e] bg-[#361916] text-[#ffb6ad]',
    pinColor: '#d9483b',
    icon: Skull,
  },
  kill_enemies: {
    label: 'КОНТРАКТ НА ВОРОГІВ',
    badgeClass: 'border-[#d9842b] bg-[#362210] text-[#ffd49e]',
    pinColor: '#e69b28',
    icon: Crosshair,
  },
  find_artifact: {
    label: 'ПОШУК АРТЕФАКТУ',
    badgeClass: 'border-[#46b8d9] bg-[#122b33] text-[#a6ebff]',
    pinColor: '#46b8d9',
    icon: Sparkles,
  },
  find_docs: {
    label: 'РОЗВІДКА / ДАНІ',
    badgeClass: 'border-[#5cd65c] bg-[#162d16] text-[#b4f2b4]',
    pinColor: '#5cd65c',
    icon: FileText,
  },
  reach_zone: {
    label: 'ДОРУЧЕННЯ',
    badgeClass: 'border-[#8f9d88] bg-[#21281f] text-[#dce4d7]',
    pinColor: '#d6a34a',
    icon: ClipboardList,
  },
};

export const DispatchBoardModal: React.FC<DispatchBoardModalProps> = ({
  board,
  activeQuests,
  onAccept,
  onClaim,
  onRefresh,
  onClose,
}) => {
  const activeSideCount = activeQuests.filter((q) => !q.isMain && !q.claimed).length;

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-2.5 sm:p-4">
      <div className="pda-terminal flex max-h-[90vh] w-full max-w-3xl flex-col text-xs text-[var(--pda-text)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#5b492c] bg-[#1e1a13] px-4 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardList size={18} className="shrink-0 text-[var(--pda-amber)]" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold tracking-wider text-[var(--pda-amber)]">
                ДОШКА КОНТРАКТІВ — {board.buildingName}
              </h2>
              <div className="text-[10px] text-[#b5a88d] tabular-nums">
                Активних побічних контрактів: {activeSideCount} / 6 · Побічні замовлення сталкерів
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити дошку контрактів"
            className="pda-btn flex h-8 w-8 shrink-0 items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        {/* Corkboard pinned contract cards */}
        <div
          className="pda-scroll grid flex-1 gap-3 p-3.5 sm:grid-cols-2"
          style={{
            background:
              'radial-gradient(circle at 20% 25%, rgba(122,86,46,0.18), transparent 55%), linear-gradient(180deg, #1b1711 0%, #14120e 100%)',
          }}
        >
          {board.contracts.map((contract) => {
            const accepted = activeQuests.find((q) => q.id === contract.id);
            const meta = CONTRACT_META[contract.targetType];
            const Icon = meta.icon;
            const progress = accepted ? accepted.progress : 0;
            const pct = Math.min(100, Math.round((progress / Math.max(1, contract.targetCount)) * 100));

            return (
              <div
                key={contract.id}
                className={`relative flex flex-col justify-between border p-3 shadow-[0_6px_16px_rgba(0,0,0,0.45)] ${
                  accepted?.claimed
                    ? 'border-[#3d4d3a] bg-[#141a14]/75 opacity-70'
                    : accepted?.completed
                    ? 'border-[var(--pda-green)] bg-[#192818]'
                    : accepted
                    ? 'border-[var(--pda-amber)] bg-[#231f16]'
                    : 'border-[#5c4e38] bg-[#211d16]'
                }`}
              >
                {/* Thumbtack pin */}
                <span
                  className="pointer-events-none absolute left-1/2 -top-1.5 h-3 w-3 -translate-x-1/2 rounded-full border border-black/70 shadow-md"
                  style={{ backgroundColor: meta.pinColor }}
                />

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1">
                      {contract.isDaily && (
                        <span className="inline-flex items-center border border-[#ff9d2e] bg-[#422306] px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#ffd48a]">
                          ЩОДЕННИЙ · {contract.targetZoneLabel ?? 'ДИКА ТЕРИТОРІЯ'}
                        </span>
                      )}
                      <span className={`inline-flex items-center gap-1 border px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${meta.badgeClass}`}>
                        <Icon size={10} />
                        <span>
                          {contract.targetCreature
                            ? `ЦІЛЬ: ${MUTANT_DEFS[contract.targetCreature].name.toUpperCase()}`
                            : meta.label}
                        </span>
                      </span>
                    </div>
                    {contract.giver && (
                      <span className="truncate text-[9px] text-[#baa98b]">
                        Від: <b className="text-[#eadbb8]">{contract.giver}</b>
                      </span>
                    )}
                  </div>

                  <div className="mt-2 text-xs font-bold leading-snug text-[#f4ead0]">
                    {contract.title}
                  </div>
                  <div className="mt-1 text-[11px] leading-relaxed text-[#bdb59f]">
                    {contract.description}
                  </div>

                  {/* Reward breakdown */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#403728] pt-2 text-[10px] tabular-nums">
                    <span className="font-bold text-[var(--pda-amber)]">
                      +{contract.rewardMoney} RU
                    </span>
                    {contract.rewardItems.map((it) => (
                      <span
                        key={it.id}
                        className="border border-[#434f3e] bg-[#151a14] px-1.5 py-0.5 text-[9px] text-[#cfd9c8]"
                      >
                        {ITEMS[it.id]?.name ?? it.id} ×{it.qty}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Progress & CTA */}
                <div className="mt-3">
                  {accepted && !accepted.claimed && (
                    <div className="mb-2">
                      <div className="mb-0.5 flex justify-between text-[9px] text-[#cbd4c3] tabular-nums">
                        <span>Прогрес</span>
                        <span>
                          {progress} / {contract.targetCount}
                        </span>
                      </div>
                      <div className="h-1.5 w-full border border-[#3a4536] bg-[#101410]">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: accepted.completed ? '#5cd65c' : '#e69b28',
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {!accepted && (
                    <button
                      type="button"
                      onClick={() => onAccept(contract.id)}
                      className="pda-btn-primary w-full py-1.5 text-[11px] tracking-wider"
                    >
                      ПРИЙНЯТИ КОНТРАКТ
                    </button>
                  )}

                  {accepted && !accepted.completed && (
                    <div className="border border-[#6e5c35] bg-[#18150f] py-1.5 text-center text-[10px] font-bold tracking-wide text-[#e6c27a]">
                      АКТИВНО · {progress}/{contract.targetCount}
                    </div>
                  )}

                  {accepted && accepted.completed && !accepted.claimed && (
                    <button
                      type="button"
                      onClick={() => onClaim(accepted.id)}
                      className="pda-btn-green flex w-full items-center justify-center gap-1.5 py-1.5 text-[11px] font-bold tracking-wide"
                    >
                      <CheckCircle2 size={14} />
                      <span>ЗАБРАТИ НАГОРОДУ</span>
                    </button>
                  )}

                  {accepted?.claimed && (
                    <div className="flex items-center justify-center gap-1 border border-[#3a4d37] bg-[#121a12] py-1.5 text-[10px] font-bold text-[#7ad67a]">
                      <CheckCircle2 size={12} />
                      <span>ВИКОНАНО</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#4a4232] bg-[#161410] px-4 py-2.5">
          <button
            type="button"
            onClick={onRefresh}
            className="pda-btn flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold"
          >
            <RefreshCw size={13} />
            <span>Оновити оголошення</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="pda-btn px-4 py-1.5 text-[11px] font-semibold"
          >
            Закрити [ESC]
          </button>
        </div>
      </div>
    </div>
  );
};
