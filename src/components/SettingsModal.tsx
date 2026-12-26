import React, { useState } from 'react';
import { Volume2, Gamepad2, Monitor, Sliders, X, Move } from 'lucide-react';
import { DIFFICULTY_MULT, NEEDS_RATE_MULT } from '../game/config';
import {
  ControlLayoutId,
  DifficultyId,
  GameSettings,
  LightingQuality,
  NeedsRateId,
  ParticleDensity,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
  onOpenControlEditor?: () => void;
}

type SettingsTab = 'graphics' | 'controls' | 'gameplay' | 'audio';

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose, onOpenControlEditor }) => {
  const [tab, setTab] = useState<SettingsTab>('graphics');

  const patch = <K extends keyof GameSettings>(section: K, value: Partial<GameSettings[K]>) => {
    onChange({
      ...settings,
      [section]: { ...settings[section], ...value },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3">
      <div className="pda-frame flex max-h-[90vh] w-full max-w-xl flex-col text-[var(--pda-text)]">
        <div className="flex items-center justify-between border-b border-[var(--pda-border)] bg-[#141914] px-4 py-2.5">
          <h2 className="text-sm font-bold tracking-wider text-[var(--pda-amber)]">
            НАЛАШТУВАННЯ ПДА
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити налаштування"
            className="pda-btn flex h-8 w-8 items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex border-b border-[var(--pda-border)] bg-[#181d18]">
          {[
            { id: 'graphics' as const, label: 'Графіка', icon: Monitor },
            { id: 'controls' as const, label: 'Керування', icon: Gamepad2 },
            { id: 'gameplay' as const, label: 'Геймплей', icon: Sliders },
            { id: 'audio' as const, label: 'Звук', icon: Volume2 },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 px-2 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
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

        <div className="pda-scroll flex-1 space-y-4 p-4 text-xs">
          {tab === 'graphics' && (
            <>
              <div className="space-y-1.5">
                <div className="text-[var(--pda-muted)]">Щільність частинок</div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    ['low', 'Низька'],
                    ['medium', 'Середня'],
                    ['high', 'Висока'],
                  ] as [ParticleDensity, string][]).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('graphics', { particles: val })}
                      className={`py-2 font-semibold ${
                        settings.graphics.particles === val ? 'pda-btn-primary' : 'pda-btn'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[var(--pda-muted)]">Якість світла та тіней</div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    ['eco', 'Економія'],
                    ['standard', 'Стандарт'],
                    ['max', 'Максимум raycast'],
                  ] as [LightingQuality, string][]).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('graphics', { lighting: val })}
                      className={`py-2 px-1 font-semibold ${
                        settings.graphics.lighting === val ? 'pda-btn-primary' : 'pda-btn'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border border-[var(--pda-border)] bg-[#181e18] px-3 py-2.5">
                <span>CRT-фільтр (скануючі лінії + віньєтка)</span>
                <button
                  type="button"
                  onClick={() => patch('graphics', { crt: !settings.graphics.crt })}
                  className={`px-4 py-1 font-bold ${
                    settings.graphics.crt ? 'pda-btn-green' : 'pda-btn'
                  }`}
                >
                  {settings.graphics.crt ? 'Увімк' : 'Вимк'}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[var(--pda-muted)]">Ліміт FPS</div>
                <div className="grid grid-cols-2 gap-2">
                  {([30, 60] as (30 | 60)[]).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => patch('graphics', { fpsLimit: fps })}
                      className={`py-2 font-bold tabular-nums ${
                        settings.graphics.fpsLimit === fps ? 'pda-btn-primary' : 'pda-btn'
                      }`}
                    >
                      {fps} FPS
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'controls' && (
            <>
              <div className="space-y-1.5">
                <div className="text-[var(--pda-muted)]">Розкладка керування</div>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['dual_stick', 'Два стіки'],
                    ['auto_aim', 'Стік + Авто-наведення'],
                  ] as [ControlLayoutId, string][]).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('controls', { layout: val })}
                      className={`py-2 px-2 font-semibold ${
                        settings.controls.layout === val ? 'pda-btn-primary' : 'pda-btn'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[var(--pda-muted)]">Масштаб кнопок HUD</span>
                  <span className="font-bold text-[var(--pda-amber)] tabular-nums">
                    {settings.controls.hudScale}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  step={5}
                  value={settings.controls.hudScale}
                  onChange={(e) => patch('controls', { hudScale: Number(e.target.value) })}
                  className="pda-range w-full"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[var(--pda-muted)]">Прозорість HUD</span>
                  <span className="font-bold text-[var(--pda-amber)] tabular-nums">
                    {settings.controls.hudOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  value={settings.controls.hudOpacity}
                  onChange={(e) => patch('controls', { hudOpacity: Number(e.target.value) })}
                  className="pda-range w-full"
                />
              </label>

              <div className="flex items-center justify-between border border-[var(--pda-border)] bg-[#181e18] px-3 py-2.5">
                <span>Вібровідгук</span>
                <button
                  type="button"
                  onClick={() => patch('controls', { vibration: !settings.controls.vibration })}
                  className={`px-4 py-1 font-bold ${
                    settings.controls.vibration ? 'pda-btn-green' : 'pda-btn'
                  }`}
                >
                  {settings.controls.vibration ? 'Увімк' : 'Вимк'}
                </button>
              </div>

              {onOpenControlEditor && (
                <button
                  type="button"
                  onClick={onOpenControlEditor}
                  className="pda-btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-xs tracking-wider"
                >
                  <Move size={15} />
                  <span>РЕДАКТОР КЕРУВАННЯ</span>
                </button>
              )}
            </>
          )}

          {tab === 'gameplay' && (
            <>
              <div className="space-y-1.5">
                <div className="text-[var(--pda-muted)]">Складність</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(Object.keys(DIFFICULTY_MULT) as DifficultyId[]).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('gameplay', { difficulty: val })}
                      className={`py-2 font-semibold ${
                        settings.gameplay.difficulty === val ? 'pda-btn-primary' : 'pda-btn'
                      }`}
                    >
                      {DIFFICULTY_MULT[val].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[var(--pda-muted)]">Швидкість спливу потреб</div>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(NEEDS_RATE_MULT) as NeedsRateId[]).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('gameplay', { needsRate: val })}
                      className={`py-2 font-semibold ${
                        settings.gameplay.needsRate === val ? 'pda-btn-primary' : 'pda-btn'
                      }`}
                    >
                      {NEEDS_RATE_MULT[val].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border border-[var(--pda-border)] bg-[#181e18] px-3 py-2.5">
                <div>
                  <div className="font-semibold">Режим Ironman (одне життя)</div>
                  <div className="text-[11px] text-[var(--pda-muted)]">При смерті автозбереження видаляється</div>
                </div>
                <button
                  type="button"
                  onClick={() => patch('gameplay', { ironman: !settings.gameplay.ironman })}
                  className={`px-4 py-1 font-bold ${
                    settings.gameplay.ironman ? 'border border-[var(--pda-red)] bg-[#401815] text-[#ffb5ad]' : 'pda-btn'
                  }`}
                >
                  {settings.gameplay.ironman ? 'Увімк' : 'Вимк'}
                </button>
              </div>

              <div className="flex items-center justify-between border border-[var(--pda-border)] bg-[#181e18] px-3 py-2.5">
                <span>Авто-підбір луту з ящиків</span>
                <button
                  type="button"
                  onClick={() => patch('gameplay', { autoLoot: !settings.gameplay.autoLoot })}
                  className={`px-4 py-1 font-bold ${
                    settings.gameplay.autoLoot ? 'pda-btn-green' : 'pda-btn'
                  }`}
                >
                  {settings.gameplay.autoLoot ? 'Увімк' : 'Вимк'}
                </button>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              {([
                ['masterVolume', 'Загальна гучність'],
                ['sfxVolume', 'Ефекти (постріли, двері, болт, кроки)'],
                ['ambientVolume', 'Ембієнт (дощ, вітер, Гейгер, детектор)'],
                ['radioVolume', 'Радіо / Гітара біля багать'],
              ] as [keyof GameSettings['audio'], string][]).map(([key, label]) => (
                <label key={key} className="block space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[var(--pda-muted)]">{label}</span>
                    <span className="font-bold text-[var(--pda-green)] tabular-nums">
                      {settings.audio[key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={settings.audio[key]}
                    onChange={(e) => patch('audio', { [key]: Number(e.target.value) })}
                    className="pda-range w-full"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-[var(--pda-border)] bg-[#141914] px-4 py-2.5">
          <button type="button" onClick={onClose} className="pda-btn-primary px-5 py-1.5 text-xs">
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
