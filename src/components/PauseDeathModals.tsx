import React from 'react';
import { HUDStateSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HUDStateSnapshot;
  onResume: () => void;
  onOpenSettings: () => void;
  onSave: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onOpenSettings,
  onSave,
  onRestart,
  onTitle,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
    <div className="pda-frame flex w-full max-w-sm flex-col gap-3 p-5 text-center">
      <h2 className="text-base font-bold tracking-widest text-[var(--pda-amber)]">ПАУЗА</h2>
      <div className="grid grid-cols-3 gap-2 border border-[var(--pda-border)] bg-[#141914] p-2.5 text-[11px] tabular-nums">
        <div>
          <div className="text-[var(--pda-muted)]">ДЕНЬ</div>
          <div className="font-bold text-[var(--pda-text)]">{hud.day}</div>
        </div>
        <div>
          <div className="text-[var(--pda-muted)]">ВБИТО</div>
          <div className="font-bold text-[var(--pda-text)]">{hud.kills}</div>
        </div>
        <div>
          <div className="text-[var(--pda-muted)]">RU</div>
          <div className="font-bold text-[var(--pda-amber)]">{hud.money}</div>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <button type="button" onClick={onResume} className="pda-btn-primary py-2.5 text-sm">
          ПРОДОВЖИТИ
        </button>
        <button type="button" onClick={onSave} className="pda-btn-green py-2 text-xs font-semibold">
          ЗБЕРЕГТИ ГРУ
        </button>
        <button type="button" onClick={onOpenSettings} className="pda-btn py-2 text-xs font-semibold">
          НАЛАШТУВАННЯ
        </button>
        <button type="button" onClick={onRestart} className="pda-btn py-2 text-xs font-semibold">
          ПОЧАТИ ЗАНОВО
        </button>
        <button type="button" onClick={onTitle} className="pda-btn py-2 text-xs text-[var(--pda-muted)]">
          ГОЛОВНЕ МЕНЮ
        </button>
      </div>
    </div>
  </div>
);

interface EndModalProps {
  hud: HUDStateSnapshot;
  onRetry: () => void;
  onTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({ hud, onRetry, onTitle }) => {
  const isVictory = hud.outcome === 'victory';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="pda-frame flex w-full max-w-md flex-col gap-4 p-6 text-center">
        <h2
          className={`text-lg font-bold tracking-wider ${
            isVictory ? 'text-[var(--pda-green)]' : 'text-[var(--pda-red)]'
          }`}
        >
          {isVictory ? 'ХРОНІКУ ЗАВЕРШЕНО' : 'ЗАГИНУВ У ЗОНІ'}
        </h2>
        <div className="text-xs text-[var(--pda-muted)]">
          {isVictory
            ? hud.endingTitle
            : hud.ironmanWiped
            ? 'Режим Ironman: збереження назавжди втрачено.'
            : `${hud.hero} · ${hud.biomeName} · День ${hud.day}`}
        </div>
        <div className="grid grid-cols-3 gap-2 border border-[var(--pda-border)] bg-[#141914] p-3 text-xs tabular-nums">
          <div>
            <div className="text-[10px] text-[var(--pda-muted)]">ЛІКВІДОВАНО</div>
            <div className="mt-0.5 text-base font-bold">{hud.kills}</div>
          </div>
          <div>
            <div className="text-[10px] text-[var(--pda-muted)]">АРТЕФАКТИ</div>
            <div className="mt-0.5 text-base font-bold text-[var(--pda-blue)]">{hud.artifactsFound}</div>
          </div>
          <div>
            <div className="text-[10px] text-[var(--pda-muted)]">РУБЛІ (RU)</div>
            <div className="mt-0.5 text-base font-bold text-[var(--pda-amber)]">{hud.money}</div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" data-start="true" onClick={onRetry} className="pda-btn-primary py-2.5 text-sm">
            {isVictory ? 'ГРАТИ ЩЕ РАЗ' : 'СПРОБУВАТИ ЗНОВУ'}
          </button>
          <button type="button" onClick={onTitle} className="pda-btn py-2 text-xs">
            ГОЛОВНЕ МЕНЮ
          </button>
        </div>
      </div>
    </div>
  );
};
