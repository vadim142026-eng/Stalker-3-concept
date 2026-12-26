import React, { useState } from 'react';
import { BookOpen, Play, Settings, Compass, RotateCcw, X, Film } from 'lucide-react';
import { ACTS, ARTIFACTS, MUTANT_DEFS } from '../game/config';
import { formatGameTime } from '../game/rules';
import { ArtifactId, MutantType, SaveData } from '../game/types';

interface TitleMenuProps {
  saveSummary: SaveData | null;
  onContinue: () => void;
  onStartAct: (act: 1 | 2 | 3 | 4) => void;
  onFreeplay: () => void;
  onOpenSettings: () => void;
  onShowIntro: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  saveSummary,
  onContinue,
  onStartAct,
  onFreeplay,
  onOpenSettings,
  onShowIntro,
}) => {
  const [subModal, setSubModal] = useState<'none' | 'acts' | 'archive'>('none');

  const discoveredArts = new Set(saveSummary?.worldState.discoveredArtifacts ?? []);
  const discoveredMutants = new Set(saveSummary?.worldState.discoveredMutants ?? []);
  const endings = saveSummary?.worldState.endingsUnlocked ?? [];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8">
      <div className="flex flex-1 items-center">
        <div className="pointer-events-auto flex w-full max-w-md flex-col gap-3">
          {/* Bespoke inline SVG title lockup */}
          <div className="mb-1 select-none">
            <svg viewBox="0 0 470 86" className="w-full max-w-[430px] drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]" aria-label="S.T.A.L.K.E.R. 3">
              {/* Radiation trefoil emblem with slow rotation */}
              <g transform="translate(34, 42)">
                <circle r="27" fill="#181d18" stroke="#e69b28" strokeWidth="2.5" />
                <circle r="21" fill="none" stroke="#3d4a3a" strokeWidth="1" />
                <g className="animate-slow-spin">
                  <path d="M0,-6 L-9,-21 A22,22 0 0,1 9,-21 Z" fill="#e69b28" />
                  <path d="M5,3 L19,12 A22,22 0 0,1 10,20 Z" fill="#e69b28" transform="rotate(6)" />
                  <path d="M-5,3 L-19,12 A22,22 0 0,0 -10,20 Z" fill="#e69b28" transform="rotate(-6)" />
                </g>
                <circle r="5" fill="#181d18" stroke="#e69b28" strokeWidth="1.5" />
                <circle r="2" fill="#e69b28" />
              </g>
              <text
                x="74"
                y="45"
                fill="#f2e6c9"
                stroke="#0c0f0c"
                strokeWidth="4"
                paintOrder="stroke fill"
                fontFamily="ui-monospace, monospace"
                fontWeight="800"
                fontSize="35"
                letterSpacing="1.5"
              >
                S.T.A.L.K.E.R. 3
              </text>
              <line x1="74" y1="53" x2="456" y2="53" stroke="#e69b28" strokeWidth="2" />
              <text
                x="75"
                y="70"
                fill="#5cd65c"
                fontFamily="ui-monospace, monospace"
                fontWeight="600"
                fontSize="12"
                letterSpacing="1.5"
              >
                ПОКЛИК ЧОРНОБИЛЯ · PIXEL CHRONICLE
              </text>
              <rect x="412" y="60" width="44" height="14" rx="2" fill="#2a2112" stroke="#e69b28" strokeWidth="1" />
              <text
                x="434"
                y="70.5"
                textAnchor="middle"
                fill="#ffdfa0"
                fontFamily="ui-monospace, monospace"
                fontWeight="700"
                fontSize="9"
              >
                v2.0
              </text>
            </svg>
          </div>

          {/* Primary weathered metallic PDA menu terminal */}
          <div className="pda-terminal relative flex flex-col gap-2 p-3.5">
            {/* Subtle corner rivets */}
            <span className="pointer-events-none absolute left-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#6d7c67] shadow-inner" />
            <span className="pointer-events-none absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#6d7c67] shadow-inner" />
            <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-1.5 w-1.5 rounded-full bg-[#6d7c67] shadow-inner" />
            <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#6d7c67] shadow-inner" />

            {saveSummary && (
              <button
                type="button"
                onClick={onContinue}
                className="pda-btn-green flex items-center justify-between px-4 py-2.5 text-left transition-all hover:shadow-[0_0_14px_rgba(92,214,92,0.3)]"
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold tracking-wide">
                    <RotateCcw size={15} />
                    <span>ПРОДОВЖИТИ</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#b4e0b4] tabular-nums">
                    Акт {saveSummary.worldState.act} ({saveSummary.worldState.year}) · {saveSummary.worldState.hero} ·{' '}
                    {saveSummary.biomeName} · {formatGameTime(saveSummary.worldState.timeMinutes)}
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              data-start="true"
              onClick={() => onStartAct(2)}
              className="pda-btn-primary flex items-center justify-center gap-2 px-4 py-3 text-sm tracking-wider"
            >
              <Play size={16} />
              <span>ПОЧАТИ ГРУ</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSubModal('acts')}
                className="pda-btn flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold hover:shadow-[0_0_10px_rgba(230,155,40,0.2)]"
              >
                <Compass size={14} />
                <span>НОВА ХРОНІКА</span>
              </button>
              <button
                type="button"
                onClick={onFreeplay}
                className="pda-btn flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold hover:shadow-[0_0_10px_rgba(230,155,40,0.2)]"
              >
                <Play size={13} />
                <span>ФРИПЛЕЙ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onShowIntro}
              className="pda-btn flex items-center justify-center gap-1.5 border-[#9e7733] bg-[#211d14] px-3 py-2 text-xs font-bold tracking-wide text-[#f2d088] hover:shadow-[0_0_12px_rgba(230,155,40,0.28)]"
            >
              <Film size={14} />
              <span>ПЕРЕДІСТОРІЯ</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenSettings}
                className="pda-btn flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold"
              >
                <Settings size={14} />
                <span>НАЛАШТУВАННЯ</span>
              </button>
              <button
                type="button"
                onClick={() => setSubModal('archive')}
                className="pda-btn flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold"
              >
                <BookOpen size={14} />
                <span>АРХІВ ПДА</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Single flat control hint line */}
      <div className="text-xs text-[#b7c4b0]" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}>
        WASD Рух · Shift Біг · Миша Приціл/Вогонь · E Дія · G Болт · F Детектор · L Ліхтар · Tab ПДА
      </div>

      {/* Act selector modal */}
      {subModal === 'acts' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3">
          <div className="pda-frame flex max-h-[90vh] w-full max-w-2xl flex-col">
            <div className="flex items-center justify-between border-b border-[var(--pda-border)] bg-[#141914] px-4 py-2.5">
              <h2 className="text-sm font-bold tracking-wider text-[var(--pda-amber)]">
                ВИБІР СТАРТОВОГО АКТУ
              </h2>
              <button
                type="button"
                onClick={() => setSubModal('none')}
                aria-label="Закрити вибір акту"
                className="pda-btn flex h-8 w-8 items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
            <div className="pda-scroll grid gap-2.5 p-4 sm:grid-cols-2">
              {ACTS.map((act) => (
                <button
                  key={act.act}
                  type="button"
                  onClick={() => onStartAct(act.act)}
                  className="pda-btn flex flex-col items-start gap-1 p-3 text-left"
                >
                  <div className="text-xs font-bold text-[var(--pda-amber)]">{act.title}</div>
                  <div className="text-[11px] text-[var(--pda-green)]">
                    {act.year} · {act.hero} · {act.subtitle}
                  </div>
                  <div className="mt-1 text-[11px] leading-relaxed text-[var(--pda-muted)]">{act.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PDA Archive encyclopedia modal */}
      {subModal === 'archive' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3">
          <div className="pda-frame flex max-h-[90vh] w-full max-w-xl flex-col">
            <div className="flex items-center justify-between border-b border-[var(--pda-border)] bg-[#141914] px-4 py-2.5">
              <h2 className="text-sm font-bold tracking-wider text-[var(--pda-amber)]">
                АРХІВ ПДА — ЕНЦИКЛОПЕДІЯ ЗОНИ
              </h2>
              <button
                type="button"
                onClick={() => setSubModal('none')}
                aria-label="Закрити архів"
                className="pda-btn flex h-8 w-8 items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
            <div className="pda-scroll space-y-4 p-4 text-xs">
              <div>
                <div className="mb-2 font-bold text-[var(--pda-green)]">
                  Артефакти ({discoveredArts.size}/{Object.keys(ARTIFACTS).length})
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {(Object.keys(ARTIFACTS) as ArtifactId[]).map((id) => {
                    const art = ARTIFACTS[id];
                    const found = discoveredArts.has(id);
                    return (
                      <div key={id} className="border border-[var(--pda-border)] bg-[#181e18] p-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold" style={{ color: found ? art.color : '#687364' }}>
                            {found ? art.name : 'Невідомий артефакт'}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--pda-muted)]">
                          {found ? art.shortDesc : 'Знайдіть детектором (F) біля аномалій'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="mb-2 font-bold text-[var(--pda-amber)]">
                  Мутанти ({discoveredMutants.size}/{Object.keys(MUTANT_DEFS).length})
                </div>
                <div className="space-y-1.5">
                  {(Object.keys(MUTANT_DEFS) as MutantType[]).map((id) => {
                    const m = MUTANT_DEFS[id];
                    const seen = discoveredMutants.has(id);
                    return (
                      <div key={id} className="border border-[var(--pda-border)] bg-[#181e18] p-2">
                        <div className="font-bold text-[var(--pda-text)]">{seen ? m.name : 'Невідома істота'}</div>
                        <div className="text-[11px] text-[var(--pda-muted)]">
                          {seen ? m.desc : 'Зустріньте в Зоні, щоб додати запис'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="mb-1.5 font-bold text-[var(--pda-blue)]">
                  Відкриті фінали ({endings.length})
                </div>
                {endings.length === 0 ? (
                  <div className="text-[11px] text-[var(--pda-muted)]">Завершіть Акт IV біля ЧАЕС, щоб відкрити фінал.</div>
                ) : (
                  endings.map((e) => (
                    <div key={e} className="border border-[var(--pda-border)] bg-[#181e18] px-2.5 py-1.5 text-[var(--pda-green)]">
                      {e}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
