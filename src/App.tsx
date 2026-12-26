import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlEditorModal } from './components/ControlEditorModal';
import { DialogueOverlay } from './components/DialogueOverlay';
import { DispatchBoardModal } from './components/DispatchBoardModal';
import { GameHUD } from './components/GameHUD';
import { IntroCutscene } from './components/IntroCutscene';
import { EndModal, PauseModal } from './components/PauseDeathModals';
import { PDAModal } from './components/PDAModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleMenu } from './components/TitleMenu';
import { DEFAULT_SETTINGS } from './game/config';
import { GameEngine } from './game/engine';
import { GameSettings, HUDStateSnapshot } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const pdaOpenRef = useRef(false);

  const [hud, setHud] = useState<HUDStateSnapshot | null>(null);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [pdaOpen, setPdaOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [controlEditorOpen, setControlEditorOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [pendingStart, setPendingStart] = useState<{ act: 1 | 2 | 3 | 4; isFreeplay: boolean } | null>(null);

  const togglePDA = useCallback(() => {
    setPdaOpen((prev) => {
      const next = !prev;
      pdaOpenRef.current = next;
      engineRef.current?.setPdaOpen(next);
      return next;
    });
  }, []);

  const togglePause = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (document.body.dataset.state === 'playing') eng.pauseGame();
    else if (document.body.dataset.state === 'paused') eng.resumeGame();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(
      canvas,
      (snapshot) => setHud(snapshot),
      () => togglePDA(),
      () => togglePause()
    );
    engineRef.current = engine;
    setSettings(engine.getSettings());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [togglePDA, togglePause]);

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const launchWithIntro = (act: 1 | 2 | 3 | 4, isFreeplay: boolean) => {
    engineRef.current?.audio.unlock();
    setPendingStart({ act, isFreeplay });
    setShowIntro(true);
  };

  const handleIntroFinish = () => {
    setShowIntro(false);
    const pending = pendingStart;
    setPendingStart(null);
    if (pending && engineRef.current) {
      engineRef.current.startNewGame(pending.act, pending.isFreeplay);
    }
  };

  const engine = engineRef.current;
  const saveSummary = engine?.getSaveSummary() ?? null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0e0b]">
      {/* Isolated full-viewport pixel-art Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="pixel-canvas h-full w-full"
      />

      {/* Optional CRT scanlines & vignette from graphics settings */}
      {settings.graphics.crt && <div className="crt-overlay fixed inset-0 z-[5]" />}

      {/* Live Diorama Title Menu */}
      {hud && engine && hud.mode === 'title' && !showIntro && (
        <TitleMenu
          saveSummary={saveSummary}
          onContinue={() => engine.continueFromSave()}
          onStartAct={(act) => launchWithIntro(act, false)}
          onFreeplay={() => launchWithIntro(2, true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onShowIntro={() => {
            engine.audio.unlock();
            setPendingStart(null);
            setShowIntro(true);
          }}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && engine && hud.mode === 'playing' && !pdaOpen && !showIntro && (
        <GameHUD
          hud={hud}
          settings={settings}
          engine={engine}
          onOpenPDA={togglePDA}
          onPause={() => engine.pauseGame()}
        />
      )}

      {/* Cinematic NPC Dialogue Overlay */}
      {hud && engine && hud.mode === 'playing' && !pdaOpen && !showIntro && hud.activeDialogue && (
        <DialogueOverlay
          dialogue={hud.activeDialogue}
          audio={engine.audio}
          onSelectChoice={(choiceId) => engine.selectDialogueChoice(choiceId)}
          onClose={() => engine.closeDialogue()}
        />
      )}

      {/* Side-Quest Dispatch Board Modal (Bar / Bunker) */}
      {hud && engine && hud.mode === 'playing' && !pdaOpen && !showIntro && hud.activeBoard && (
        <DispatchBoardModal
          board={hud.activeBoard}
          activeQuests={hud.quests}
          onAccept={(id) => engine.acceptBoardContract(id)}
          onClaim={(id) => engine.claimQuestReward(id)}
          onRefresh={() => engine.refreshDispatchBoard()}
          onClose={() => engine.closeDispatchBoard()}
        />
      )}

      {/* Fullscreen PDA */}
      {hud && engine && hud.mode === 'playing' && pdaOpen && (
        <PDAModal
          hud={hud}
          engine={engine}
          onClose={togglePDA}
          onOpenSettings={() => setSettingsOpen(true)}
          onReturnTitle={() => {
            setPdaOpen(false);
            engine.returnToTitle();
          }}
        />
      )}

      {/* Pause Modal */}
      {hud && engine && hud.mode === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engine.resumeGame()}
          onOpenSettings={() => setSettingsOpen(true)}
          onSave={() => engine.saveGame(false)}
          onRestart={() => engine.startNewGame(hud.act, hud.isFreeplay)}
          onTitle={() => engine.returnToTitle()}
        />
      )}

      {/* Death / Victory Modal */}
      {hud && engine && hud.mode === 'gameover' && (
        <EndModal
          hud={hud}
          onRetry={() => engine.startNewGame(hud.act, hud.isFreeplay)}
          onTitle={() => engine.returnToTitle()}
        />
      )}

      {/* Cinematic Intro Cutscene */}
      {showIntro && engine && (
        <IntroCutscene audio={engine.audio} onFinish={handleIntroFinish} />
      )}

      {/* Settings Modal (accessible from Title, PDA, and Pause) */}
      {settingsOpen && !controlEditorOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
          onOpenControlEditor={() => {
            setSettingsOpen(false);
            setControlEditorOpen(true);
          }}
        />
      )}

      {/* Drag-and-Drop HUD Control Layout Editor */}
      {controlEditorOpen && (
        <ControlEditorModal
          settings={settings}
          onSave={handleSettingsChange}
          onClose={() => setControlEditorOpen(false)}
        />
      )}
    </div>
  );
}
