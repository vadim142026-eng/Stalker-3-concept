import { AudioEngine } from './audio';
import {
  ANOMALY_DEFS,
  ARMORS,
  ARTIFACTS,
  ARTIFACT_REVEAL_DIST,
  BACKPACKS,
  BIOMES,
  BOLT_DEACTIVATE_SEC,
  CHUNK_TILES,
  DEFAULT_SETTINGS,
  DETECTORS,
  DETECTOR_RANGE,
  DIFFICULTY_MULT,
  FACTIONS,
  HELMETS,
  ITEMS,
  MUTANT_DEFS,
  PLAYER_CROUCH_SPEED,
  PLAYER_RADIUS,
  PLAYER_SPRINT_SPEED,
  PLAYER_WALK_SPEED,
  QUICK_BAR_ITEMS,
  SAVE_KEY,
  SETTINGS_KEY,
  TILE_SIZE,
  WEAPONS,
  WEATHER_NAMES,
  WORLD_H,
  WORLD_TILES_H,
  WORLD_TILES_W,
  WORLD_W,
  createInitialWorldState,
  createQuestsForAct,
  getBiomeAtPixel,
} from './config';
import {
  angleDiff,
  areFactionsHostile,
  clamp,
  computeBeltStats,
  computeDetectorBeepHz,
  computeEffectiveNightAlpha,
  computeEquippedStats,
  computeNightAlpha,
  computeWaypointArrow,
  computeWeaponDamage,
  createDailyWildTerritoryBounties,
  createDispatchBoardContracts,
  dist,
  formatGameTime,
  getDailyDateKey,
  getDefaultEquippedGear,
  mergeSettings,
  nextRadioMode,
  rayIntersectsRect,
  resolveCircleRect,
  shouldWeaponJam,
  stepSurvivalNeeds,
  validateSaveData,
} from './rules';
import { SpriteAtlas } from './sprites';
import {
  ArmorId,
  ArtifactId,
  BackpackId,
  BiomeId,
  Bolt,
  BuildingBlueprintData,
  Bullet,
  ContextPrompt,
  DetectorId,
  DialogueChoice,
  DialogueUIState,
  DispatchBoardUIState,
  EmissionPhase,
  RadioMode,
  FactionId,
  FloatingText,
  Footprint,
  GameModeState,
  GameSettings,
  HelmetId,
  HUDMessage,
  HUDStateSnapshot,
  ItemId,
  LootUIState,
  MutantType,
  NPC,
  Particle,
  PlayerState,
  QuestDef,
  RainSplash,
  Rect,
  SaveData,
  ShellCasing,
  TradeUIState,
  WeaponId,
  WeatherType,
  WorldMapData,
  WorldState,
} from './types';
import { GeneratedWorld, generateWorld } from './worldGen';

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

const PARTICLE_POOL_SIZE = 320;
const BULLET_POOL_SIZE = 96;
const BOLT_POOL_SIZE = 12;
const CASING_POOL_SIZE = 64;
const FOOTPRINT_POOL_SIZE = 80;
const SPLASH_POOL_SIZE = 48;
const FLOAT_TEXT_POOL_SIZE = 32;
const DUST_MOTE_COUNT = 44;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private vignetteCanvas: HTMLCanvasElement;
  private lowHpCanvas: HTMLCanvasElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private atlas: SpriteAtlas;
  private wallPatterns = new Map<string, CanvasPattern | string>();
  private roofPatterns = new Map<string, CanvasPattern | string>();
  private lightScale = 0.5;
  public audio: AudioEngine;

  private world: GeneratedWorld;
  private worldState: WorldState;
  private player: PlayerState;
  private quests: QuestDef[];
  private settings: GameSettings;

  private mode: GameModeState = 'title';
  private outcome: 'none' | 'death' | 'victory' = 'none';
  private endingTitle = '';
  private ironmanWiped = false;
  private hasSaveCache = false;
  private weather: WeatherType = 'rain';
  private weatherTimer = 140;
  private emissionPhase: EmissionPhase = 'none';
  private emissionTimer = 0;
  private emissionCooldown = 580; // ~9.5 minutes
  private lightningFlash = 0;
  private horrorGlitchTimer = 0;
  private muzzleFlashTimer = 0;
  private muzzleFlashX = 0;
  private muzzleFlashY = 0;
  private muzzleFlashAngle = 0;

  private camX = 0;
  private camY = 0;
  private viewW = 1280;
  private viewH = 720;
  private zoom = 2;
  private trauma = 0;
  private hitstopTimer = 0;
  private hpGhost = 100;
  private totalTime = 0;
  private autoSaveTimer = 18;
  private hudSyncTimer = 0;
  private nextMsgId = 1;
  private messages: HUDMessage[] = [];
  private activeLoot: LootUIState | null = null;
  private activeTrade: TradeUIState | null = null;
  private activeDialogue: DialogueUIState | null = null;
  private activeBoard: DispatchBoardUIState | null = null;
  private boardRefreshMap: Record<string, number> = {};
  private dialogueNpcId: string | null = null;
  private dialogueZoom = 0;
  private nearBuildingName = '';
  private lootSearch: { containerId: string; label: string; progress: number; duration: number; x: number; y: number } | null = null;
  private anomalyHumLevel = 0;
  private contextPrompt: ContextPrompt | null = null;
  private detectorSignal = 0;
  private detectorNearestDist = 9999;

  // Input states
  private keysHeld = new Set<string>();
  private mouseScreenX = 640;
  private mouseScreenY = 360;
  private mouseActive = false;
  private mouseDown = false;
  private moveStickX = 0;
  private moveStickY = 0;
  private aimStickX = 0;
  private aimStickY = 0;
  private aimStickFiring = false;
  private footstepTimer = 0;

  // Pools (Zero GC in loop)
  private particles: Particle[] = [];
  private particleCursor = 0;
  private bullets: Bullet[] = [];
  private bolts: Bolt[] = [];
  private casings: ShellCasing[] = [];
  private casingCursor = 0;
  private footprints: Footprint[] = [];
  private footprintCursor = 0;
  private rainSplashes: RainSplash[] = [];
  private splashCursor = 0;
  private floatingTexts: FloatingText[] = [];
  private floatTextCursor = 0;
  private dustMotes: DustMote[] = [];
  private rainDrops: RainDrop[] = [];

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private fpsAccum = 0;
  private disposed = false;

  private onHUDUpdate: (snapshot: HUDStateSnapshot) => void;
  private onTogglePDA: () => void;
  private onTogglePause: () => void;
  private pdaOpen = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    onHUDUpdate: (snapshot: HUDStateSnapshot) => void,
    onTogglePDA: () => void,
    onTogglePause: () => void
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.ctx.imageSmoothingEnabled = false;
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
    this.vignetteCanvas = document.createElement('canvas');
    this.lowHpCanvas = document.createElement('canvas');
    this.onHUDUpdate = onHUDUpdate;
    this.onTogglePDA = onTogglePDA;
    this.onTogglePause = onTogglePause;

    this.settings = this.loadSettings();
    this.atlas = new SpriteAtlas();
    for (const [k, c] of this.atlas.walls.entries()) {
      this.wallPatterns.set(k, this.ctx.createPattern(c, 'repeat') ?? '#555');
    }
    for (const [k, c] of this.atlas.roofs.entries()) {
      this.roofPatterns.set(k, this.ctx.createPattern(c, 'repeat') ?? '#444');
    }
    this.audio = new AudioEngine();
    this.audio.updateSettings(this.settings.audio);

    this.world = generateWorld();
    this.worldState = createInitialWorldState(2, false);
    this.quests = createQuestsForAct(2);
    this.player = this.createInitialPlayer(2, false);

    this.initPools();
    this.hasSaveCache = this.getSaveSummary() !== null;
    this.camX = this.world.campfires[0].x - 95;
    this.camY = this.world.campfires[0].y;
    document.body.dataset.state = 'title';

    this.bindEvents();
    this.handleResize();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startNewGame(2, false, false);
    } else {
      this.pushHUD(true);
    }

    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
  }

  private initPools(): void {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      color: '#fff',
      alpha: 1,
      life: 0,
      maxLife: 1,
      gravity: 0,
    }));
    this.bullets = Array.from({ length: BULLET_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      damage: 0,
      ap: false,
      life: 0,
      fromPlayer: false,
      faction: 'loner' as FactionId,
      color: '#ffd27d',
    }));
    this.bolts = Array.from({ length: BOLT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      startX: 0,
      startY: 0,
      targetX: 0,
      targetY: 0,
      progress: 0,
      duration: 0.35,
      bounces: 0,
      rot: 0,
      vrot: 0,
      landed: false,
      life: 0,
    }));
    this.floatingTexts = Array.from({ length: FLOAT_TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -26,
      text: '',
      color: '#fff',
      life: 0,
      maxLife: 1.2,
    }));
    this.casings = Array.from({ length: CASING_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rot: 0,
      vrot: 0,
      color: '#e2bd5a',
      length: 3,
      bounced: false,
      life: 0,
    }));
    this.footprints = Array.from({ length: FOOTPRINT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      angle: 0,
      side: 1,
      life: 0,
      maxLife: 7,
    }));
    this.rainSplashes = Array.from({ length: SPLASH_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 0,
      maxRadius: 6,
      alpha: 0,
    }));
    this.dustMotes = Array.from({ length: DUST_MOTE_COUNT }, () => ({
      x: Math.random() * 1440,
      y: Math.random() * 900,
      vx: -6 - Math.random() * 10,
      vy: 3 + Math.random() * 6,
      size: Math.random() > 0.7 ? 2 : 1,
      alpha: 0.16 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
    }));
    this.rainDrops = Array.from({ length: 165 }, () => ({
      x: Math.random() * 1440,
      y: Math.random() * 900,
      speed: 440 + Math.random() * 210,
      len: 10 + Math.random() * 11,
    }));
  }

  private createInitialPlayer(act: 1 | 2 | 3 | 4, isFreeplay: boolean): PlayerState {
    const actBiome: BiomeId = isFreeplay
      ? 'cordon'
      : act === 1
      ? 'swamp'
      : act === 2
      ? 'cordon'
      : act === 3
      ? 'zaton'
      : 'pripyat';
    const sp = this.world.spawnPoints[actBiome];
    const weapons = [
      { id: 'pm' as WeaponId, mag: WEAPONS.pm.magSize, condition: 94, jammed: false },
      { id: 'shotgun' as WeaponId, mag: WEAPONS.shotgun.magSize, condition: 90, jammed: false },
      { id: 'ak74m' as WeaponId, mag: WEAPONS.ak74m.magSize, condition: 92, jammed: false },
    ];
    if (act === 4 || isFreeplay) {
      weapons.push({ id: 'vss', mag: WEAPONS.vss.magSize, condition: 96, jammed: false });
    }
    return {
      x: sp.x,
      y: sp.y,
      angle: 0,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      radiation: 0,
      hunger: 88,
      thirst: 86,
      bleeding: false,
      crouching: false,
      sprinting: false,
      flashlightOn: true,
      detectorActive: false,
      ammoType: 'normal',
      equippedWeaponIdx: act >= 3 || isFreeplay ? 2 : 0,
      weapons,
      inventory: [
        { id: 'medkit', qty: 3 },
        { id: 'bandage', qty: 4 },
        { id: 'antirad', qty: 2 },
        { id: 'canned_food', qty: 3 },
        { id: 'water', qty: 3 },
        { id: 'repair_kit', qty: 1 },
        { id: 'ammo_9x18', qty: 48 },
        { id: 'ammo_12x70', qty: 16 },
        { id: 'ammo_545', qty: 90 },
        { id: 'ammo_9x39', qty: act >= 3 || isFreeplay ? 30 : 10 },
        { id: 'ammo_ap', qty: 30 },
        { id: 'radio', qty: 1 },
        { id: 'nvg', qty: 1 },
        ...(isFreeplay ? [{ id: 'medusa' as ItemId, qty: 1 }] : []),
      ],
      belt: [null, null, null, null],
      reloadTimer: 0,
      fireCooldown: 0,
      boltCooldown: 0,
      stepPhase: 0,
      idlePhase: 0,
      recoilOffset: 0,
      footprintDist: 0,
      footprintSide: 1,
      hitFlash: 0,
      burnTimer: 0,
      inShelter: false,
      shelterName: '',
      equipped: getDefaultEquippedGear(),
      boltThrowAnim: 0,
      healPulseTimer: 0,
      useItemAnimTimer: 0,
      useItemAnimColor: '#66d97a',
      kills: 0,
      artifactsFound: 0,
      radioOn: false,
      radioMode: 'mix',
      nvgOn: false,
      waypoint: null,
    };
  }

  public setMinimapCanvas(c: HTMLCanvasElement | null): void {
    this.minimapCanvas = c;
  }

  public setPdaOpen(open: boolean): void {
    this.pdaOpen = open;
    if (open) {
      this.keysHeld.clear();
      this.mouseDown = false;
      this.aimStickFiring = false;
      this.activeLoot = null;
      this.activeTrade = null;
      this.activeDialogue = null;
      this.activeBoard = null;
      this.dialogueNpcId = null;
    }
    this.pushHUD(true);
  }

  public getWorldData(): GeneratedWorld {
    return this.world;
  }

  public getWorldMapData(): WorldMapData {
    return {
      worldW: WORLD_W,
      worldH: WORLD_H,
      playerX: this.player.x,
      playerY: this.player.y,
      playerAngle: this.player.angle,
      buildings: this.world.buildings.map((b) => ({
        id: b.id,
        name: b.name,
        type: b.type,
        biome: b.biome,
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        isShelter: b.isShelter,
        doors: b.doors.map((d) => ({ x: d.x, y: d.y, w: d.w, h: d.h })),
      })),
      anomalies: this.world.anomalies.map((a) => ({
        x: a.x,
        y: a.y,
        radius: a.radius,
        type: a.type,
      })),
      campfires: this.world.campfires.map((cf) => ({ x: cf.x, y: cf.y })),
      npcs: this.world.npcs.map((n) => ({
        x: n.x,
        y: n.y,
        name: n.name,
        faction: n.faction,
        isTrader: n.isTrader,
        alive: n.alive,
      })),
      artifacts: this.world.artifacts.map((a) => ({
        x: a.x,
        y: a.y,
        revealed: a.revealed,
        picked: a.picked,
      })),
      quests: this.quests.map((q) => ({ ...q })),
      waypoint: this.player.waypoint ?? null,
      activeBuilding: this.getActiveBuildingBlueprint(),
    };
  }

  private getActiveBuildingBlueprint(): BuildingBlueprintData | null {
    const px = this.player.x;
    const py = this.player.y;
    const b = this.world.buildings.find(
      (bld) => px >= bld.x && px <= bld.x + bld.w && py >= bld.y && py <= bld.y + bld.h
    );
    if (!b) return null;
    return {
      id: b.id,
      name: b.name,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      walls: b.walls.map((w) => ({ ...w })),
      doors: b.doors.map((d) => ({ x: d.x, y: d.y, w: d.w, h: d.h, open: d.open })),
      furniture: b.furniture.map((f) => ({ type: f.type, x: f.x, y: f.y, w: f.w, h: f.h })),
      containers: b.containers.map((c) => ({ id: c.id, type: c.type, x: c.x, y: c.y, looted: c.looted })),
    };
  }

  public getSettings(): GameSettings {
    return this.settings;
  }

  public updateSettings(next: GameSettings): void {
    this.settings = next;
    this.audio.updateSettings(next.audio);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    this.pushHUD(true);
  }

  private loadSettings(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = mergeSettings(JSON.parse(raw));
        if (parsed) return parsed;
      }
    } catch {
      // Fall back to defaults
    }
    return structuredClone(DEFAULT_SETTINGS);
  }

  public getSaveSummary(): SaveData | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return validateSaveData(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  public saveGame(silent = false): boolean {
    if (this.mode === 'title' || this.outcome === 'death') return false;
    try {
      const lootedContainers: string[] = [];
      for (const b of this.world.buildings) {
        for (const c of b.containers) {
          if (c.looted) lootedContainers.push(c.id);
        }
      }
      const pickedArtifacts = this.world.artifacts.filter((a) => a.picked).map((a) => a.id);
      const deadMutants = this.world.mutants.filter((m) => !m.alive).map((m) => m.id);
      const data: SaveData = {
        version: 1,
        savedAt: Date.now(),
        worldState: this.worldState,
        player: this.player,
        quests: this.quests,
        lootedContainers,
        pickedArtifacts,
        deadMutants,
        weather: this.weather,
        biomeName: getBiomeAtPixel(this.player.x, this.player.y).name,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      this.hasSaveCache = true;
      if (!silent) this.addMessage('Гру збережено у ПДА', 'success');
      this.pushHUD(true);
      return true;
    } catch {
      if (!silent) this.addMessage('Помилка збереження', 'danger');
      return false;
    }
  }

  public continueFromSave(): boolean {
    const data = this.getSaveSummary();
    if (!data) return false;
    this.audio.unlock();
    this.world = generateWorld();
    this.worldState = data.worldState;
    this.player = {
      ...data.player,
      idlePhase: data.player.idlePhase ?? 0,
      recoilOffset: data.player.recoilOffset ?? 0,
      footprintDist: data.player.footprintDist ?? 0,
      footprintSide: data.player.footprintSide ?? 1,
      equipped: data.player.equipped ?? getDefaultEquippedGear(),
      boltThrowAnim: 0,
      healPulseTimer: 0,
      useItemAnimTimer: 0,
      useItemAnimColor: '#66d97a',
      radioOn: data.player.radioOn ?? false,
      radioMode: data.player.radioMode ?? 'mix',
      nvgOn: data.player.nvgOn ?? false,
      waypoint: data.player.waypoint ?? null,
    };
    this.activeDialogue = null;
    this.activeBoard = null;
    this.dialogueNpcId = null;
    this.lootSearch = null;
    this.hpGhost = this.player.hp;
    this.quests = data.quests;
    this.weather = data.weather;
    this.emissionPhase = 'none';
    this.emissionTimer = 0;

    const lootedSet = new Set(data.lootedContainers ?? []);
    for (const b of this.world.buildings) {
      for (const c of b.containers) {
        if (lootedSet.has(c.id)) {
          c.looted = true;
          c.items = [];
          c.money = 0;
        }
      }
    }
    const pickedSet = new Set(data.pickedArtifacts ?? []);
    for (const a of this.world.artifacts) {
      if (pickedSet.has(a.id)) a.picked = true;
    }
    const deadSet = new Set(data.deadMutants ?? []);
    for (const m of this.world.mutants) {
      if (deadSet.has(m.id)) m.alive = false;
    }

    this.mode = 'playing';
    this.outcome = 'none';
    this.ironmanWiped = false;
    this.pdaOpen = false;
    this.activeLoot = null;
    this.activeTrade = null;
    this.keysHeld.clear();
    this.mouseDown = false;
    this.camX = this.player.x;
    this.camY = this.player.y;
    document.body.dataset.state = 'playing';
    this.addMessage(`Повернення: ${this.worldState.hero} · ${getBiomeAtPixel(this.player.x, this.player.y).name}`, 'info');
    this.pushHUD(true);
    return true;
  }

  public startNewGame(act: 1 | 2 | 3 | 4, isFreeplay = false, unlockAudio = true): void {
    if (unlockAudio) this.audio.unlock();
    this.world = generateWorld();
    this.worldState = createInitialWorldState(act, isFreeplay);
    this.quests = createQuestsForAct(act);
    this.player = this.createInitialPlayer(act, isFreeplay);
    this.hpGhost = this.player.hp;
    this.weather = act === 1 ? 'rain' : act === 4 ? 'cloudy' : 'clear';
    this.weatherTimer = 95;
    this.emissionPhase = 'none';
    this.emissionTimer = 0;
    this.emissionCooldown = 580;
    this.outcome = 'none';
    this.endingTitle = '';
    this.ironmanWiped = false;
    this.activeLoot = null;
    this.activeTrade = null;
    this.activeDialogue = null;
    this.activeBoard = null;
    this.dialogueNpcId = null;
    this.dialogueZoom = 0;
    this.lootSearch = null;
    this.audio.setAnomalyHum(0);
    this.audio.setRadioEnabled(false, 'mix');
    this.pdaOpen = false;
    this.messages = [];
    this.keysHeld.clear();
    this.mouseDown = false;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.mode = 'playing';
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.saveGame(true);
    this.addMessage(
      isFreeplay ? 'Фриплей: досліджуйте Зону вільно' : `Початок: Акт ${act} (${this.worldState.year}) · ${this.worldState.hero}`,
      'success'
    );
    this.pushHUD(true);
  }

  public transitionToAct(act: 1 | 2 | 3 | 4): void {
    this.worldState.act = act;
    this.worldState.year = act === 1 ? 2011 : act === 2 ? 2012 : act === 3 ? 2012 : 2022;
    this.worldState.hero = act === 1 ? 'Шрам' : act === 2 ? 'Стрілець' : act === 3 ? 'Дегтярьов' : 'Скіф';
    this.worldState.faction = act === 1 ? 'spark' : 'loner';
    this.worldState.day += 1;
    const biome: BiomeId = act === 1 ? 'swamp' : act === 2 ? 'cordon' : act === 3 ? 'zaton' : 'pripyat';
    const sp = this.world.spawnPoints[biome];
    this.player.x = sp.x;
    this.player.y = sp.y;
    this.player.hp = Math.min(100, this.player.hp + 35);
    this.camX = sp.x;
    this.camY = sp.y;
    this.quests = createQuestsForAct(act);
    this.addMessage(`Перехід до Акту ${act} (${this.worldState.year}): ${this.worldState.hero}`, 'success');
    this.saveGame(true);
    this.pushHUD(true);
  }

  public pauseGame(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.keysHeld.clear();
    this.mouseDown = false;
    this.aimStickFiring = false;
    document.body.dataset.state = 'paused';
    this.pushHUD(true);
  }

  public resumeGame(): void {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    this.keysHeld.clear();
    document.body.dataset.state = 'playing';
    this.pushHUD(true);
  }

  public returnToTitle(): void {
    if (this.mode === 'playing' || this.mode === 'paused') {
      this.saveGame(true);
    }
    this.mode = 'title';
    this.outcome = 'none';
    this.pdaOpen = false;
    this.activeLoot = null;
    this.activeTrade = null;
    this.activeDialogue = null;
    this.activeBoard = null;
    this.dialogueNpcId = null;
    this.dialogueZoom = 0;
    this.lootSearch = null;
    this.audio.setAnomalyHum(0);
    this.audio.setRadioEnabled(false, 'mix');
    this.weather = 'rain';
    this.emissionPhase = 'none';
    this.keysHeld.clear();
    this.mouseDown = false;
    this.camX = this.world.campfires[0].x;
    this.camY = this.world.campfires[0].y;
    document.body.dataset.state = 'title';
    this.pushHUD(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.pushHUD(true);
  }

  public triggerEmission(): void {
    this.audio.unlock();
    this.emissionPhase = 'warning';
    this.emissionTimer = 30;
    this.weather = 'emission';
    this.addMessage('УВАГА! Наближається Викид. Негайно знайдіть укриття!', 'danger');
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.audio.playThunder();
    this.pushHUD(true);
  }

  // Mobile / HUD direct action triggers
  public setMoveStick(x: number, y: number): void {
    this.moveStickX = clamp(x, -1, 1);
    this.moveStickY = clamp(y, -1, 1);
  }

  public setAimStick(x: number, y: number, firing: boolean): void {
    this.aimStickX = clamp(x, -1, 1);
    this.aimStickY = clamp(y, -1, 1);
    this.aimStickFiring = firing;
    if (Math.hypot(x, y) > 0.15) {
      this.player.angle = Math.atan2(y, x);
      this.mouseActive = false;
    }
  }

  public toggleFlashlight(): void {
    this.audio.unlock();
    this.player.flashlightOn = !this.player.flashlightOn;
    this.audio.playEmptyClick();
    this.pushHUD(true);
  }

  public toggleDetector(): void {
    this.audio.unlock();
    this.player.detectorActive = !this.player.detectorActive;
    this.audio.playEmptyClick();
    this.addMessage(this.player.detectorActive ? 'Детектор увімкнено' : 'Детектор прибрано', 'info');
    this.pushHUD(true);
  }

  public toggleCrouch(): void {
    this.player.crouching = !this.player.crouching;
    this.pushHUD(true);
  }

  public switchWeapon(idx?: number): void {
    if (typeof idx === 'number') {
      if (idx >= 0 && idx < this.player.weapons.length) {
        this.player.equippedWeaponIdx = idx;
      }
    } else {
      this.player.equippedWeaponIdx = (this.player.equippedWeaponIdx + 1) % this.player.weapons.length;
    }
    this.player.reloadTimer = 0;
    this.audio.playEmptyClick();
    this.pushHUD(true);
  }

  public toggleAmmoType(): void {
    this.player.ammoType = this.player.ammoType === 'normal' ? 'ap' : 'normal';
    this.addMessage(this.player.ammoType === 'ap' ? 'Тип набоїв: Бронебійні (AP)' : 'Тип набоїв: Звичайні', 'info');
    this.pushHUD(true);
  }

  public startReload(): void {
    this.audio.unlock();
    const w = this.player.weapons[this.player.equippedWeaponIdx];
    const def = WEAPONS[w.id];
    if (w.jammed) {
      w.jammed = false;
      this.player.reloadTimer = 0.7;
      this.audio.playReload();
      this.addMessage('Клин зброї усунено', 'success');
      this.pushHUD(true);
      return;
    }
    if (this.player.reloadTimer > 0 || w.mag >= def.magSize) return;
    const reserve = this.getItemCount(this.player.ammoType === 'ap' ? 'ammo_ap' : def.ammoItem);
    if (reserve <= 0) {
      this.audio.playEmptyClick();
      this.addMessage('Немає набоїв для перезарядки!', 'warn');
      return;
    }
    this.player.reloadTimer = def.reloadTime;
    this.audio.playReload();
    this.pushHUD(true);
  }

  public throwBolt(): void {
    this.audio.unlock();
    if (this.player.boltCooldown > 0) return;
    const bolt = this.bolts.find((b) => !b.active) ?? this.bolts[0];
    const range = 175;
    const tx = clamp(this.player.x + Math.cos(this.player.angle) * range, 16, WORLD_W - 16);
    const ty = clamp(this.player.y + Math.sin(this.player.angle) * range, 16, WORLD_H - 16);
    bolt.active = true;
    bolt.startX = this.player.x + Math.cos(this.player.angle) * 8;
    bolt.startY = this.player.y + Math.sin(this.player.angle) * 8;
    bolt.x = bolt.startX;
    bolt.y = bolt.startY;
    bolt.z = 9;
    bolt.vx = (tx - bolt.startX) * 2.15;
    bolt.vy = (ty - bolt.startY) * 2.15;
    bolt.vz = 115;
    bolt.targetX = tx;
    bolt.targetY = ty;
    bolt.progress = 0;
    bolt.duration = 0.36;
    bolt.bounces = 0;
    bolt.rot = 0;
    bolt.vrot = 16;
    bolt.landed = false;
    bolt.life = 2.8;
    this.player.boltThrowAnim = 0.28;
    this.player.boltCooldown = 0.45;
    this.audio.playEmptyClick();
  }

  public useQuickMedkit(): void {
    if (this.getItemCount('medkit') > 0) {
      this.useItem('medkit');
    } else if (this.getItemCount('bandage') > 0) {
      this.useItem('bandage');
    } else {
      this.addMessage('Немає аптечок або бинтів', 'warn');
    }
  }

  public interact(): void {
    this.audio.unlock();
    if (this.mode !== 'playing' || this.pdaOpen) return;
    if (this.activeLoot) {
      this.takeAllLoot();
      return;
    }
    if (this.activeTrade) {
      this.activeTrade = null;
      this.pushHUD(true);
      return;
    }
    if (this.activeDialogue) {
      this.closeDialogue();
      return;
    }
    if (this.activeBoard) {
      this.closeDispatchBoard();
      return;
    }
    const prompt = this.contextPrompt;
    if (!prompt) return;

    if (prompt.type === 'door') {
      for (const b of this.world.buildings) {
        const d = b.doors.find((door) => door.id === prompt.id);
        if (d) {
          d.open = !d.open;
          this.audio.playDoorCreak();
          this.vibrate(25);
          break;
        }
      }
    } else if (prompt.type === 'container') {
      for (const b of this.world.buildings) {
        const c = b.containers.find((ct) => ct.id === prompt.id);
        if (c && !c.looted && !this.lootSearch) {
          const label =
            c.type === 'safe'
              ? 'Сейф'
              : c.type === 'crate_army'
              ? 'Армійський ящик'
              : c.type === 'med_box'
              ? 'Аптечний ящик'
              : 'Дерев\'яний ящик';
          this.lootSearch = {
            containerId: c.id,
            label,
            progress: 0,
            duration: c.type === 'safe' ? 0.85 : 0.65,
            x: c.x,
            y: c.y,
          };
          this.audio.playEmptyClick();
          break;
        }
      }
    } else if (prompt.type === 'artifact') {
      const a = this.world.artifacts.find((art) => art.id === prompt.id);
      if (a && !a.picked && a.revealed) {
        a.picked = true;
        this.addItem(a.artifactId, 1);
        this.player.artifactsFound++;
        if (!this.worldState.discoveredArtifacts.includes(a.artifactId)) {
          this.worldState.discoveredArtifacts.push(a.artifactId);
        }
        this.advanceQuestProgress('find_artifact', 1);
        this.audio.playArtifactSound(a.artifactId);
        this.vibrate(40);
        this.spawnFloatingText(a.x, a.y - 12, `+1 ${ARTIFACTS[a.artifactId].name}`, ARTIFACTS[a.artifactId].color);
        this.addMessage(`Підібрано артефакт: ${ARTIFACTS[a.artifactId].name}`, 'success');
        this.saveGame(true);
      }
    } else if (prompt.type === 'npc') {
      const npc = this.world.npcs.find((n) => n.id === prompt.id);
      if (npc && npc.alive) {
        this.openDialogue(npc);
      }
    } else if (prompt.type === 'board') {
      this.openDispatchBoard(prompt.id);
    }
    this.pushHUD(true);
  }

  private openDialogue(npc: NPC): void {
    const quest = npc.questId ? this.quests.find((q) => q.id === npc.questId) : undefined;
    const choices: DialogueChoice[] = [];
    if (npc.isTrader) {
      choices.push({ id: 'trade', label: 'Показати товар / Торгувати', icon: 'trade', tone: 'amber' });
    } else {
      choices.push({ id: 'trade', label: 'Обмінятися припасами', icon: 'trade', tone: 'amber' });
    }
    if (quest && !quest.claimed) {
      choices.push({
        id: 'quest',
        label: quest.completed ? `Отримати нагороду: ${quest.title}` : `Завдання: ${quest.title}`,
        icon: 'quest',
        tone: quest.completed ? 'green' : 'cyan',
      });
    }
    choices.push({ id: 'rumor', label: 'Що нового в Зоні?', icon: 'info', tone: 'neutral' });
    choices.push({ id: 'rep', label: `Репутація (${FACTIONS[npc.faction].name})`, icon: 'rep', tone: 'neutral' });
    choices.push({ id: 'leave', label: 'До зустрічі, сталкере.', icon: 'leave', tone: 'neutral' });

    this.dialogueNpcId = npc.id;
    this.keysHeld.clear();
    this.mouseDown = false;
    this.aimStickFiring = false;
    const rep = this.worldState.reputation[npc.faction] ?? 0;
    this.activeDialogue = {
      npcId: npc.id,
      npcName: npc.name,
      faction: npc.faction,
      reputation: rep,
      text: npc.dialogLines[0] ?? 'Здоров, сталкере. Чим можу допомогти?',
      isTrader: npc.isTrader,
      emotion: rep < -15 ? 'angry' : quest?.completed ? 'surprised' : 'calm',
      quest,
      choices,
    };
    this.audio.playRadioStaticBurst();
  }

  public selectDialogueChoice(choiceId: string): void {
    if (!this.activeDialogue || !this.dialogueNpcId) return;
    const npc = this.world.npcs.find((n) => n.id === this.dialogueNpcId);
    if (!npc) {
      this.closeDialogue();
      return;
    }
    if (choiceId === 'leave') {
      this.closeDialogue();
      return;
    }
    if (choiceId === 'trade') {
      const quest = npc.questId ? this.quests.find((q) => q.id === npc.questId) : undefined;
      const stock: { itemId: ItemId; price: number }[] = [
        { itemId: 'medkit', price: ITEMS.medkit.price },
        { itemId: 'bandage', price: ITEMS.bandage.price },
        { itemId: 'antirad', price: ITEMS.antirad.price },
        { itemId: 'canned_food', price: ITEMS.canned_food.price },
        { itemId: 'water', price: ITEMS.water.price },
        { itemId: 'repair_kit', price: ITEMS.repair_kit.price },
        { itemId: 'ammo_9x18', price: ITEMS.ammo_9x18.price },
        { itemId: 'ammo_12x70', price: ITEMS.ammo_12x70.price },
        { itemId: 'ammo_545', price: ITEMS.ammo_545.price },
        { itemId: 'ammo_9x39', price: ITEMS.ammo_9x39.price },
        { itemId: 'ammo_ap', price: ITEMS.ammo_ap.price },
        ...(npc.isTrader
          ? [
              { itemId: 'helmet_gasmask' as ItemId, price: ITEMS.helmet_gasmask.price },
              { itemId: 'armor_sunrise' as ItemId, price: ITEMS.armor_sunrise.price },
              { itemId: 'pack_tourist' as ItemId, price: ITEMS.pack_tourist.price },
              { itemId: 'det_bear' as ItemId, price: ITEMS.det_bear.price },
              { itemId: 'radio' as ItemId, price: ITEMS.radio.price },
              { itemId: 'nvg' as ItemId, price: ITEMS.nvg.price },
            ]
          : []),
      ];
      this.activeTrade = {
        npcId: npc.id,
        npcName: npc.name,
        faction: npc.faction,
        dialog: npc.dialogLines[0] ?? 'Дивись, що є у схованці.',
        stock: npc.isTrader ? stock : stock.slice(0, 5),
        weaponStock: npc.isTrader ? ['pm', 'shotgun', 'ak74m', 'vss'] : [],
        quest,
      };
      this.activeDialogue = null;
      this.dialogueNpcId = null;
      this.pushHUD(true);
      return;
    }
    if (choiceId === 'quest') {
      const quest = npc.questId ? this.quests.find((q) => q.id === npc.questId) : undefined;
      if (quest?.completed && !quest.claimed) {
        this.claimQuestReward(quest.id);
        this.activeDialogue = {
          ...this.activeDialogue,
          text: 'Гарна робота, сталкере! Ось твоя чесно зароблена нагорода. Заходь ще.',
          quest: { ...quest, claimed: true },
        };
      } else if (quest) {
        this.activeDialogue = {
          ...this.activeDialogue,
          text: `${quest.description} Прогрес: ${quest.progress}/${quest.targetCount}. Нагорода: ${quest.rewardMoney} RU.`,
        };
      }
      this.audio.playRadioStaticBurst();
      this.pushHUD(true);
      return;
    }
    if (choiceId === 'rumor') {
      const line =
        npc.dialogLines[1 + Math.floor(Math.random() * Math.max(1, npc.dialogLines.length - 1))] ??
        'Кажуть, після останнього Викиду біля Електри з\'явилися рідкісні артефакти. Не забувай про болти!';
      this.activeDialogue = { ...this.activeDialogue, text: line };
      this.audio.playRadioStaticBurst();
      this.pushHUD(true);
      return;
    }
    if (choiceId === 'rep') {
      const rep = this.worldState.reputation[npc.faction] ?? 0;
      const tone = rep >= 20 ? 'У нас тобі раді, сталкере.' : rep >= -10 ? 'Поки що ставимося нейтрально.' : 'Тримай руки при собі.';
      this.activeDialogue = {
        ...this.activeDialogue,
        reputation: rep,
        text: `Твоя репутація серед «${FACTIONS[npc.faction].name}»: ${rep >= 0 ? '+' : ''}${rep}. ${tone}`,
      };
      this.audio.playRadioStaticBurst();
      this.pushHUD(true);
    }
  }

  public closeDialogue(): void {
    this.audio.stopSpeech();
    this.activeDialogue = null;
    this.dialogueNpcId = null;
    this.pushHUD(true);
  }

  public openDispatchBoard(buildingId: string): void {
    const b = this.world.buildings.find((bld) => bld.id === buildingId);
    if (!b) return;
    const refreshCount = this.boardRefreshMap[b.id] ?? 0;
    const baseContracts = createDispatchBoardContracts(b.id, b.biome, refreshCount);
    const contracts =
      b.id === 'bar_100'
        ? [...createDailyWildTerritoryBounties(getDailyDateKey()), ...baseContracts]
        : baseContracts;
    this.activeBoard = {
      boardId: b.id,
      buildingName: b.name,
      biome: b.biome,
      contracts,
      refreshCount,
    };
    this.audio.playEmptyClick();
    this.pushHUD(true);
  }

  public closeDispatchBoard(): void {
    this.activeBoard = null;
    this.pushHUD(true);
  }

  public refreshDispatchBoard(): void {
    if (!this.activeBoard) return;
    const id = this.activeBoard.boardId;
    const next = (this.boardRefreshMap[id] ?? 0) + 1;
    this.boardRefreshMap[id] = next;
    const baseContracts = createDispatchBoardContracts(id, this.activeBoard.biome, next);
    const contracts =
      id === 'bar_100'
        ? [...createDailyWildTerritoryBounties(getDailyDateKey()), ...baseContracts]
        : baseContracts;
    this.activeBoard = {
      ...this.activeBoard,
      contracts,
      refreshCount: next,
    };
    this.audio.playRadioStaticBurst();
    this.addMessage('Дошку контрактів оновлено новими оголошеннями', 'info');
    this.pushHUD(true);
  }

  public acceptBoardContract(contractId: string): void {
    if (!this.activeBoard) return;
    const contract = this.activeBoard.contracts.find((c) => c.id === contractId);
    if (!contract) return;
    if (this.quests.some((q) => q.id === contract.id)) {
      this.addMessage('Цей контракт уже прийнято', 'info');
      return;
    }
    const activeSideCount = this.quests.filter((q) => !q.isMain && !q.claimed).length;
    if (activeSideCount >= 6) {
      this.addMessage('Забагато активних контрактів (макс. 6). Завершіть поточні.', 'warn');
      return;
    }
    this.quests.push({ ...contract });
    this.audio.playPickup();
    this.addMessage(`Прийнято контракт: ${contract.title}`, 'success');
    this.saveGame(true);
    this.pushHUD(true);
  }

  public toggleRadio(): void {
    this.audio.unlock();
    if (this.getItemCount('radio') <= 0) {
      this.addMessage('У вас немає радіоприймача «Вега»', 'warn');
      return;
    }
    const next = !(this.player.radioOn ?? false);
    const mode = this.player.radioMode ?? 'mix';
    this.player.radioOn = next;
    this.player.radioMode = mode;
    this.audio.setRadioEnabled(next, mode);
    this.addMessage(
      next ? `Радіо увімкнено: ${this.audio.getRadioTrackName(mode)}` : 'Радіо вимкнено',
      'info'
    );
    this.pushHUD(true);
  }

  public cycleRadioMode(): void {
    this.audio.unlock();
    if (this.getItemCount('radio') <= 0) return;
    const mode = nextRadioMode(this.player.radioMode ?? 'mix');
    this.player.radioMode = mode;
    if (!this.player.radioOn) {
      this.player.radioOn = true;
    }
    this.audio.setRadioEnabled(true, mode);
    const label =
      mode === 'guitar' ? 'Акустична гітара' : mode === 'static' ? 'Аномальні перешкоди' : 'Гітара + ефір';
    this.addMessage(`Хвиля радіо: ${label}`, 'info');
    this.pushHUD(true);
  }

  public toggleNvg(): void {
    this.audio.unlock();
    if (this.getItemCount('nvg') <= 0) {
      this.addMessage('У вас немає ПНБ-1 «Око»', 'warn');
      return;
    }
    const next = !(this.player.nvgOn ?? false);
    this.player.nvgOn = next;
    this.audio.playNvgToggle(next);
    this.addMessage(next ? 'ПНБ «Око» активовано' : 'ПНБ «Око» вимкнено', 'info');
    this.pushHUD(true);
  }

  public setWaypoint(x: number | null, y?: number): void {
    if (x === null || y === undefined) {
      this.player.waypoint = null;
      this.addMessage('Мітку на мапі знято', 'info');
    } else {
      this.player.waypoint = { x: clamp(x, 0, WORLD_W), y: clamp(y, 0, WORLD_H) };
      this.audio.playEmptyClick();
      this.addMessage('Помаранчеву мітку встановлено на ПДА та мінімапі', 'info');
    }
    this.pushHUD(true);
  }

  public useQuickSlot(slotIdx: number): void {
    const slot = QUICK_BAR_ITEMS[slotIdx];
    if (!slot) return;
    if (this.getItemCount(slot.id) <= 0) {
      this.audio.playEmptyClick();
      this.addMessage(`Немає: ${slot.label}`, 'warn');
      return;
    }
    this.useItem(slot.id);
  }

  public closeLoot(): void {
    this.activeLoot = null;
    this.pushHUD(true);
  }

  public closeTrade(): void {
    this.activeTrade = null;
    this.pushHUD(true);
  }

  public takeAllLoot(): void {
    if (!this.activeLoot) return;
    this.applyContainerLoot(this.activeLoot.containerId);
    this.activeLoot = null;
    this.pushHUD(true);
  }

  private applyContainerLoot(containerId: string): void {
    for (const b of this.world.buildings) {
      const c = b.containers.find((ct) => ct.id === containerId);
      if (c && !c.looted) {
        c.looted = true;
        c.openProgress = 1;
        const mult = DIFFICULTY_MULT[this.settings.gameplay.difficulty].lootPrice;
        const cash = Math.round(c.money * mult);
        this.worldState.money += cash;
        let delayOffset = 0;
        for (const it of c.items) {
          this.addItem(it.id, it.qty);
          if (it.id === 'intel_docs') {
            this.advanceQuestProgress('find_docs', it.qty);
          }
          this.spawnFloatingText(c.x, c.y - 12 - delayOffset, `+${it.qty} ${ITEMS[it.id].name}`, '#f0e2a8');
          delayOffset += 11;
        }
        if (cash > 0) {
          this.spawnFloatingText(c.x, c.y - 12 - delayOffset, `+${cash} RU`, '#e6b84c');
        }
        this.audio.playPickup();
        this.vibrate(25);
        this.addMessage(`Обшукано: +${cash} RU та ${c.items.length} поз.`, 'success');
        this.saveGame(true);
        break;
      }
    }
  }

  public buyItem(itemId: ItemId): void {
    const def = ITEMS[itemId];
    if (this.worldState.money < def.price) {
      this.addMessage('Недостатньо грошей (RU)', 'warn');
      return;
    }
    const qty = def.category === 'ammo' ? 20 : 1;
    this.worldState.money -= def.price;
    this.addItem(itemId, qty);
    this.audio.playPickup();
    this.pushHUD(true);
  }

  public buyWeapon(weaponId: WeaponId): void {
    if (this.player.weapons.some((w) => w.id === weaponId)) {
      this.addMessage('Ця зброя вже є у вас', 'info');
      return;
    }
    const def = WEAPONS[weaponId];
    if (this.worldState.money < def.price) {
      this.addMessage('Недостатньо грошей (RU)', 'warn');
      return;
    }
    this.worldState.money -= def.price;
    this.player.weapons.push({ id: weaponId, mag: def.magSize, condition: 100, jammed: false });
    this.player.equippedWeaponIdx = this.player.weapons.length - 1;
    this.audio.playPickup();
    this.addMessage(`Куплено: ${def.name}`, 'success');
    this.pushHUD(true);
  }

  public sellItem(itemId: ItemId): void {
    if (this.getItemCount(itemId) <= 0) return;
    const def = ITEMS[itemId];
    const beltBonus = computeBeltStats(this.player.belt).carryBonus;
    const sellPrice = Math.round(def.price * 0.65 * (1 + beltBonus));
    this.removeItem(itemId, 1);
    this.worldState.money += sellPrice;
    this.audio.playPickup();
    this.addMessage(`Продано ${def.name} за ${sellPrice} RU`, 'success');
    this.pushHUD(true);
  }

  public claimQuestReward(questId: string): void {
    const q = this.quests.find((item) => item.id === questId);
    if (!q || !q.completed || q.claimed) return;
    q.claimed = true;
    this.worldState.money += q.rewardMoney;
    for (const r of q.rewardItems) this.addItem(r.id, r.qty);
    this.audio.playPickup();
    this.addMessage(`Нагорода отримана: +${q.rewardMoney} RU`, 'success');
    if (q.id === 'main_act4') {
      this.triggerVictory('Фінал «Серце Чорнобиля»: Зона відкрила таємницю');
    }
    this.saveGame(true);
    this.pushHUD(true);
  }

  public useItem(itemId: ItemId): void {
    if (this.getItemCount(itemId) <= 0) return;
    const def = ITEMS[itemId];
    if (def.isArtifact) {
      this.equipArtifact(itemId as ArtifactId);
      return;
    }
    if (def.category === 'helmet' && def.equipId) {
      this.player.equipped.helmet = def.equipId as HelmetId;
      this.audio.playPickup();
      this.addMessage(`Одягнено: ${def.name}`, 'success');
      this.pushHUD(true);
      return;
    }
    if (def.category === 'armor' && def.equipId) {
      this.player.equipped.armor = def.equipId as ArmorId;
      this.audio.playPickup();
      this.addMessage(`Одягнено: ${def.name}`, 'success');
      this.pushHUD(true);
      return;
    }
    if (def.category === 'backpack' && def.equipId) {
      this.player.equipped.backpack = def.equipId as BackpackId;
      this.audio.playPickup();
      this.addMessage(`Екіпіровано: ${def.name}`, 'success');
      this.pushHUD(true);
      return;
    }
    if (def.category === 'detector' && def.equipId) {
      this.player.equipped.detector = def.equipId as DetectorId;
      this.audio.playPickup();
      this.addMessage(`Активний детектор: ${def.name}`, 'success');
      this.pushHUD(true);
      return;
    }
    if (itemId === 'radio') {
      this.toggleRadio();
      return;
    }
    if (itemId === 'nvg') {
      this.toggleNvg();
      return;
    }

    if (itemId === 'medkit') {
      this.player.hp = Math.min(100, this.player.hp + 45);
      this.player.healPulseTimer = 0.7;
      this.player.useItemAnimTimer = 0.55;
      this.player.useItemAnimColor = '#5cd65c';
      this.spawnFloatingText(this.player.x, this.player.y - 16, '+45 HP', '#6ef07a');
      this.spawnHealParticles('#5cd65c');
      this.audio.playHealShimmer();
      this.removeItem(itemId, 1);
      this.addMessage('Аптечка: +45 HP', 'success');
    } else if (itemId === 'bandage') {
      this.player.bleeding = false;
      this.player.hp = Math.min(100, this.player.hp + 10);
      this.player.healPulseTimer = 0.45;
      this.player.useItemAnimTimer = 0.45;
      this.player.useItemAnimColor = '#d4f5dc';
      this.spawnFloatingText(this.player.x, this.player.y - 16, '+10 HP', '#9df5aa');
      this.spawnHealParticles('#d4f5dc');
      this.audio.playHealShimmer();
      this.removeItem(itemId, 1);
      this.addMessage('Бинт: кровотечу зупинено', 'success');
    } else if (itemId === 'antirad') {
      this.player.radiation = Math.max(0, this.player.radiation - 55);
      this.player.useItemAnimTimer = 0.5;
      this.player.useItemAnimColor = '#57e3ff';
      this.spawnFloatingText(this.player.x, this.player.y - 16, '-55 РАД', '#57e3ff');
      this.spawnHealParticles('#57e3ff');
      this.audio.playPickup();
      this.removeItem(itemId, 1);
      this.addMessage('Антирад: -55 радіації', 'success');
    } else if (itemId === 'canned_food') {
      this.player.hunger = Math.min(100, this.player.hunger + 40);
      this.player.useItemAnimTimer = 0.45;
      this.player.useItemAnimColor = '#e6b84c';
      this.spawnFloatingText(this.player.x, this.player.y - 16, '+40 СИТІСТЬ', '#f2cf72');
      this.audio.playPickup();
      this.removeItem(itemId, 1);
      this.addMessage('Консерва: +40 ситості', 'success');
    } else if (itemId === 'water') {
      this.player.thirst = Math.min(100, this.player.thirst + 45);
      this.player.stamina = Math.min(100, this.player.stamina + 50);
      this.player.useItemAnimTimer = 0.45;
      this.player.useItemAnimColor = '#4cb8b0';
      this.spawnFloatingText(this.player.x, this.player.y - 16, '+50 ВИТР.', '#6ce3da');
      this.audio.playPickup();
      this.removeItem(itemId, 1);
      this.addMessage('Енергетик: +45 спрага, +50 витривалість', 'success');
    } else if (itemId === 'repair_kit') {
      const w = this.player.weapons[this.player.equippedWeaponIdx];
      w.condition = Math.min(100, w.condition + 35);
      w.jammed = false;
      this.spawnFloatingText(this.player.x, this.player.y - 16, '+35% ЗБРОЯ', '#e0c690');
      this.audio.playReload();
      this.removeItem(itemId, 1);
      this.addMessage(`${WEAPONS[w.id].name}: стан відновлено (+35%)`, 'success');
    }
    this.pushHUD(true);
  }

  private spawnHealParticles(color: string): void {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.spawnParticle(
        this.player.x + Math.cos(a) * 10,
        this.player.y + Math.sin(a) * 6,
        Math.cos(a) * 14,
        -28 - Math.random() * 18,
        2.5,
        color,
        0.55
      );
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    const ft = this.floatingTexts[this.floatTextCursor];
    this.floatTextCursor = (this.floatTextCursor + 1) % FLOAT_TEXT_POOL_SIZE;
    ft.active = true;
    ft.x = x;
    ft.y = y;
    ft.vy = -24;
    ft.text = text;
    ft.color = color;
    ft.life = 1.45;
    ft.maxLife = 1.45;
  }

  public dropItem(itemId: ItemId): void {
    this.removeItem(itemId, 1);
    this.pushHUD(true);
  }

  public equipArtifact(artId: ArtifactId): void {
    const emptyIdx = this.player.belt.findIndex((s) => s === null);
    if (emptyIdx === -1) {
      this.addMessage('Пояс повний (макс. 4 артефакти)', 'warn');
      return;
    }
    if (this.getItemCount(artId) <= 0) return;
    this.removeItem(artId, 1);
    this.player.belt[emptyIdx] = artId;
    this.audio.playPickup();
    this.addMessage(`На поясі: ${ARTIFACTS[artId].name}`, 'success');
    this.pushHUD(true);
  }

  public unequipArtifact(slotIdx: number): void {
    const artId = this.player.belt[slotIdx];
    if (!artId) return;
    this.player.belt[slotIdx] = null;
    this.addItem(artId, 1);
    this.audio.playEmptyClick();
    this.pushHUD(true);
  }

  private getItemCount(itemId: ItemId): number {
    return this.player.inventory.find((i) => i.id === itemId)?.qty ?? 0;
  }

  private addItem(itemId: ItemId, qty: number): void {
    const existing = this.player.inventory.find((i) => i.id === itemId);
    if (existing) existing.qty += qty;
    else this.player.inventory.push({ id: itemId, qty });
  }

  private removeItem(itemId: ItemId, qty: number): void {
    const idx = this.player.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    this.player.inventory[idx].qty -= qty;
    if (this.player.inventory[idx].qty <= 0) {
      this.player.inventory.splice(idx, 1);
    }
  }

  private addMessage(text: string, tone: HUDMessage['tone'] = 'info'): void {
    this.messages.unshift({ id: this.nextMsgId++, text, tone, timer: 4.5 });
    if (this.messages.length > 4) this.messages.length = 4;
  }

  private vibrate(ms: number): void {
    if (this.settings.controls.vibration && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch {
        // Unsupported
      }
    }
  }

  private advanceQuestProgress(
    type: QuestDef['targetType'],
    amount: number,
    biome?: BiomeId,
    creature?: MutantType
  ): void {
    for (const q of this.quests) {
      if (q.completed || q.targetType !== type) continue;
      if (q.targetBiome && biome && q.targetBiome !== biome && q.targetType === 'reach_zone') continue;
      if (q.targetCreature && q.targetType === 'kill_mutants' && q.targetCreature !== creature) continue;
      q.progress = Math.min(q.targetCount, q.progress + amount);
      if (q.progress >= q.targetCount) {
        q.completed = true;
        this.addMessage(`Завдання виконано: ${q.title}!`, 'success');
      }
    }
  }

  private triggerVictory(title: string): void {
    this.endingTitle = title;
    if (!this.worldState.endingsUnlocked.includes(title)) {
      this.worldState.endingsUnlocked.push(title);
    }
    this.outcome = 'victory';
    this.mode = 'gameover';
    document.body.dataset.state = 'gameover';
    this.saveGame(true);
    this.pushHUD(true);
  }

  private triggerDeath(): void {
    this.outcome = 'death';
    this.mode = 'gameover';
    document.body.dataset.state = 'gameover';
    if (this.settings.gameplay.ironman) {
      try {
        localStorage.removeItem(SAVE_KEY);
      } catch {
        // Ignore
      }
      this.hasSaveCache = false;
      this.ironmanWiped = true;
    }
    this.audio.playHit(true);
    this.pushHUD(true);
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number,
    gravity = 0
  ): void {
    const density = this.settings.graphics.particles;
    if (density === 'low' && Math.random() > 0.4) return;
    if (density === 'medium' && Math.random() > 0.78) return;
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.alpha = 1;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.gravity = gravity;
  }

  private spawnCasing(x: number, y: number, angle: number, weaponId: WeaponId): void {
    const c = this.casings[this.casingCursor];
    this.casingCursor = (this.casingCursor + 1) % CASING_POOL_SIZE;
    const ejectAng = angle + Math.PI / 2 + (Math.random() - 0.5) * 0.55;
    const spd = 28 + Math.random() * 24;
    c.active = true;
    c.x = x;
    c.y = y;
    c.z = 5;
    c.vx = Math.cos(ejectAng) * spd;
    c.vy = Math.sin(ejectAng) * spd;
    c.vz = 38 + Math.random() * 18;
    c.rot = Math.random() * Math.PI * 2;
    c.vrot = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 10);
    c.color = weaponId === 'shotgun' ? '#c93a2b' : '#e6c15c';
    c.length = weaponId === 'shotgun' ? 4 : 3;
    c.bounced = false;
    c.life = 14;
  }

  private spawnFootprint(x: number, y: number, angle: number, side: number): void {
    const fp = this.footprints[this.footprintCursor];
    this.footprintCursor = (this.footprintCursor + 1) % FOOTPRINT_POOL_SIZE;
    const offX = -Math.sin(angle) * side * 3.2;
    const offY = Math.cos(angle) * side * 3.2;
    fp.active = true;
    fp.x = x + offX;
    fp.y = y + offY + 5;
    fp.angle = angle;
    fp.side = side;
    fp.maxLife = 7.5;
    fp.life = 7.5;
  }

  private spawnRainSplash(x: number, y: number, maxRadius = 6): void {
    const s = this.rainSplashes[this.splashCursor];
    this.splashCursor = (this.splashCursor + 1) % SPLASH_POOL_SIZE;
    s.active = true;
    s.x = x;
    s.y = y;
    s.radius = 1;
    s.maxRadius = maxRadius;
    s.alpha = 0.55;
  }

  private isInsideAnyBuilding(x: number, y: number, margin = 0): boolean {
    for (const b of this.world.buildings) {
      if (x > b.x - margin && x < b.x + b.w + margin && y > b.y - margin && y < b.y + b.h + margin) {
        return true;
      }
    }
    return false;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.viewW = Math.max(320, w);
    this.viewH = Math.max(240, h);
    this.canvas.width = this.viewW;
    this.canvas.height = this.viewH;
    this.ctx.imageSmoothingEnabled = false;
    this.lightCanvas.width = Math.max(160, Math.floor(this.viewW * this.lightScale));
    this.lightCanvas.height = Math.max(120, Math.floor(this.viewH * this.lightScale));
    // Pre-render soft edge & low-HP vignettes once on resize (zero per-frame gradient cost)
    this.vignetteCanvas.width = this.viewW;
    this.vignetteCanvas.height = this.viewH;
    const vctx = this.vignetteCanvas.getContext('2d')!;
    const vg = vctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      this.viewH * 0.32,
      this.viewW / 2,
      this.viewH / 2,
      this.viewW * 0.68
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(8, 12, 8, 0.36)');
    vctx.fillStyle = vg;
    vctx.fillRect(0, 0, this.viewW, this.viewH);

    this.lowHpCanvas.width = this.viewW;
    this.lowHpCanvas.height = this.viewH;
    const hctx = this.lowHpCanvas.getContext('2d')!;
    const hg = hctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      this.viewH * 0.24,
      this.viewW / 2,
      this.viewH / 2,
      this.viewW * 0.65
    );
    hg.addColorStop(0, 'rgba(0,0,0,0)');
    hg.addColorStop(1, 'rgba(195, 22, 18, 0.85)');
    hctx.fillStyle = hg;
    hctx.fillRect(0, 0, this.viewW, this.viewH);
    // Dynamic zoom so ~19-21 tiles fit horizontally on both desktop & mobile landscape
    this.zoom = clamp(this.viewW / (20 * TILE_SIZE), 1.1, 2.3);
  }

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.mouseDown = false;
    this.aimStickFiring = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    this.mouseActive = true;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    this.audio.unlock();
    if (this.mode === 'playing' && !this.pdaOpen && !this.activeLoot && !this.activeTrade && !this.activeDialogue && !this.activeBoard) {
      this.mouseDown = true;
    }
  };

  private onMouseUp = (): void => {
    this.mouseDown = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.audio.unlock();

    if (this.mode === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewGame(2, false);
      }
      return;
    }

    if (code === 'Tab' || code === 'KeyM' || code === 'KeyI') {
      if (this.mode === 'playing') this.onTogglePDA();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.pdaOpen) {
        this.onTogglePDA();
      } else if (this.activeLoot) {
        this.closeLoot();
      } else if (this.activeTrade) {
        this.closeTrade();
      } else if (this.activeDialogue) {
        this.closeDialogue();
      } else if (this.activeBoard) {
        this.closeDispatchBoard();
      } else if (this.mode === 'playing' || this.mode === 'paused') {
        this.onTogglePause();
      }
      return;
    }

    if (this.mode !== 'playing' || this.pdaOpen) return;

    this.keysHeld.add(code);

    if (e.repeat) return;
    if (code === 'KeyE') this.interact();
    else if (code === 'KeyG') this.throwBolt();
    else if (code === 'KeyF') this.toggleDetector();
    else if (code === 'KeyL') this.toggleFlashlight();
    else if (code === 'KeyC') this.toggleCrouch();
    else if (code === 'KeyR') this.startReload();
    else if (code === 'KeyQ') this.useQuickMedkit();
    else if (code === 'KeyB') this.toggleAmmoType();
    else if (code === 'KeyV') this.toggleRadio();
    else if (code === 'KeyN') this.toggleNvg();
    else if (code === 'KeyX') this.switchWeapon();
    else if (code === 'Digit1') this.useQuickSlot(0);
    else if (code === 'Digit2') this.useQuickSlot(1);
    else if (code === 'Digit3') this.useQuickSlot(2);
    else if (code === 'Digit4') this.useQuickSlot(3);
    else if (code === 'Digit5') this.useQuickSlot(4);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastFrameTime) / 1000;
    const minInterval = this.settings.graphics.fpsLimit === 30 ? 1 / 30 - 0.002 : 0;
    if (minInterval > 0 && rawDt < minInterval) {
      return;
    }
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.totalTime += dt;

    if (this.mode === 'title') {
      this.updateTitleDiorama(dt);
    } else if (this.mode === 'playing' && !this.pdaOpen) {
      this.updatePlaying(dt);
    }

    if (!this.pdaOpen) {
      this.render();
      this.renderMinimap();
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.pushHUD(false);
    }
    this.fpsAccum += dt;
  };

  private updateTitleDiorama(dt: number): void {
    // Live night Cordon diorama with rain, flickering campfire, smoke, swaying guitarist, pulsing Electro
    const cf = this.world.campfires[0];
    this.camX = cf.x - 95 + Math.sin(this.totalTime * 0.25) * 14;
    this.camY = cf.y - 6 + Math.cos(this.totalTime * 0.2) * 8;
    this.updateRain(dt);
    this.updateRainSplashes(dt);
    this.updateDustMotes(dt);
    this.updateParticles(dt);
    if (Math.random() < 0.26) {
      this.spawnParticle(
        cf.x + (Math.random() - 0.5) * 10,
        cf.y - 4,
        (Math.random() - 0.5) * 18,
        -24 - Math.random() * 24,
        2,
        Math.random() > 0.4 ? '#ff9933' : '#ffe066',
        0.55 + Math.random() * 0.4
      );
    }
    if (Math.random() < 0.14) {
      this.spawnParticle(
        cf.x + (Math.random() - 0.5) * 8,
        cf.y - 9,
        -4 + (Math.random() - 0.5) * 10,
        -14 - Math.random() * 12,
        5 + Math.random() * 3,
        '#3a3d3b',
        1.1 + Math.random() * 0.6
      );
    }
    for (const npc of this.world.npcs) {
      npc.idlePhase += dt * 2.1;
      npc.lookTimer -= dt;
      if (npc.lookTimer <= 0) {
        npc.lookTimer = 2 + Math.random() * 3.5;
        npc.lookAngleOffset = (Math.random() - 0.5) * 0.9;
      }
    }
    for (const a of this.world.anomalies) {
      a.phase += dt * 3;
      if (a.biome === 'cordon' && a.type === 'electro' && Math.random() < 0.06) {
        this.spawnParticle(
          a.x + (Math.random() - 0.5) * 32,
          a.y + (Math.random() - 0.5) * 32,
          (Math.random() - 0.5) * 40,
          (Math.random() - 0.5) * 40,
          2,
          '#57e3ff',
          0.25
        );
      }
    }
    this.audio.updateAmbience({
      dt,
      raining: true,
      inShelter: false,
      radiation: 0,
      hp: 100,
      detectorActive: false,
      detectorHz: 0,
      nearCampfire: true,
      emissionWarning: false,
      emissionActive: false,
    });
  }

  private updatePlaying(dt: number): void {
    // Hitstop pauses physics briefly while screen shake & flashes keep ticking
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
      return;
    }

    // Time cycle: 1 game minute = 1.5 real seconds
    this.worldState.timeMinutes += dt / 1.5;
    if (this.worldState.timeMinutes >= 1440) {
      this.worldState.timeMinutes -= 1440;
      this.worldState.day += 1;
      this.addMessage(`Настав День ${this.worldState.day}`, 'info');
    }

    this.updateWeatherAndEmission(dt);
    if (!this.activeDialogue) {
      this.updatePlayer(dt);
    }
    this.updateLootSearch(dt);
    this.updateBuildings(dt);
    this.updateAnomaliesAndArtifacts(dt);
    this.updateBolts(dt);
    this.updateNPCs(dt);
    this.updateMutants(dt);
    this.updateBullets(dt);
    this.updateCasings(dt);
    this.updateFootprints(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateRain(dt);
    this.updateRainSplashes(dt);
    this.updateDustMotes(dt);
    this.updateContextPrompt();

    // Smooth camera follow + cinematic zoom-in during NPC dialogue
    let targetX = this.player.x + Math.cos(this.player.angle) * 28;
    let targetY = this.player.y + Math.sin(this.player.angle) * 28;
    let targetDlgZoom = 0;
    if (this.activeDialogue && this.dialogueNpcId) {
      const npc = this.world.npcs.find((n) => n.id === this.dialogueNpcId);
      if (npc && npc.alive) {
        targetX = (this.player.x + npc.x) / 2;
        targetY = (this.player.y + npc.y) / 2 + 12;
        targetDlgZoom = 0.55;
      }
    }
    this.dialogueZoom += (targetDlgZoom - this.dialogueZoom) * Math.min(1, dt * 6);
    this.camX += (targetX - this.camX) * Math.min(1, dt * 7);
    this.camY += (targetY - this.camY) * Math.min(1, dt * 7);

    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    this.hpGhost += (this.player.hp - this.hpGhost) * Math.min(1, dt * 2.8);

    // Tick HUD messages
    for (let i = this.messages.length - 1; i >= 0; i--) {
      this.messages[i].timer -= dt;
      if (this.messages[i].timer <= 0) this.messages.splice(i, 1);
    }

    // Check zone quests
    const curBiome = getBiomeAtPixel(this.player.x, this.player.y).id;
    this.advanceQuestProgress('reach_zone', 1, curBiome);

    // Ambient sound update + anomaly proximity hum
    const nearFire = this.world.campfires.some((cf) => dist(this.player.x, this.player.y, cf.x, cf.y) < 170);
    const detRange = computeEquippedStats(this.player.equipped).detectorRange;
    const detectorHz = this.player.detectorActive
      ? computeDetectorBeepHz(this.detectorNearestDist, detRange)
      : 0;
    const ownsRadio = this.getItemCount('radio') > 0;
    if (!ownsRadio && this.player.radioOn) {
      this.player.radioOn = false;
      this.audio.setRadioEnabled(false, this.player.radioMode ?? 'mix');
    }
    if (this.getItemCount('nvg') <= 0 && this.player.nvgOn) {
      this.player.nvgOn = false;
    }
    this.audio.setAnomalyHum(this.anomalyHumLevel);
    this.audio.updateAmbience({
      dt,
      raining: this.weather === 'rain' || this.weather === 'drizzle',
      inShelter: this.player.inShelter,
      radiation: this.player.radiation + (this.weather === 'rad_dust' && !this.player.inShelter ? 28 : 0),
      hp: this.player.hp,
      detectorActive: this.player.detectorActive,
      detectorHz,
      nearCampfire: nearFire,
      emissionWarning: this.emissionPhase === 'warning',
      emissionActive: this.emissionPhase === 'active',
      radioOn: ownsRadio && Boolean(this.player.radioOn),
      radioMode: this.player.radioMode ?? 'mix',
      anomalyIntensity: this.anomalyHumLevel,
    });

    // Campfire ember & rising smoke particles
    for (const cf of this.world.campfires) {
      if (Math.abs(cf.x - this.camX) < this.viewW && Math.abs(cf.y - this.camY) < this.viewH) {
        if (Math.random() < 0.2) {
          this.spawnParticle(
            cf.x + (Math.random() - 0.5) * 10,
            cf.y - 3,
            (Math.random() - 0.5) * 14,
            -20 - Math.random() * 20,
            2,
            Math.random() > 0.4 ? '#ff9933' : '#ffe066',
            0.55
          );
        }
        if (Math.random() < 0.1) {
          this.spawnParticle(
            cf.x + (Math.random() - 0.5) * 8,
            cf.y - 9,
            -4 + (Math.random() - 0.5) * 8,
            -12 - Math.random() * 10,
            5,
            '#3a3d3b',
            1.1
          );
        }
      }
    }

    // Auto-save timer
    this.autoSaveTimer -= dt;
    if (this.autoSaveTimer <= 0) {
      this.autoSaveTimer = 20;
      this.saveGame(true);
    }
  }

  private updateWeatherAndEmission(dt: number): void {
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.5);
    this.horrorGlitchTimer = Math.max(0, this.horrorGlitchTimer - dt);

    // Occasional lightning during heavy rain/thunderstorms
    if (this.weather === 'rain' && this.emissionPhase === 'none' && Math.random() < dt * 0.06) {
      this.lightningFlash = 0.72;
      this.audio.playThunder();
    }
    // Ambient radioactive dust exposure outside shelter
    if (this.weather === 'rad_dust' && !this.player.inShelter && this.mode === 'playing') {
      const radProt = computeEquippedStats(this.player.equipped).radProt;
      this.player.radiation = Math.min(100, this.player.radiation + 0.55 * (1 - radProt) * dt);
    }

    if (this.emissionPhase === 'none') {
      this.emissionCooldown -= dt;
      if (this.emissionCooldown <= 0) {
        this.emissionCooldown = 560 + Math.random() * 140;
        this.triggerEmission();
      }
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weatherTimer = 120 + Math.random() * 120; // 2-4 min cycle
        const pool: WeatherType[] = ['clear', 'cloudy', 'drizzle', 'rain', 'fog', 'rad_dust'];
        const nextPool = pool.filter((w) => w !== this.weather);
        this.weather = nextPool[Math.floor(Math.random() * nextPool.length)];
        this.addMessage(`Зміна погоди: ${WEATHER_NAMES[this.weather]}`, 'info');
      }
      return;
    }

    this.emissionTimer -= dt;
    if (this.emissionPhase === 'warning') {
      if (Math.random() < dt * 0.4) {
        this.trauma = Math.min(0.6, this.trauma + 0.25);
      }
      if (this.emissionTimer <= 0) {
        this.emissionPhase = 'active';
        this.emissionTimer = 45;
        this.addMessage('ВИКИД ПОЧАВСЯ! Не виходьте з укриття!', 'danger');
        this.audio.playThunder();
      }
    } else if (this.emissionPhase === 'active') {
      this.trauma = Math.max(this.trauma, this.player.inShelter ? 0.16 : 0.42);
      if (Math.random() < dt * 0.45) {
        this.lightningFlash = 0.85;
        this.audio.playThunder();
      }
      if (this.emissionTimer <= 0) {
        this.emissionPhase = 'aftermath';
        this.emissionTimer = 3.5;
        this.relocateAnomaliesAfterEmission();
        this.addMessage('Викид закінчився. Аномалії змістилися, з\'явились нові артефакти.', 'success');
      }
    } else if (this.emissionPhase === 'aftermath') {
      if (this.emissionTimer <= 0) {
        this.emissionPhase = 'none';
        this.weather = 'cloudy';
      }
    }
  }

  private relocateAnomaliesAfterEmission(): void {
    for (const a of this.world.anomalies) {
      const b = BIOMES[a.biome];
      for (let attempt = 0; attempt < 15; attempt++) {
        const nx = clamp((b.rect.x + 3 + Math.random() * (b.rect.w - 6)) * TILE_SIZE, 96, WORLD_W - 96);
        const ny = clamp((b.rect.y + 3 + Math.random() * (b.rect.h - 6)) * TILE_SIZE, 96, WORLD_H - 96);
        if (!this.isInsideAnyBuilding(nx, ny, 28)) {
          a.x = nx;
          a.y = ny;
          break;
        }
      }
      a.deactivatedTimer = 0;
    }
    // Respawn picked artifacts near relocated anomalies
    let i = 0;
    for (const art of this.world.artifacts) {
      if (art.picked) {
        const an = this.world.anomalies[i % this.world.anomalies.length];
        art.picked = false;
        art.revealed = false;
        art.x = clamp(an.x + (Math.random() - 0.5) * 90, 96, WORLD_W - 96);
        art.y = clamp(an.y + (Math.random() - 0.5) * 90, 96, WORLD_H - 96);
      }
      i++;
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.boltCooldown = Math.max(0, p.boltCooldown - dt);
    p.boltThrowAnim = Math.max(0, p.boltThrowAnim - dt);
    p.healPulseTimer = Math.max(0, p.healPulseTimer - dt);
    p.useItemAnimTimer = Math.max(0, p.useItemAnimTimer - dt);
    p.idlePhase += dt * 2.3;
    p.recoilOffset = Math.max(0, p.recoilOffset - dt * 18);

    // Aim with mouse or auto-aim layout
    if (this.settings.controls.layout === 'auto_aim' && !this.mouseDown) {
      let nearestDist = 300;
      let targetAngle: number | null = null;
      for (const m of this.world.mutants) {
        if (!m.alive) continue;
        const d = dist(p.x, p.y, m.x, m.y);
        if (d < nearestDist) {
          nearestDist = d;
          targetAngle = Math.atan2(m.y - p.y, m.x - p.x);
        }
      }
      for (const n of this.world.npcs) {
        if (!n.alive || !areFactionsHostile(this.worldState.faction, n.faction)) continue;
        const d = dist(p.x, p.y, n.x, n.y);
        if (d < nearestDist) {
          nearestDist = d;
          targetAngle = Math.atan2(n.y - p.y, n.x - p.x);
        }
      }
      if (targetAngle !== null) {
        p.angle = targetAngle;
      }
    } else if (this.mouseActive) {
      const wx = this.camX + (this.mouseScreenX - this.viewW / 2) / this.zoom;
      const wy = this.camY + (this.mouseScreenY - this.viewH / 2) / this.zoom;
      p.angle = Math.atan2(wy - p.y, wx - p.x);
    }

    // Movement vector (keyboard + virtual stick)
    let mx = this.moveStickX;
    let my = this.moveStickY;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) my -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) my += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) mx -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) mx += 1;

    const len = Math.hypot(mx, my);
    const moving = len > 0.1;
    if (moving) {
      mx /= Math.max(1, len);
      my /= Math.max(1, len);
    }

    const wantSprint = (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) && !p.crouching && moving;
    p.sprinting = wantSprint && p.stamina > 4;

    const speed = p.crouching ? PLAYER_CROUCH_SPEED : p.sprinting ? PLAYER_SPRINT_SPEED : PLAYER_WALK_SPEED;
    const beltStats = computeBeltStats(p.belt);

    if (p.sprinting) {
      p.stamina = Math.max(0, p.stamina - 22 * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + (14 + 14 * beltStats.staminaRegen) * dt);
    }

    // Axis-separated collision sliding so player never sticks on wall corners
    const prevX = p.x;
    const prevY = p.y;
    p.x = clamp(p.x + mx * speed * dt, PLAYER_RADIUS + 8, WORLD_W - PLAYER_RADIUS - 8);
    this.resolveEntityWorldCollision(p, PLAYER_RADIUS);
    p.y = clamp(p.y + my * speed * dt, PLAYER_RADIUS + 8, WORLD_H - PLAYER_RADIUS - 8);
    this.resolveEntityWorldCollision(p, PLAYER_RADIUS);

    const movedDist = Math.hypot(p.x - prevX, p.y - prevY);
    if (moving && movedDist > 0.15) {
      p.stepPhase += dt * (p.sprinting ? 14 : p.crouching ? 5 : 9);
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = p.sprinting ? 0.25 : 0.42;
        if (!p.crouching) this.audio.playFootstep();
      }
      // Subtle boot dust puffs when running outdoors
      if (p.sprinting && !p.inShelter && Math.random() < 0.25) {
        this.spawnParticle(
          p.x + (Math.random() - 0.5) * 6,
          p.y + 7,
          -mx * 16 + (Math.random() - 0.5) * 14,
          -8 - Math.random() * 8,
          2.5,
          '#8e866c',
          0.32
        );
      }
      // Footprints on wet ground, dirt, reeds, or during rain (outdoors)
      const tx = clamp(Math.floor(p.x / TILE_SIZE), 0, WORLD_TILES_W - 1);
      const ty = clamp(Math.floor(p.y / TILE_SIZE), 0, WORLD_TILES_H - 1);
      const tileUnder = this.world.tiles[ty * WORLD_TILES_W + tx];
      const wetSurface =
        !p.inShelter && (this.weather === 'rain' || tileUnder.startsWith('dirt') || tileUnder === 'reed');
      if (wetSurface) {
        p.footprintDist += movedDist;
        if (p.footprintDist >= 14) {
          p.footprintDist = 0;
          this.spawnFootprint(p.x, p.y, Math.atan2(my, mx), p.footprintSide);
          p.footprintSide = -p.footprintSide;
        }
      }
    }

    // Check shelter status
    p.inShelter = false;
    p.shelterName = '';
    for (const b of this.world.buildings) {
      if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) {
        p.inShelter = true;
        p.shelterName = b.name;
        break;
      }
    }

    // Reload timer completion
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        const w = p.weapons[p.equippedWeaponIdx];
        const def = WEAPONS[w.id];
        const ammoKey = p.ammoType === 'ap' ? 'ammo_ap' : def.ammoItem;
        const need = def.magSize - w.mag;
        const avail = this.getItemCount(ammoKey);
        const take = Math.min(need, avail);
        if (take > 0) {
          this.removeItem(ammoKey, take);
          w.mag += take;
        }
        this.pushHUD(true);
      }
    }

    // Firing
    if ((this.mouseDown || this.aimStickFiring) && !this.activeLoot && !this.activeTrade && !this.activeDialogue && !this.activeBoard) {
      this.tryFirePlayerWeapon();
    }

    // Burner DoT
    if (p.burnTimer > 0) {
      p.burnTimer -= dt;
      p.hp -= 5 * dt;
      if (Math.random() < 0.3) {
        this.spawnParticle(p.x + (Math.random() - 0.5) * 10, p.y - 4, 0, -28, 3, '#ff6a1a', 0.35);
      }
    }

    // Survival needs update
    const nextNeeds = stepSurvivalNeeds({
      hp: p.hp,
      radiation: p.radiation,
      hunger: p.hunger,
      thirst: p.thirst,
      bleeding: p.bleeding,
      beltHpRegen: beltStats.hpRegen,
      beltRadPerSec: beltStats.radPerSec,
      needsRate: this.settings.gameplay.needsRate,
      dt,
      inActiveEmission: this.emissionPhase === 'active',
      inShelter: p.inShelter,
    });
    p.hp = nextNeeds.hp;
    p.radiation = nextNeeds.radiation;
    p.hunger = nextNeeds.hunger;
    p.thirst = nextNeeds.thirst;

    if (p.hp <= 0) {
      p.hp = 0;
      this.triggerDeath();
    }
  }

  private tryFirePlayerWeapon(): void {
    const p = this.player;
    const w = p.weapons[p.equippedWeaponIdx];
    const def = WEAPONS[w.id];
    if (p.fireCooldown > 0 || p.reloadTimer > 0) return;

    if (w.jammed) {
      this.audio.playEmptyClick();
      p.fireCooldown = 0.25;
      this.addMessage('Зброю заклинило! Натисніть R', 'warn');
      return;
    }

    if (w.mag <= 0) {
      this.startReload();
      p.fireCooldown = 0.25;
      return;
    }

    w.mag -= 1;
    w.condition = Math.max(0, w.condition - def.wearPerShot);
    p.fireCooldown = def.fireRate;

    if (shouldWeaponJam(w.condition, Math.random())) {
      w.jammed = true;
      this.addMessage(`${def.name}: ОСІЧКА / КЛИН! (R)`, 'danger');
    }

    const isAP = p.ammoType === 'ap';
    const barrelX = p.x + Math.cos(p.angle) * 14;
    const barrelY = p.y + Math.sin(p.angle) * 14;

    for (let i = 0; i < def.pellets; i++) {
      const spreadAngle = p.angle + (Math.random() - 0.5) * def.spread;
      this.spawnBullet(
        barrelX,
        barrelY,
        spreadAngle,
        540,
        computeWeaponDamage(w.id, isAP, true, this.settings.gameplay.difficulty, true),
        isAP,
        true,
        this.worldState.faction,
        isAP ? '#5ce1ff' : '#ffd27d'
      );
    }

    this.muzzleFlashTimer = def.suppressed ? 0.035 : 0.07;
    this.muzzleFlashX = barrelX;
    this.muzzleFlashY = barrelY;
    this.muzzleFlashAngle = p.angle;
    p.recoilOffset = w.id === 'shotgun' ? 5.2 : w.id === 'pm' ? 2.5 : 3.4;
    this.trauma = Math.min(1, this.trauma + (w.id === 'shotgun' ? 0.28 : 0.12));
    this.audio.playGunshot(w.id, 1);
    this.vibrate(w.id === 'shotgun' ? 40 : 18);

    // Eject spinning brass casing (or red hull for shotgun)
    this.spawnCasing(p.x + Math.cos(p.angle) * 6, p.y + Math.sin(p.angle) * 6, p.angle, w.id);

    // Muzzle sparks & drifting gunsmoke
    for (let i = 0; i < 4; i++) {
      const a = p.angle + (Math.random() - 0.5) * 0.6;
      const spd = 80 + Math.random() * 110;
      this.spawnParticle(barrelX, barrelY, Math.cos(a) * spd, Math.sin(a) * spd, 2, '#ffcf66', 0.12);
    }
    this.spawnParticle(
      barrelX,
      barrelY,
      Math.cos(p.angle) * 18 + (Math.random() - 0.5) * 12,
      Math.sin(p.angle) * 18 - 10,
      4,
      '#c8ccc7',
      0.45
    );
  }

  private spawnBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    ap: boolean,
    fromPlayer: boolean,
    faction: FactionId,
    color: string
  ): void {
    const b = this.bullets.find((item) => !item.active) ?? this.bullets[0];
    b.active = true;
    b.x = x;
    b.y = y;
    b.prevX = x;
    b.prevY = y;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.damage = damage;
    b.ap = ap;
    b.life = 0.85;
    b.fromPlayer = fromPlayer;
    b.faction = faction;
    b.color = color;
  }

  private resolveEntityWorldCollision(ent: { x: number; y: number }, r: number): void {
    // Solid water tiles (except shallow reed edges)
    const minTx = Math.max(0, Math.floor((ent.x - r) / TILE_SIZE));
    const maxTx = Math.min(WORLD_TILES_W - 1, Math.floor((ent.x + r) / TILE_SIZE));
    const minTy = Math.max(0, Math.floor((ent.y - r) / TILE_SIZE));
    const maxTy = Math.min(WORLD_TILES_H - 1, Math.floor((ent.y + r) / TILE_SIZE));
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (this.world.tiles[ty * WORLD_TILES_W + tx] === 'water') {
          const res = resolveCircleRect(ent.x, ent.y, r, {
            x: tx * TILE_SIZE,
            y: ty * TILE_SIZE,
            w: TILE_SIZE,
            h: TILE_SIZE,
          });
          ent.x = res.x;
          ent.y = res.y;
        }
      }
    }

    // Building walls, closed doors, solid furniture
    for (const b of this.world.buildings) {
      if (ent.x < b.x - 40 || ent.x > b.x + b.w + 40 || ent.y < b.y - 40 || ent.y > b.y + b.h + 40) continue;
      for (const wall of b.walls) {
        const res = resolveCircleRect(ent.x, ent.y, r, wall);
        ent.x = res.x;
        ent.y = res.y;
      }
      for (const d of b.doors) {
        if (!d.open && d.openProgress < 0.35) {
          const res = resolveCircleRect(ent.x, ent.y, r, d);
          ent.x = res.x;
          ent.y = res.y;
        }
      }
      for (const f of b.furniture) {
        if (f.solid) {
          const res = resolveCircleRect(ent.x, ent.y, r, f);
          ent.x = res.x;
          ent.y = res.y;
        }
      }
    }

    // Tree trunks
    for (const t of this.world.trees) {
      if (Math.abs(ent.x - t.x) > 36 || Math.abs(ent.y - t.y) > 36) continue;
      const dx = ent.x - t.x;
      const dy = ent.y - t.y;
      const d = Math.hypot(dx, dy);
      const minD = r + t.radius;
      if (d < minD && d > 0.001) {
        ent.x += (dx / d) * (minD - d);
        ent.y += (dy / d) * (minD - d);
      }
    }
  }

  private updateLootSearch(dt: number): void {
    if (!this.lootSearch) return;
    const d = dist(this.player.x, this.player.y, this.lootSearch.x, this.lootSearch.y);
    if (d > 62) {
      this.lootSearch = null;
      return;
    }
    this.lootSearch.progress += dt / this.lootSearch.duration;
    // Animate crate lid opening + dust puffs
    for (const b of this.world.buildings) {
      const c = b.containers.find((ct) => ct.id === this.lootSearch?.containerId);
      if (c) {
        c.openProgress = clamp(this.lootSearch.progress, 0, 1);
        if (Math.random() < 0.22) {
          this.spawnParticle(c.x + (Math.random() - 0.5) * 14, c.y - 4, (Math.random() - 0.5) * 18, -16 - Math.random() * 14, 2, '#c8bfa4', 0.35);
        }
        break;
      }
    }
    if (this.lootSearch.progress >= 1) {
      const finished = this.lootSearch;
      this.lootSearch = null;
      if (this.settings.gameplay.autoLoot) {
        this.applyContainerLoot(finished.containerId);
      } else {
        for (const b of this.world.buildings) {
          const c = b.containers.find((ct) => ct.id === finished.containerId);
          if (c && !c.looted) {
            c.openProgress = 1;
            this.activeLoot = {
              containerId: c.id,
              label: finished.label,
              items: [...c.items],
              money: c.money,
            };
            break;
          }
        }
      }
      this.pushHUD(true);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.4, dt);
    }
  }

  private updateBuildings(dt: number): void {
    for (const b of this.world.buildings) {
      const inside =
        this.player.x > b.x &&
        this.player.x < b.x + b.w &&
        this.player.y > b.y &&
        this.player.y < b.y + b.h;
      b.targetRoofAlpha = inside ? 0 : 1;
      const speed = dt / 0.25;
      if (b.roofAlpha < b.targetRoofAlpha) b.roofAlpha = Math.min(1, b.roofAlpha + speed);
      else if (b.roofAlpha > b.targetRoofAlpha) b.roofAlpha = Math.max(0, b.roofAlpha - speed);

      // Chimney gentle rising smoke when roof visible
      if (b.roofAlpha > 0.3 && Math.abs(b.x + b.w / 2 - this.camX) < this.viewW && Math.abs(b.y - this.camY) < this.viewH) {
        if ((b.type === 'hut' || b.type === 'bar' || b.type === 'bunker') && Math.random() < 0.04) {
          this.spawnParticle(
            b.x + b.w - 18,
            b.y + 8,
            -6 + (Math.random() - 0.5) * 6,
            -16 - Math.random() * 10,
            4 + Math.random() * 3,
            '#6c706b',
            1.4
          );
        }
      }

      for (const d of b.doors) {
        const target = d.open ? 1 : 0;
        if (d.openProgress < target) d.openProgress = Math.min(1, d.openProgress + dt * 4);
        else if (d.openProgress > target) d.openProgress = Math.max(0, d.openProgress - dt * 4);
      }
    }
  }

  private updateAnomaliesAndArtifacts(dt: number): void {
    const p = this.player;
    const detRange = computeEquippedStats(p.equipped).detectorRange;
    let maxDanger = 0;

    for (const a of this.world.anomalies) {
      a.phase += dt * 3.2;
      a.activeTimer = Math.max(0, a.activeTimer - dt);
      a.deactivatedTimer = Math.max(0, a.deactivatedTimer - dt);
      a.cooldownTimer = Math.max(0, a.cooldownTimer - dt);

      const d = dist(p.x, p.y, a.x, a.y);
      const dangerRadius = a.radius * 3.4;
      if (a.deactivatedTimer <= 0 && d < dangerRadius) {
        const proximity = 1 - d / dangerRadius;
        if (proximity > maxDanger) maxDanger = proximity;
        // Subtle warning tremble when standing close to active anomaly
        if (proximity > 0.35) {
          this.trauma = Math.max(this.trauma, (proximity - 0.3) * 0.14);
        }
      }

      if (d < 360 && a.deactivatedTimer <= 0 && Math.random() < (d < dangerRadius ? 0.22 : 0.09)) {
        const def = ANOMALY_DEFS[a.type];
        if (a.type === 'vortex') {
          const ang = Math.random() * Math.PI * 2;
          const sr = a.radius * 1.45;
          this.spawnParticle(
            a.x + Math.cos(ang) * sr,
            a.y + Math.sin(ang) * sr,
            -Math.cos(ang) * 42,
            -Math.sin(ang) * 42,
            2,
            Math.random() > 0.5 ? '#c7a4e0' : '#80704e',
            0.42
          );
        } else if (a.type === 'fruit_punch') {
          this.spawnParticle(
            a.x + (Math.random() - 0.5) * a.radius * 1.3,
            a.y + (Math.random() - 0.5) * a.radius * 1.1,
            (Math.random() - 0.5) * 10,
            -26 - Math.random() * 14,
            2.5,
            '#88ff66',
            0.55
          );
        } else {
          this.spawnParticle(
            a.x + (Math.random() - 0.5) * a.radius * 1.4,
            a.y + (Math.random() - 0.5) * a.radius * 1.4,
            (Math.random() - 0.5) * 24,
            a.type === 'burner' ? -28 - Math.random() * 16 : (Math.random() - 0.5) * 28,
            2,
            def.color,
            0.35
          );
        }
      }

      // Vortex pulls player in slightly
      if (a.type === 'vortex' && a.deactivatedTimer <= 0 && d < a.radius * 2.1 && d > 4) {
        p.x += ((a.x - p.x) / d) * 65 * dt;
        p.y += ((a.y - p.y) / d) * 65 * dt;
      }

      if (d < a.radius + 6 && a.deactivatedTimer <= 0 && a.cooldownTimer <= 0) {
        this.triggerAnomaly(a, true);
      }
    }
    this.anomalyHumLevel = maxDanger;

    // Artifact detector scan (scales with equipped detector!)
    let nearest = 9999;
    for (const art of this.world.artifacts) {
      art.phase += dt * 2.8;
      if (art.picked) continue;
      const d = dist(p.x, p.y, art.x, art.y);
      if (d < nearest) nearest = d;
      if (p.detectorActive && d < ARTIFACT_REVEAL_DIST && !art.revealed) {
        art.revealed = true;
        this.audio.playPickup();
        this.spawnFloatingText(art.x, art.y - 12, `ВИЯВЛЕНО: ${ARTIFACTS[art.artifactId].name}`, '#57e3ff');
        this.addMessage(`Детектор виявив: ${ARTIFACTS[art.artifactId].name}!`, 'success');
      }
    }
    this.detectorNearestDist = nearest;
    this.detectorSignal = p.detectorActive && nearest < detRange ? 1 - nearest / detRange : 0;
  }

  private triggerAnomaly(a: GeneratedWorld['anomalies'][number], hitPlayer: boolean): void {
    const def = ANOMALY_DEFS[a.type];
    a.activeTimer = 0.45;
    a.cooldownTimer = 1.4;
    this.audio.playAnomaly(a.type);
    this.trauma = Math.min(1, this.trauma + (hitPlayer ? 0.45 : 0.2));

    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.spawnParticle(a.x, a.y, Math.cos(ang) * spd, Math.sin(ang) * spd, 3, def.color, 0.42);
    }

    if (hitPlayer) {
      const d = dist(this.player.x, this.player.y, a.x, a.y);
      if (d < a.radius + 14) {
        const dmg = Math.round(def.damage * DIFFICULTY_MULT[this.settings.gameplay.difficulty].enemyDmg);
        this.player.hp = Math.max(0, this.player.hp - dmg);
        this.player.hitFlash = 0.2;
        this.hitstopTimer = 0.045;
        this.vibrate(80);
        this.spawnFloatingText(this.player.x, this.player.y - 16, `-${dmg} HP`, '#ff6b57');
        if (a.type === 'burner') this.player.burnTimer = 3.0;
        if (a.type === 'fruit_punch') {
          this.player.weapons[this.player.equippedWeaponIdx].condition = Math.max(
            0,
            this.player.weapons[this.player.equippedWeaponIdx].condition - 6
          );
        }
        this.addMessage(`Аномалія «${def.name}»! -${dmg} HP`, 'danger');
      }
    }
  }

  private updateBolts(dt: number): void {
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      if (!bolt.landed) {
        bolt.vz -= 640 * dt;
        bolt.z += bolt.vz * dt;
        bolt.x = clamp(bolt.x + bolt.vx * dt, 16, WORLD_W - 16);
        bolt.y = clamp(bolt.y + bolt.vy * dt, 16, WORLD_H - 16);
        bolt.rot += bolt.vrot * dt;

        if (bolt.z <= 0) {
          bolt.z = 0;
          this.audio.playBoltClink();
          // Tiny metal sparks on bounce
          for (let i = 0; i < 4; i++) {
            this.spawnParticle(
              bolt.x,
              bolt.y,
              (Math.random() - 0.5) * 65,
              -20 - Math.random() * 40,
              2,
              '#ffe89a',
              0.2
            );
          }
          // Check anomaly trigger on impact
          for (const a of this.world.anomalies) {
            if (dist(bolt.x, bolt.y, a.x, a.y) < a.radius + 26 && a.deactivatedTimer <= 0) {
              this.triggerAnomaly(a, false);
              a.deactivatedTimer = BOLT_DEACTIVATE_SEC;
              this.spawnFloatingText(a.x, a.y - 16, `РОЗРЯДЖЕНО ${BOLT_DEACTIVATE_SEC}с`, '#80e5ff');
              this.addMessage(`Болт розрядив «${ANOMALY_DEFS[a.type].name}» (${BOLT_DEACTIVATE_SEC}с)`, 'info');
            }
          }
          if (bolt.bounces < 2) {
            bolt.bounces++;
            bolt.vz = bolt.bounces === 1 ? 82 : 42;
            bolt.vx *= 0.42;
            bolt.vy *= 0.42;
            bolt.vrot *= 0.55;
          } else {
            bolt.landed = true;
            bolt.vx = 0;
            bolt.vy = 0;
            bolt.vz = 0;
          }
        }
      } else {
        bolt.life -= dt;
        if (bolt.life <= 0) bolt.active = false;
      }
    }
  }

  private updateNPCs(dt: number): void {
    const playerWeaponSuppressed = WEAPONS[this.player.weapons[this.player.equippedWeaponIdx].id].suppressed;
    const stealthMult = this.player.crouching ? 0.5 : 1.0;

    for (const npc of this.world.npcs) {
      if (!npc.alive) {
        npc.deathTimer = Math.max(0, npc.deathTimer - dt);
        continue;
      }
      npc.hitFlash = Math.max(0, npc.hitFlash - dt);
      npc.fireCooldown = Math.max(0, npc.fireCooldown - dt);
      npc.idlePhase += dt * 2.1;
      npc.recoilOffset = Math.max(0, npc.recoilOffset - dt * 16);
      // Apply & decay knockback
      if (Math.abs(npc.kx) > 0.5 || Math.abs(npc.ky) > 0.5) {
        npc.x += npc.kx * dt;
        npc.y += npc.ky * dt;
        npc.kx *= Math.pow(0.02, dt);
        npc.ky *= Math.pow(0.02, dt);
        this.resolveEntityWorldCollision(npc, 10);
      }
      npc.lookTimer -= dt;
      if (npc.lookTimer <= 0) {
        npc.lookTimer = 2.2 + Math.random() * 3.5;
        npc.lookAngleOffset = npc.state === 'idle_campfire' ? (Math.random() - 0.5) * 0.9 : 0;
      }

      const hostileToPlayer = areFactionsHostile(this.worldState.faction, npc.faction);
      const dPlayer = dist(npc.x, npc.y, this.player.x, this.player.y);
      const detectDist = (playerWeaponSuppressed ? 175 : 270) * stealthMult;

      if (hostileToPlayer && dPlayer < detectDist) {
        npc.state = npc.hp < npc.maxHp * 0.22 ? 'flee' : 'combat';
      } else if (npc.patrolPoints.length > 0) {
        npc.state = 'patrol';
      } else {
        npc.state = 'idle_campfire';
      }

      if (npc.state === 'combat') {
        const targetAng = Math.atan2(this.player.y - npc.y, this.player.x - npc.x);
        npc.angle += angleDiff(npc.angle, targetAng) * Math.min(1, dt * 8);
        // Keep tactical distance
        if (dPlayer > 170) {
          npc.x += Math.cos(npc.angle) * 58 * dt;
          this.resolveEntityWorldCollision(npc, 10);
          npc.y += Math.sin(npc.angle) * 58 * dt;
          this.resolveEntityWorldCollision(npc, 10);
          npc.stepPhase += dt * 7;
        } else if (dPlayer < 95) {
          npc.x -= Math.cos(npc.angle) * 45 * dt;
          this.resolveEntityWorldCollision(npc, 10);
          npc.y -= Math.sin(npc.angle) * 45 * dt;
          this.resolveEntityWorldCollision(npc, 10);
        }

        if (npc.fireCooldown <= 0 && dPlayer < 320 && this.hasLineOfSight(npc.x, npc.y, this.player.x, this.player.y)) {
          const def = WEAPONS[npc.weapon];
          npc.fireCooldown = Math.max(0.55, def.fireRate * 2.8) + Math.random() * 0.35;
          npc.recoilOffset = 3.2;
          const dmg = computeWeaponDamage(npc.weapon, false, false, this.settings.gameplay.difficulty, false) * 0.55;
          const bx = npc.x + Math.cos(npc.angle) * 12;
          const by = npc.y + Math.sin(npc.angle) * 12;
          this.spawnBullet(
            bx,
            by,
            npc.angle + (Math.random() - 0.5) * 0.14,
            390,
            Math.max(4, Math.round(dmg)),
            false,
            false,
            npc.faction,
            '#ff9e5e'
          );
          this.spawnCasing(npc.x, npc.y, npc.angle, npc.weapon);
          this.spawnParticle(bx, by, Math.cos(npc.angle) * 60, Math.sin(npc.angle) * 60, 3, '#ffd27d', 0.1);
          this.audio.playGunshot(npc.weapon, 0.55);
        }
      } else if (npc.state === 'flee') {
        const awayAng = Math.atan2(npc.y - this.player.y, npc.x - this.player.x);
        npc.angle = awayAng;
        npc.x = clamp(npc.x + Math.cos(awayAng) * 90 * dt, 32, WORLD_W - 32);
        this.resolveEntityWorldCollision(npc, 10);
        npc.y = clamp(npc.y + Math.sin(awayAng) * 90 * dt, 32, WORLD_H - 32);
        this.resolveEntityWorldCollision(npc, 10);
      } else if (npc.state === 'patrol' && npc.patrolPoints.length > 0) {
        const pt = npc.patrolPoints[npc.patrolIndex];
        const d = dist(npc.x, npc.y, pt.x, pt.y);
        if (d < 12) {
          npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrolPoints.length;
        } else {
          const ang = Math.atan2(pt.y - npc.y, pt.x - npc.x);
          npc.angle = ang;
          npc.x += Math.cos(ang) * 44 * dt;
          this.resolveEntityWorldCollision(npc, 10);
          npc.y += Math.sin(ang) * 44 * dt;
          this.resolveEntityWorldCollision(npc, 10);
          npc.stepPhase += dt * 5;
        }
      }
    }
  }

  private updateMutants(dt: number): void {
    const stealthMult = this.player.crouching ? 0.5 : 1.0;
    let activeAttackers = 0;

    for (const m of this.world.mutants) {
      if (!m.alive) {
        m.deathTimer = Math.max(0, m.deathTimer - dt);
        continue;
      }
      m.hitFlash = Math.max(0, m.hitFlash - dt);
      m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (Math.abs(m.kx) > 0.5 || Math.abs(m.ky) > 0.5) {
        m.x += m.kx * dt;
        m.y += m.ky * dt;
        m.kx *= Math.pow(0.02, dt);
        m.ky *= Math.pow(0.02, dt);
        this.resolveEntityWorldCollision(m, 10);
      }

      const d = dist(m.x, m.y, this.player.x, this.player.y);
      const detect = m.detectRange * stealthMult;
      m.growlTimer = (m.growlTimer ?? 2) - dt;
      m.twitchPhase = (m.twitchPhase ?? 0) + dt * (m.type === 'unknown_entity' ? 14 : 6);

      // Unknown Entity horror AI: watches from darkness, dashes/vanishes under flashlight beam
      if (m.type === 'unknown_entity') {
        if ((m.disappearedTimer ?? 0) > 0) {
          m.disappearedTimer = (m.disappearedTimer ?? 0) - dt;
          m.stealthAlpha = 0.04;
          continue;
        }
        const angToMutant = Math.atan2(m.y - this.player.y, m.x - this.player.x);
        const beamDiff = Math.abs(angleDiff(this.player.angle, angToMutant));
        const inBeam = this.player.flashlightOn && d < 255 && beamDiff < 0.36;

        if (d < detect && !this.worldState.discoveredMutants.includes('unknown_entity')) {
          this.worldState.discoveredMutants.push('unknown_entity');
          this.horrorGlitchTimer = 0.72;
          this.trauma = Math.min(1, this.trauma + 0.48);
          this.audio.playHorrorStinger();
          this.addMessage('НОВИЙ ЗАПИС У БЕСТІАРІЇ: Невідома істота', 'danger');
          this.saveGame(true);
        }

        if (inBeam && m.hitFlash <= 0) {
          // Dash sideways and vanish into darkness when illuminated
          const dashAng = angToMutant + (Math.random() > 0.5 ? 1.55 : -1.55);
          m.x = clamp(m.x + Math.cos(dashAng) * 140, 48, WORLD_W - 48);
          m.y = clamp(m.y + Math.sin(dashAng) * 140, 48, WORLD_H - 48);
          this.resolveEntityWorldCollision(m, 10);
          m.disappearedTimer = 1.6;
          this.horrorGlitchTimer = Math.max(this.horrorGlitchTimer, 0.28);
          this.audio.playRadioStaticBurst();
          continue;
        }

        m.stealthAlpha += ((d < 220 ? 0.88 : 0.42) - m.stealthAlpha) * Math.min(1, dt * 4);
        if (d < detect && !this.player.inShelter) {
          m.angle = Math.atan2(this.player.y - m.y, this.player.x - m.x);
          if (d > m.attackRange + 85) {
            // Creep silently around edge of sight
            m.x += Math.cos(m.angle) * m.speed * 0.45 * dt;
            m.y += Math.sin(m.angle) * m.speed * 0.45 * dt;
            this.resolveEntityWorldCollision(m, 10);
          } else if (d > m.attackRange - 4) {
            m.x += Math.cos(m.angle) * m.speed * dt;
            m.y += Math.sin(m.angle) * m.speed * dt;
            this.resolveEntityWorldCollision(m, 10);
          } else if (m.attackCooldown <= 0) {
            this.damagePlayerFromMutant(m);
            this.horrorGlitchTimer = 0.45;
          }
          m.stepPhase += dt * 9;
        }
        continue;
      }

      // Bloodsucker true stealth (alpha: 0.08 until 0.6s telegraph or hurt)
      if (m.type === 'bloodsucker') {
        const revealed = m.windupTimer > 0 || m.leapTimer > 0 || m.hitFlash > 0;
        const targetAlpha = revealed ? 0.96 : 0.08;
        m.stealthAlpha += (targetAlpha - m.stealthAlpha) * Math.min(1, dt * (revealed ? 12 : 4));
      }

      if (m.leapTimer > 0) {
        m.leapTimer -= dt;
        m.x = clamp(m.x + m.leapVx * dt, 24, WORLD_W - 24);
        m.y = clamp(m.y + m.leapVy * dt, 24, WORLD_H - 24);
        this.resolveEntityWorldCollision(m, 10);
        if (d < m.attackRange + 8 && m.attackCooldown <= 0) {
          this.damagePlayerFromMutant(m);
        }
        continue;
      }

      if (m.windupTimer > 0) {
        m.windupTimer -= dt;
        m.angle = Math.atan2(this.player.y - m.y, this.player.x - m.x);
        if (m.type === 'bloodsucker' && !m.roaredThisTelegraph) {
          m.roaredThisTelegraph = true;
          this.audio.playBloodsuckerRoar();
          this.trauma = Math.min(1, this.trauma + 0.18);
        }
        if (m.windupTimer <= 0) {
          m.roaredThisTelegraph = false;
          const ang = Math.atan2(this.player.y - m.y, this.player.x - m.x);
          const lungeSpeed = m.type === 'bloodsucker' ? 320 : 280;
          m.leapVx = Math.cos(ang) * lungeSpeed;
          m.leapVy = Math.sin(ang) * lungeSpeed;
          m.leapTimer = 0.28;
        }
        continue;
      }

      if (d < detect && !this.player.inShelter && activeAttackers < 5) {
        activeAttackers++;
        if (!this.worldState.discoveredMutants.includes(m.type)) {
          this.worldState.discoveredMutants.push(m.type);
        }
        const baseAng = Math.atan2(this.player.y - m.y, this.player.x - m.x);
        // Blind dog pack flanking behavior
        const flankOffset =
          m.type === 'blind_dog' && d > 48 ? (m.flankSide ?? 0) * 0.65 * Math.sin(this.totalTime * 1.4) : 0;
        const ang = baseAng + flankOffset;
        m.angle = baseAng;

        if (m.type === 'blind_dog' && m.growlTimer <= 0 && d < 220) {
          m.growlTimer = 2.2 + Math.random() * 2.8;
          this.audio.playDogSound(d < 85 ? 'bark' : 'growl');
        }

        if (m.type === 'bloodsucker' && d < 165 && d > 45 && m.attackCooldown <= 0) {
          m.windupTimer = 0.6; // 0.6s telegraph: dark silhouette + blood-red eyes + roar
          m.attackCooldown = 2.8;
          m.roaredThisTelegraph = false;
          continue;
        }

        if (m.type === 'snork' && d < 145 && d > 58 && m.attackCooldown <= 0) {
          m.windupTimer = 0.42;
          m.attackCooldown = 2.4;
          continue;
        }

        if (d > m.attackRange - 4) {
          m.x += Math.cos(ang) * m.speed * dt;
          this.resolveEntityWorldCollision(m, 10);
          m.y += Math.sin(ang) * m.speed * dt;
          this.resolveEntityWorldCollision(m, 10);
          m.stepPhase += dt * (m.type === 'blind_dog' ? 14 : 11);
        } else if (m.attackCooldown <= 0) {
          this.damagePlayerFromMutant(m);
        }
      } else {
        // Return gently toward home territory
        const dh = dist(m.x, m.y, m.homeX, m.homeY);
        if (dh > 28) {
          const ang = Math.atan2(m.homeY - m.y, m.homeX - m.x);
          m.angle = ang;
          m.x += Math.cos(ang) * m.speed * 0.4 * dt;
          m.y += Math.sin(ang) * m.speed * 0.4 * dt;
          m.stepPhase += dt * 5;
        }
      }
    }
  }

  private damagePlayerFromMutant(m: GeneratedWorld['mutants'][number]): void {
    m.attackCooldown = m.type === 'blind_dog' ? 0.85 : 1.2;
    const dmg = Math.round(m.damage * DIFFICULTY_MULT[this.settings.gameplay.difficulty].enemyDmg);
    this.player.hp = Math.max(0, this.player.hp - dmg);
    this.player.hitFlash = 0.2;
    if (Math.random() < 0.35) this.player.bleeding = true;
    this.trauma = Math.min(1, this.trauma + 0.35);
    this.hitstopTimer = 0.035;
    this.audio.playHit(true);
    this.vibrate(55);
    this.addMessage(`${MUTANT_DEFS[m.type].name}: -${dmg} HP`, 'danger');
  }

  private hasLineOfSight(ax: number, ay: number, bx: number, by: number): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const d = Math.hypot(dx, dy);
    if (d < 1) return true;
    const nx = dx / d;
    const ny = dy / d;
    for (const b of this.world.buildings) {
      for (const w of b.walls) {
        if (rayIntersectsRect(ax, ay, nx, ny, d, w) < d - 2) return false;
      }
    }
    return true;
  }

  private updateBullets(dt: number): void {
    const beltProt = computeBeltStats(this.player.belt).bulletProt;
    const armorProt = computeEquippedStats(this.player.equipped).armorProt;
    const totalProt = Math.min(0.82, beltProt + armorProt);

    for (const b of this.bullets) {
      if (!b.active) continue;
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H) {
        b.active = false;
        continue;
      }

      // Building wall collision
      let hitWall = false;
      for (const bld of this.world.buildings) {
        if (b.x < bld.x - 16 || b.x > bld.x + bld.w + 16 || b.y < bld.y - 16 || b.y > bld.y + bld.h + 16) continue;
        for (const w of bld.walls) {
          if (b.x >= w.x && b.x <= w.x + w.w && b.y >= w.y && b.y <= w.y + w.h) {
            hitWall = true;
            break;
          }
        }
        if (hitWall) break;
      }
      if (hitWall) {
        // Brick/dust debris chips on wall impact
        for (let i = 0; i < 4; i++) {
          this.spawnParticle(
            b.x,
            b.y,
            -b.vx * 0.14 + (Math.random() - 0.5) * 65,
            -b.vy * 0.14 + (Math.random() - 0.5) * 65,
            2,
            i % 2 === 0 ? '#d6cfb8' : '#8a624a',
            0.26,
            180
          );
        }
        b.active = false;
        continue;
      }

      if (b.fromPlayer) {
        // Hit Mutants
        for (const m of this.world.mutants) {
          if (!m.alive) continue;
          if (dist(b.x, b.y, m.x, m.y) < 14) {
            m.hp -= b.damage;
            m.hitFlash = 0.08;
            const bLen = Math.hypot(b.vx, b.vy) || 1;
            m.kx += (b.vx / bLen) * 145;
            m.ky += (b.vy / bLen) * 145;
            this.audio.playHit(false);
            for (let i = 0; i < 7; i++) {
              this.spawnParticle(
                m.x,
                m.y,
                (Math.random() - 0.5) * 95 + (b.vx / bLen) * 35,
                (Math.random() - 0.5) * 95 + (b.vy / bLen) * 35,
                i % 3 === 0 ? 3 : 2,
                i === 0 ? '#ffd27d' : '#a82020',
                0.35,
                80
              );
            }
            if (m.hp <= 0) {
              m.alive = false;
              m.deathTimer = 0.45;
              this.player.kills++;
              this.worldState.money += 180;
              this.hitstopTimer = 0.04;
              this.trauma = Math.min(1, this.trauma + 0.22);
              this.advanceQuestProgress('kill_mutants', 1, undefined, m.type);
              this.addMessage(`${MUTANT_DEFS[m.type].name} знищено (+180 RU)`, 'success');
              if (m.type === 'blind_dog') this.audio.playDogSound('whimper');
            }
            b.active = false;
            break;
          }
        }
        if (!b.active) continue;

        // Hit hostile NPCs
        for (const n of this.world.npcs) {
          if (!n.alive || !areFactionsHostile(this.worldState.faction, n.faction)) continue;
          if (dist(b.x, b.y, n.x, n.y) < 13) {
            n.hp -= b.damage;
            n.hitFlash = 0.08;
            const bLen = Math.hypot(b.vx, b.vy) || 1;
            n.kx += (b.vx / bLen) * 120;
            n.ky += (b.vy / bLen) * 120;
            this.audio.playHit(false);
            for (let i = 0; i < 6; i++) {
              this.spawnParticle(
                n.x,
                n.y,
                (Math.random() - 0.5) * 85 + (b.vx / bLen) * 30,
                (Math.random() - 0.5) * 85 + (b.vy / bLen) * 30,
                2,
                i < 2 ? '#ffe08a' : '#b82525',
                0.32,
                70
              );
            }
            if (n.hp <= 0) {
              n.alive = false;
              n.deathTimer = 0.5;
              this.player.kills++;
              this.worldState.money += 350;
              this.hitstopTimer = 0.045;
              this.advanceQuestProgress('kill_enemies', 1);
              this.addMessage(`${n.name} ліквідовано (+350 RU)`, 'success');
            }
            b.active = false;
            break;
          }
        }
      } else {
        if (dist(b.x, b.y, this.player.x, this.player.y) < PLAYER_RADIUS + 4) {
          const reduced = Math.max(1, Math.round(b.damage * (1 - totalProt)));
          this.player.hp = Math.max(0, this.player.hp - reduced);
          this.player.hitFlash = 0.16;
          if (Math.random() < 0.22) this.player.bleeding = true;
          this.trauma = Math.min(1, this.trauma + 0.26);
          this.audio.playHit(true);
          this.vibrate(35);
          b.active = false;
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = p.life / p.maxLife;
    }
  }

  private updateCasings(dt: number): void {
    for (const c of this.casings) {
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }
      if (c.z > 0 || c.vz > 0) {
        c.vz -= 220 * dt;
        c.z += c.vz * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        if (c.z <= 0) {
          c.z = 0;
          if (!c.bounced) {
            c.bounced = true;
            c.vz = 14;
            c.vx *= 0.35;
            c.vy *= 0.35;
            c.vrot *= 0.4;
            this.audio.playCasingClink();
          } else {
            c.vz = 0;
            c.vx = 0;
            c.vy = 0;
            c.vrot = 0;
          }
        }
      }
    }
  }

  private updateFootprints(dt: number): void {
    for (const fp of this.footprints) {
      if (!fp.active) continue;
      fp.life -= dt;
      if (fp.life <= 0) fp.active = false;
    }
  }

  private updateRain(dt: number): void {
    if (this.weather !== 'rain' && this.mode !== 'title') return;
    const count =
      this.settings.graphics.particles === 'low' ? 65 : this.settings.graphics.particles === 'high' ? 165 : 115;
    for (let i = 0; i < count; i++) {
      const r = this.rainDrops[i];
      r.x -= r.speed * 0.22 * dt;
      r.y += r.speed * dt;
      if (r.y > this.viewH + 20 || r.x < -20) {
        r.x = Math.random() * (this.viewW + 180);
        r.y = -20 - Math.random() * 80;
      }
    }
  }

  private updateRainSplashes(dt: number): void {
    const raining = this.weather === 'rain' || this.mode === 'title';
    if (raining) {
      const halfW = this.viewW / (2 * this.zoom);
      const halfH = this.viewH / (2 * this.zoom);
      const spawnCount = this.settings.graphics.particles === 'low' ? 1 : 2;
      for (let i = 0; i < spawnCount; i++) {
        const wx = this.camX + (Math.random() - 0.5) * halfW * 2;
        const wy = this.camY + (Math.random() - 0.5) * halfH * 2;
        if (!this.isInsideAnyBuilding(wx, wy, 4)) {
          this.spawnRainSplash(wx, wy, 4 + Math.random() * 4);
        }
      }
    }
    for (const s of this.rainSplashes) {
      if (!s.active) continue;
      s.radius += dt * 16;
      s.alpha = Math.max(0, 0.52 * (1 - s.radius / s.maxRadius));
      if (s.radius >= s.maxRadius) s.active = false;
    }
  }

  private updateDustMotes(dt: number): void {
    for (const m of this.dustMotes) {
      m.x += m.vx * dt + Math.sin(this.totalTime * 0.8 + m.phase) * 5 * dt;
      m.y += m.vy * dt + Math.cos(this.totalTime * 0.6 + m.phase) * 3 * dt;
      if (m.x < -10) m.x = this.viewW + 10;
      if (m.x > this.viewW + 10) m.x = -10;
      if (m.y > this.viewH + 10) m.y = -10;
      if (m.y < -10) m.y = this.viewH + 10;
    }
  }

  private updateContextPrompt(): void {
    const p = this.player;
    let best: { dist: number; prompt: ContextPrompt } | null = null;
    let nearName = '';
    let nearNameDist = 110;

    const consider = (d: number, prompt: ContextPrompt) => {
      if (!best || d < best.dist) best = { dist: d, prompt };
    };

    for (const art of this.world.artifacts) {
      if (art.picked || !art.revealed) continue;
      const d = dist(p.x, p.y, art.x, art.y);
      if (d < 46) {
        consider(d, { type: 'artifact', id: art.id, label: `Підібрати: ${ARTIFACTS[art.artifactId].name}` });
      }
    }

    for (const b of this.world.buildings) {
      if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) {
        nearName = b.name;
        nearNameDist = 0;
      }
      for (const door of b.doors) {
        const d = dist(p.x, p.y, door.x + door.w / 2, door.y + door.h / 2);
        if (d < nearNameDist) {
          nearNameDist = d;
          nearName = b.name;
        }
        if (d < 54) {
          consider(d, { type: 'door', id: door.id, label: door.open ? 'Зачинити двері' : 'Відчинити двері', sublabel: b.name });
        }
      }
      for (const c of b.containers) {
        if (c.looted) continue;
        const d = dist(p.x, p.y, c.x, c.y);
        if (d < 44) {
          consider(d, {
            type: 'container',
            id: c.id,
            label: c.type === 'safe' ? 'Обшукати сейф' : 'Обшукати ящик',
          });
        }
      }
      for (const f of b.furniture) {
        if (f.type !== 'quest_board') continue;
        const d = dist(p.x, p.y, f.x + f.w / 2, f.y + f.h / 2);
        if (d < 58) {
          consider(d, {
            type: 'board',
            id: b.id,
            label: 'Дошка контрактів',
            sublabel: b.name,
          });
        }
      }
    }

    for (const npc of this.world.npcs) {
      if (!npc.alive || areFactionsHostile(this.worldState.faction, npc.faction)) continue;
      const d = dist(p.x, p.y, npc.x, npc.y);
      if (d < 54) {
        consider(d, {
          type: 'npc',
          id: npc.id,
          label: npc.isTrader ? `Торгівля: ${npc.name}` : `Говорити: ${npc.name}`,
          sublabel: FACTIONS[npc.faction].name,
        });
      }
    }

    this.nearBuildingName = nearName;
    this.contextPrompt = best ? (best as { dist: number; prompt: ContextPrompt }).prompt : null;
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0c100c';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const shake = this.trauma * this.trauma * 8;
    const sx = (Math.random() - 0.5) * shake * 2;
    const sy = (Math.random() - 0.5) * shake * 2;

    const effectiveZoom = this.zoom + this.dialogueZoom;
    const halfW = this.viewW / (2 * effectiveZoom);
    const halfH = this.viewH / (2 * effectiveZoom);

    ctx.save();
    ctx.scale(effectiveZoom, effectiveZoom);
    ctx.translate(Math.round(-this.camX + halfW + sx), Math.round(-this.camY + halfH + sy));

    // Chunk-based visible terrain rendering (+1 neighbor margin)
    const minChunkX = Math.max(0, Math.floor((this.camX - halfW) / (CHUNK_TILES * TILE_SIZE)) - 1);
    const maxChunkX = Math.min(
      Math.ceil(WORLD_TILES_W / CHUNK_TILES) - 1,
      Math.floor((this.camX + halfW) / (CHUNK_TILES * TILE_SIZE)) + 1
    );
    const minChunkY = Math.max(0, Math.floor((this.camY - halfH) / (CHUNK_TILES * TILE_SIZE)) - 1);
    const maxChunkY = Math.min(
      Math.ceil(WORLD_TILES_H / CHUNK_TILES) - 1,
      Math.floor((this.camY + halfH) / (CHUNK_TILES * TILE_SIZE)) + 1
    );

    const minTx = Math.max(0, minChunkX * CHUNK_TILES);
    const maxTx = Math.min(WORLD_TILES_W - 1, (maxChunkX + 1) * CHUNK_TILES - 1);
    const minTy = Math.max(0, minChunkY * CHUNK_TILES);
    const maxTy = Math.min(WORLD_TILES_H - 1, (maxChunkY + 1) * CHUNK_TILES - 1);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const idx = ty * WORLD_TILES_W + tx;
        const t = this.world.tiles[idx];
        const bId = this.world.biomeGrid[idx];
        const img = this.atlas.getTile(bId, t);
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        ctx.drawImage(img, px, py);

        // Auto-tiling soft transitions where asphalt/dirt/concrete meet grass
        if (t.startsWith('asphalt') || t.startsWith('dirt') || t.startsWith('concrete')) {
          const fringeCol = t.startsWith('dirt')
            ? 'rgba(56, 68, 38, 0.55)'
            : 'rgba(62, 74, 44, 0.52)';
          ctx.fillStyle = fringeCol;
          if (ty > 0 && this.world.tiles[(ty - 1) * WORLD_TILES_W + tx].startsWith('grass')) {
            ctx.fillRect(px, py, TILE_SIZE, 2);
            ctx.fillRect(px + 3, py + 2, 7, 2);
            ctx.fillRect(px + 18, py + 2, 8, 2);
          }
          if (ty < WORLD_TILES_H - 1 && this.world.tiles[(ty + 1) * WORLD_TILES_W + tx].startsWith('grass')) {
            ctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
            ctx.fillRect(px + 6, py + TILE_SIZE - 4, 8, 2);
            ctx.fillRect(px + 22, py + TILE_SIZE - 4, 6, 2);
          }
          if (tx > 0 && this.world.tiles[ty * WORLD_TILES_W + (tx - 1)].startsWith('grass')) {
            ctx.fillRect(px, py, 2, TILE_SIZE);
            ctx.fillRect(px + 2, py + 5, 2, 8);
            ctx.fillRect(px + 2, py + 20, 2, 7);
          }
          if (tx < WORLD_TILES_W - 1 && this.world.tiles[ty * WORLD_TILES_W + (tx + 1)].startsWith('grass')) {
            ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
            ctx.fillRect(px + TILE_SIZE - 4, py + 4, 2, 7);
            ctx.fillRect(px + TILE_SIZE - 4, py + 19, 2, 8);
          }
        }
      }
    }

    // Animated water ripples & gentle reed sway
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const t = this.world.tiles[ty * WORLD_TILES_W + tx];
        if (t === 'water' && (tx + ty) % 2 === 0) {
          ctx.fillStyle = 'rgba(130, 178, 172, 0.16)';
          const rx = tx * TILE_SIZE + (Math.sin(this.totalTime * 2 + tx * 0.9) + 1) * 9;
          const ry = ty * TILE_SIZE + 12 + ((ty * 7) % 10);
          ctx.fillRect(rx, ry, 10, 2);
        } else if (t === 'reed') {
          const sway = Math.sin(this.totalTime * 1.9 + tx * 0.7 + ty) * 2.2;
          ctx.fillStyle = 'rgba(105, 118, 62, 0.35)';
          ctx.fillRect(tx * TILE_SIZE + 6 + sway, ty * TILE_SIZE + 6, 2, 8);
          ctx.fillRect(tx * TILE_SIZE + 20 + sway * 0.8, ty * TILE_SIZE + 10, 2, 7);
        }
      }
    }

    // Decorative ground props (puddles, bricks, cans, leaves, bones, branches, tire tracks)
    for (const prop of this.world.groundProps) {
      if (Math.abs(prop.x - this.camX) > halfW + 40 || Math.abs(prop.y - this.camY) > halfH + 40) continue;
      this.drawGroundProp(ctx, prop);
    }

    // Fading wet footprints behind player
    for (const fp of this.footprints) {
      if (!fp.active) continue;
      const alpha = clamp(fp.life / fp.maxLife, 0, 1) * 0.36;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.angle);
      ctx.fillStyle = '#1b1a16';
      ctx.fillRect(-2, -1.5, 4, 3);
      ctx.restore();
    }

    // Rain splash ripples on outdoor ground & puddles
    ctx.strokeStyle = 'rgba(195, 222, 232, 0.45)';
    ctx.lineWidth = 1;
    for (const s of this.rainSplashes) {
      if (!s.active) continue;
      ctx.globalAlpha = s.alpha;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.radius, s.radius * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Building interiors: shadow, decals, furniture & containers
    for (const b of this.world.buildings) {
      if (b.x + b.w < this.camX - halfW - 64 || b.x > this.camX + halfW + 64) continue;
      if (b.y + b.h < this.camY - halfH - 64 || b.y > this.camY + halfH + 64) continue;

      // Ground cast shadow under building (+6, +8)
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(b.x + 6, b.y + 8, b.w, b.h);

      // Floor decals (rugs, doorway mud/soot, cables, pipes)
      for (const dec of b.decals) {
        ctx.fillStyle = dec.color;
        ctx.fillRect(dec.x, dec.y, dec.w, dec.h);
        if (dec.type === 'rug') {
          ctx.strokeStyle = 'rgba(218, 175, 92, 0.42)';
          ctx.lineWidth = 1;
          ctx.strokeRect(dec.x + 3, dec.y + 3, dec.w - 6, dec.h - 6);
        } else if (dec.type === 'pipe') {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(dec.x, dec.y, dec.w, 1);
        }
      }

      for (const f of b.furniture) {
        const img = this.atlas.furniture.get(f.type);
        if (img) ctx.drawImage(img, f.x, f.y, f.w, f.h);
        if (f.type === 'terminal' && Math.sin(this.totalTime * 5 + f.x) > 0) {
          ctx.fillStyle = '#5cd65c';
          ctx.fillRect(f.x + 9, f.y + 9, 4, 2);
        } else if (f.type === 'stove') {
          const glow = 0.2 + Math.sin(this.totalTime * 9 + f.x) * 0.08;
          ctx.fillStyle = `rgba(255, 115, 25, ${glow})`;
          ctx.fillRect(f.x + 6, f.y + 15, f.w - 12, 8);
        } else if (f.type === 'quest_board') {
          const pulse = 0.16 + Math.sin(this.totalTime * 3.2) * 0.07;
          ctx.fillStyle = `rgba(230, 175, 65, ${pulse})`;
          ctx.beginPath();
          ctx.arc(f.x + f.w / 2, f.y + 5, 16, 0, Math.PI * 2);
          ctx.fill();
          if (dist(this.player.x, this.player.y, f.x + f.w / 2, f.y + f.h / 2) < 62) {
            ctx.strokeStyle = '#e6b84c';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(f.x - 1, f.y - 1, f.w + 2, f.h + 2);
          }
        }
      }
      for (const c of b.containers) {
        const img = this.atlas.containers.get(c.type);
        if (img) {
          const openP = c.openProgress ?? (c.looted ? 1 : 0);
          ctx.globalAlpha = c.looted ? 0.56 : 1;
          ctx.drawImage(img, c.x - 12, c.y - 12, 24, 24);
          // Animated hinged lid lifting open when searched/looted
          if (openP > 0.05) {
            ctx.fillStyle = c.type === 'safe' ? '#3a4247' : c.type === 'crate_army' ? '#3d4d32' : '#5e4426';
            ctx.fillRect(c.x - 10, c.y - 12 - openP * 6, 20, 6);
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(c.x - 9, c.y - 6, 18, 5);
          }
          ctx.globalAlpha = 1;
          if (!c.looted && dist(this.player.x, this.player.y, c.x, c.y) < 55) {
            ctx.strokeStyle = '#e69b28';
            ctx.lineWidth = 1;
            ctx.strokeRect(c.x - 13, c.y - 13, 26, 26);
          }
          // Circular loot search progress indicator directly above crate
          if (this.lootSearch && this.lootSearch.containerId === c.id) {
            const p = clamp(this.lootSearch.progress, 0, 1);
            ctx.save();
            ctx.fillStyle = 'rgba(10, 14, 10, 0.85)';
            ctx.beginPath();
            ctx.arc(c.x, c.y - 24, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#334232';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(c.x, c.y - 24, 7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#e69b28';
            ctx.beginPath();
            ctx.arc(c.x, c.y - 24, 7, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // Anomalies
    for (const a of this.world.anomalies) {
      if (Math.abs(a.x - this.camX) > halfW + 60 || Math.abs(a.y - this.camY) > halfH + 60) continue;
      this.drawAnomaly(ctx, a);
    }

    // Artifacts with unique 16x16 pixel textures, glow & ambient particles
    for (const art of this.world.artifacts) {
      if (art.picked || (!art.revealed && !this.player.detectorActive)) continue;
      if (Math.abs(art.x - this.camX) > halfW + 40 || Math.abs(art.y - this.camY) > halfH + 40) continue;
      if (art.revealed) {
        const def = ARTIFACTS[art.artifactId];
        const bob = Math.sin(art.phase * 1.4) * 3;
        // Ground shadow + aura glow
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(art.x, art.y + 8, 6, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = def.glowColor;
        ctx.beginPath();
        ctx.arc(art.x, art.y + bob, 10 + Math.sin(art.phase * 2.1) * 2.5, 0, Math.PI * 2);
        ctx.fill();
        const spr = this.atlas.artifacts.get(art.artifactId);
        if (spr) {
          ctx.drawImage(spr, Math.round(art.x - 8), Math.round(art.y - 8 + bob));
        }
        // Subtle unique particle effect
        if (Math.random() < 0.08) {
          const pColor =
            art.artifactId === 'flash'
              ? '#e8fbff'
              : art.artifactId === 'soul'
              ? '#ffaa55'
              : art.artifactId === 'bubble'
              ? '#9dff85'
              : art.artifactId === 'goldfish'
              ? '#ffe066'
              : '#9effe8';
          this.spawnParticle(
            art.x + (Math.random() - 0.5) * 14,
            art.y + bob + (Math.random() - 0.5) * 10,
            (Math.random() - 0.5) * 12,
            -14 - Math.random() * 14,
            art.artifactId === 'flash' ? 1.5 : 2,
            pColor,
            0.45
          );
        }
      }
    }

    // Campfires
    for (const cf of this.world.campfires) {
      if (Math.abs(cf.x - this.camX) > halfW + 60 || Math.abs(cf.y - this.camY) > halfH + 60) continue;
      this.drawCampfire(ctx, cf.x, cf.y, cf.phase);
    }

    // Spinning ejected brass shell casings
    for (const c of this.casings) {
      if (!c.active) continue;
      ctx.save();
      ctx.globalAlpha = clamp(c.life / 2, 0, 1);
      if (c.z > 0.5) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(c.x - 1.5, c.y - 1, 3, 2);
      }
      ctx.translate(c.x, c.y - c.z);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.length / 2, -1, c.length, 2);
      ctx.restore();
    }

    // Bolts (with ground shadow, physics height, spin & bounce sparks)
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(bolt.x, bolt.y + 1, Math.max(2, 4 - bolt.z * 0.04), 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(bolt.x, bolt.y - bolt.z);
      ctx.rotate(bolt.rot);
      ctx.fillStyle = '#d4d8dc';
      ctx.fillRect(-3, -1.5, 6, 3);
      ctx.fillStyle = '#73ff45';
      ctx.fillRect(-1, -1.5, 2, 3);
      ctx.restore();
    }

    // Entities: Mutants, NPCs, Player
    for (const m of this.world.mutants) {
      if (!m.alive && m.deathTimer <= 0) continue;
      if (Math.abs(m.x - this.camX) > halfW + 40 || Math.abs(m.y - this.camY) > halfH + 40) continue;
      this.drawMutant(ctx, m);
    }
    for (const npc of this.world.npcs) {
      if (!npc.alive && npc.deathTimer <= 0) continue;
      if (Math.abs(npc.x - this.camX) > halfW + 40 || Math.abs(npc.y - this.camY) > halfH + 40) continue;
      this.drawStalker(
        ctx,
        npc.x,
        npc.y,
        npc.angle + npc.lookAngleOffset,
        npc.faction,
        npc.weapon,
        npc.stepPhase,
        npc.idlePhase,
        npc.recoilOffset,
        npc.hitFlash > 0,
        false,
        npc.hasGuitar,
        npc.alive ? 1 : npc.deathTimer * 2
      );
      if (npc.alive && this.mode === 'playing' && dist(this.player.x, this.player.y, npc.x, npc.y) < 120) {
        ctx.fillStyle = areFactionsHostile(this.worldState.faction, npc.faction) ? '#f06458' : '#e6d39c';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(npc.name, npc.x, npc.y - 19);
      }
    }

    if (this.mode !== 'title') {
      const pWeapon = this.player.weapons[this.player.equippedWeaponIdx].id;
      this.drawStalker(
        ctx,
        this.player.x,
        this.player.y,
        this.player.angle,
        this.worldState.faction,
        pWeapon,
        this.player.stepPhase,
        this.player.idlePhase,
        this.player.recoilOffset,
        this.player.hitFlash > 0,
        this.player.crouching,
        false,
        1,
        this.player.equipped,
        this.player.healPulseTimer,
        this.player.boltThrowAnim
      );
    }

    // Directional muzzle flash star
    if (this.muzzleFlashTimer > 0) {
      ctx.save();
      ctx.translate(this.muzzleFlashX, this.muzzleFlashY);
      ctx.rotate(this.muzzleFlashAngle);
      ctx.fillStyle = '#fff5c2';
      ctx.fillRect(0, -2, 11, 4);
      ctx.fillStyle = '#ffaa33';
      ctx.fillRect(-1, -4, 6, 8);
      ctx.restore();
    }

    // Building walls (3/4 bevel + windows), doors & corrugated ridge roofs
    const isDark =
      this.mode === 'title' ||
      this.worldState.timeMinutes < 390 ||
      this.worldState.timeMinutes > 1140;
    for (const b of this.world.buildings) {
      if (b.x + b.w < this.camX - halfW - 64 || b.x > this.camX + halfW + 64) continue;
      if (b.y + b.h < this.camY - halfH - 64 || b.y > this.camY + halfH + 64) continue;

      for (const w of b.walls) {
        ctx.fillStyle = this.wallPatterns.get(b.wallStyle) ?? '#555';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        // Top highlight edge for 3/4 wall thickness
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(w.x, w.y, w.w, 2);
        // Dark plinth base
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(w.x, w.y + w.h - 2, w.w, 2);
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
      }

      // Facade windows (dimly lit amber at dusk/night, boarded otherwise)
      for (const win of b.windows) {
        ctx.fillStyle = '#201e1a';
        if (win.horizontal) {
          ctx.fillRect(win.x - 6, win.y, 12, 6);
          ctx.fillStyle = win.lit && isDark ? 'rgba(242, 182, 82, 0.85)' : '#2b383d';
          ctx.fillRect(win.x - 4, win.y + 1, 8, 4);
        } else {
          ctx.fillRect(win.x, win.y - 6, 6, 12);
          ctx.fillStyle = win.lit && isDark ? 'rgba(242, 182, 82, 0.85)' : '#2b383d';
          ctx.fillRect(win.x + 1, win.y - 4, 4, 8);
        }
      }

      // Unmistakable cobblestone entrance paths, porches, awnings, doors, and doorway lanterns
      for (const d of b.doors) {
        const dcx = d.x + d.w / 2;
        const dcy = d.y + d.h / 2;
        const isBottom = dcy > b.y + b.h / 2;
        const isTop = dcy < b.y + b.h / 2;
        const dirY = d.horizontal ? (isBottom ? 1 : isTop ? -1 : 1) : 0;
        const dirX = d.horizontal ? 0 : dcx > b.x + b.w / 2 ? 1 : -1;

        // Cobblestone slab path leading out from doorway
        for (let step = 0; step < 3; step++) {
          const sxp = dcx + dirX * (16 + step * 11);
          const syp = dcy + dirY * (16 + step * 11);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(sxp - 10, syp - 4, 21, 9);
          ctx.fillStyle = step % 2 === 0 ? '#5c5b54' : '#504f49';
          ctx.fillRect(sxp - 10, syp - 5, 20, 8);
          ctx.fillStyle = 'rgba(255,255,255,0.1)';
          ctx.fillRect(sxp - 9, syp - 5, 18, 2);
        }

        // Stone/wooden porch apron & awning canopy
        if (d.horizontal) {
          ctx.fillStyle = '#3d3932';
          ctx.fillRect(d.x - 6, d.y + (dirY > 0 ? d.h : -8), d.w + 12, 8);
          ctx.fillStyle = '#262928';
          ctx.fillRect(d.x - 8, d.y - 3 + dirY * 2, d.w + 16, 4);
        } else {
          ctx.fillStyle = '#3d3932';
          ctx.fillRect(d.x + (dirX > 0 ? d.w : -8), d.y - 6, 8, d.h + 12);
        }

        // Distinct swinging wooden/metal door
        ctx.save();
        ctx.fillStyle = b.wallStyle === 'bunker' ? '#495459' : '#6e4526';
        if (d.horizontal) {
          ctx.translate(d.x, d.y + d.h / 2);
          ctx.rotate(-d.openProgress * (Math.PI / 2));
          ctx.fillRect(0, -d.h / 2, d.w, d.h);
          ctx.strokeStyle = '#2b1e14';
          ctx.lineWidth = 1;
          ctx.strokeRect(0, -d.h / 2, d.w, d.h);
          ctx.fillStyle = '#f2b84b';
          ctx.fillRect(d.w - 8, -2, 3, 4);
        } else {
          ctx.translate(d.x + d.w / 2, d.y);
          ctx.rotate(d.openProgress * (Math.PI / 2));
          ctx.fillRect(-d.w / 2, 0, d.w, d.h);
          ctx.strokeStyle = '#2b1e14';
          ctx.lineWidth = 1;
          ctx.strokeRect(-d.w / 2, 0, d.w, d.h);
          ctx.fillStyle = '#f2b84b';
          ctx.fillRect(-2, d.h - 8, 4, 3);
        }
        ctx.restore();

        // Warm hanging doorway bulb/lantern
        const bulbX = dcx + dirX * 10 + (d.horizontal ? d.w * 0.42 : 0);
        const bulbY = dcy + dirY * 10 + (d.horizontal ? 0 : d.h * 0.42);
        ctx.fillStyle = 'rgba(255, 198, 92, 0.35)';
        ctx.beginPath();
        ctx.arc(bulbX, bulbY, 7 + Math.sin(this.totalTime * 4 + dcx) * 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe299';
        ctx.fillRect(bulbX - 1.5, bulbY - 1.5, 3, 3);

        // Pulsing green entrance indicator arrow when player nears the door
        if (this.mode === 'playing' && !d.open && dist(this.player.x, this.player.y, dcx, dcy) < 92) {
          const bounce = Math.sin(this.totalTime * 6) * 2.5;
          const ax = dcx + dirX * (22 + bounce);
          const ay = dcy + dirY * (22 + bounce);
          ctx.save();
          ctx.translate(ax, ay);
          ctx.fillStyle = '#6cf07a';
          ctx.beginPath();
          if (d.horizontal) {
            ctx.moveTo(0, -dirY * 5);
            ctx.lineTo(-5, dirY * 3);
            ctx.lineTo(5, dirY * 3);
          } else {
            ctx.moveTo(-dirX * 5, 0);
            ctx.lineTo(dirX * 3, -5);
            ctx.lineTo(dirX * 3, 5);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      if (b.roofAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = b.roofAlpha;
        // Overhanging roof cast shadow onto lower wall edge
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(b.x - 2, b.y + b.h + 2, b.w + 9, 5);
        // Corrugated slate/metal roof pattern (NO TEXT STENCIL!)
        ctx.fillStyle = this.roofPatterns.get(b.roofStyle) ?? '#444';
        ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        // Subtle moss patches for Zone authenticity
        ctx.fillStyle = 'rgba(54, 78, 42, 0.34)';
        ctx.fillRect(b.x + 8, b.y + 6, 18, 12);
        ctx.fillRect(b.x + b.w - 30, b.y + b.h - 22, 16, 14);
        // Darkened lower roof slope for 3/4 volume shading
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(b.x - 4, b.y + b.h / 2, b.w + 8, b.h / 2 + 4);
        // Ridge beam cap down center
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(b.x - 4, b.y + b.h / 2 - 2, b.w + 8, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(b.x - 4, b.y + b.h / 2 - 2, b.w + 8, 2);
        // Side gutter pipes
        ctx.fillStyle = '#252927';
        ctx.fillRect(b.x - 5, b.y - 4, 3, b.h + 8);
        ctx.fillRect(b.x + b.w + 2, b.y - 4, 3, b.h + 8);
        // Brick chimney on huts/bars/bunkers
        if (b.type === 'hut' || b.type === 'bar' || b.type === 'bunker') {
          const cx = b.x + b.w - 24;
          const cy = b.y + 6;
          ctx.fillStyle = 'rgba(0,0,0,0.38)';
          ctx.fillRect(cx + 3, cy + 3, 12, 12);
          ctx.fillStyle = b.type === 'bunker' ? '#4a5254' : '#6e4234';
          ctx.fillRect(cx, cy, 12, 12);
          ctx.fillStyle = '#1f1c1a';
          ctx.fillRect(cx + 2, cy + 2, 8, 8);
          ctx.strokeStyle = '#382a24';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx, cy, 12, 12);
        }
        ctx.strokeStyle = '#1a1d1a';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        ctx.restore();
      }
    }

    // Wind-swaying bushes
    for (const bush of this.world.bushes) {
      if (Math.abs(bush.x - this.camX) > halfW + 30 || Math.abs(bush.y - this.camY) > halfH + 30) continue;
      const img = this.atlas.bushes.get(String(bush.variant));
      if (!img) continue;
      const sway = Math.sin(this.totalTime * 1.45 + bush.phase) * 1.4;
      ctx.drawImage(img, bush.x - 14 + sway, bush.y - 14);
    }

    // Volumetric 3-layer wind-swaying trees (56x56)
    for (const t of this.world.trees) {
      if (Math.abs(t.x - this.camX) > halfW + 48 || Math.abs(t.y - this.camY) > halfH + 48) continue;
      const key = t.variant === 1 ? 'red_0' : t.variant === 2 ? 'dead_0' : 'green_0';
      const img = this.atlas.trees.get(key)!;
      const sway = Math.sin(this.totalTime * 1.15 + t.x * 0.03) * 1.6;
      ctx.drawImage(img, t.x - 28 + sway, t.y - 34);
    }

    // Bullets
    for (const b of this.bullets) {
      if (!b.active) continue;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.prevX, b.prevY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Pooled particles
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = clamp(p.alpha, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating loot / heal / damage text
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ctx.save();
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.strokeStyle = 'rgba(6, 10, 6, 0.92)';
      ctx.lineWidth = 2.5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // Dynamic offscreen lightmap
    this.renderLightmap(halfW, halfH, sx, sy);

    // Northern horizon parallax silhouette: CNPP Sarcophagus & iconic red-white chimney
    if (this.mode === 'playing' && !this.player.inShelter) {
      const northFactor = clamp(1 - this.player.y / (WORLD_H * 0.72), 0.14, 1);
      const sxCenter = this.viewW * 0.56 - (this.player.x / WORLD_W - 0.5) * 140;
      const baseH = 12 + northFactor * 36;
      ctx.save();
      ctx.globalAlpha = 0.09 + northFactor * 0.24;
      ctx.fillStyle = '#141c1f';
      // Sarcophagus stepped mass
      ctx.fillRect(sxCenter - 80, 0, 160, baseH * 0.52);
      ctx.fillRect(sxCenter - 48, 0, 96, baseH * 0.85);
      // Iconic ventilation chimney
      ctx.fillRect(sxCenter + 22, 0, 10, baseH * 1.45);
      ctx.fillStyle = '#a8382c';
      ctx.fillRect(sxCenter + 22, Math.max(2, baseH * 0.9), 10, 4);
      ctx.fillRect(sxCenter + 22, Math.max(10, baseH * 1.2), 10, 4);
      ctx.restore();
    }

    // Biome fog / radiation dust layer
    const curBiome = getBiomeAtPixel(this.camX, this.camY);
    if (this.weather === 'rad_dust') {
      ctx.fillStyle = 'rgba(138, 92, 42, 0.24)';
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    } else if (this.weather === 'fog' || curBiome.id === 'swamp' || curBiome.id === 'yantar') {
      ctx.fillStyle = this.weather === 'fog' ? 'rgba(95,105,95,0.30)' : curBiome.fogColor;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    } else if (this.weather === 'cloudy') {
      ctx.fillStyle = 'rgba(42, 48, 52, 0.12)';
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Rain / drizzle overlay (excluded inside any building footprint so interiors stay completely dry!)
    if (this.weather === 'rain' || this.weather === 'drizzle' || this.mode === 'title') {
      const isDrizzle = this.weather === 'drizzle';
      ctx.strokeStyle = isDrizzle ? 'rgba(175, 204, 214, 0.22)' : 'rgba(175, 204, 214, 0.38)';
      ctx.lineWidth = 1;
      const baseCount =
        this.settings.graphics.particles === 'low' ? 65 : this.settings.graphics.particles === 'high' ? 165 : 115;
      const count = isDrizzle ? Math.floor(baseCount * 0.55) : baseCount;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const r = this.rainDrops[i];
        const wx = this.camX + (r.x - this.viewW / 2) / this.zoom;
        const wy = this.camY + (r.y - this.viewH / 2) / this.zoom;
        if (this.mode !== 'title' && this.isInsideAnyBuilding(wx, wy, 0)) continue;
        const len = isDrizzle ? r.len * 0.65 : r.len;
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - len * 0.25, r.y + len);
      }
      ctx.stroke();
    }

    // Atmospheric drifting dust / spores / ash / dandelion fluff
    ctx.fillStyle =
      this.emissionPhase === 'active'
        ? '#ffb580'
        : this.weather === 'rad_dust'
        ? '#e8a24a'
        : this.weather === 'clear'
        ? '#f2f5e6'
        : '#d8dfd0';
    for (const m of this.dustMotes) {
      ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(this.totalTime * 1.6 + m.phase));
      ctx.fillRect(m.x, m.y, m.size, m.size);
    }
    ctx.globalAlpha = 1;

    // Emission crimson atmosphere & lightning
    if (this.emissionPhase === 'warning' || this.emissionPhase === 'active') {
      const pulse = 0.25 + Math.sin(this.totalTime * 4) * 0.1;
      ctx.fillStyle = `rgba(180, 20, 10, ${this.emissionPhase === 'active' ? 0.38 : pulse})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
    if (this.lightningFlash > 0) {
      ctx.fillStyle = `rgba(255, 230, 210, ${this.lightningFlash * 0.48})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Soft atmospheric edge vignette (cached offscreen)
    ctx.drawImage(this.vignetteCanvas, 0, 0);

    // Low HP pulsing crimson vignette synchronized with heartbeat (cached offscreen)
    if (this.mode === 'playing' && this.player.hp < 35) {
      const beat = 0.72 + Math.pow(Math.max(0, Math.sin(this.totalTime * 5.2)), 4) * 0.45;
      ctx.globalAlpha = Math.min(0.65, (1 - this.player.hp / 35) * 0.52 * beat);
      ctx.drawImage(this.lowHpCanvas, 0, 0);
      ctx.globalAlpha = 1;
    }
  }

  private renderLightmap(halfW: number, halfH: number, sx: number, sy: number): void {
    const lctx = this.lightCtx;
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const ls = this.lightScale;
    const isTitle = this.mode === 'title';
    const timeMins = isTitle ? 1320 : this.worldState.timeMinutes;
    const night = isTitle
      ? computeNightAlpha(timeMins)
      : computeEffectiveNightAlpha(timeMins, Boolean(this.player.nvgOn));

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = night.tint;
    lctx.fillRect(0, 0, lw, lh);

    const worldToScreenX = (wx: number) => (wx - this.camX + halfW + sx) * this.zoom;
    const worldToScreenY = (wy: number) => (wy - this.camY + halfH + sy) * this.zoom;
    const wxToL = (wx: number) => worldToScreenX(wx) * ls;
    const wyToL = (wy: number) => worldToScreenY(wy) * ls;

    lctx.globalCompositeOperation = 'destination-out';

    // Carve raycast flashlight cone
    if (!isTitle && this.player.flashlightOn) {
      const px = this.player.x;
      const py = this.player.y;
      const coneLen = 260;
      const halfCone = (55 * Math.PI) / 360;
      const quality = this.settings.graphics.lighting;
      const rays = quality === 'eco' ? 1 : quality === 'max' ? 32 : 18;

      const grad = lctx.createRadialGradient(
        wxToL(px),
        wyToL(py),
        4,
        wxToL(px),
        wyToL(py),
        coneLen * this.zoom * ls
      );
      grad.addColorStop(0, 'rgba(255,255,255,0.96)');
      grad.addColorStop(0.7, 'rgba(255,255,255,0.68)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');

      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.moveTo(wxToL(px), wyToL(py));

      if (rays === 1) {
        lctx.arc(
          wxToL(px),
          wyToL(py),
          coneLen * this.zoom * ls,
          this.player.angle - halfCone,
          this.player.angle + halfCone
        );
      } else {
        const nearbyWalls: Rect[] = [];
        for (const b of this.world.buildings) {
          if (px < b.x - coneLen || px > b.x + b.w + coneLen || py < b.y - coneLen || py > b.y + b.h + coneLen) {
            continue;
          }
          for (const w of b.walls) nearbyWalls.push(w);
          for (const d of b.doors) {
            if (d.openProgress < 0.6) nearbyWalls.push(d);
          }
        }
        for (let i = 0; i <= rays; i++) {
          const ang = this.player.angle - halfCone + (halfCone * 2 * i) / rays;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          let best = coneLen;
          for (const w of nearbyWalls) {
            const hit = rayIntersectsRect(px, py, dx, dy, best, w);
            if (hit < best) best = hit;
          }
          lctx.lineTo(wxToL(px + dx * best), wyToL(py + dy * best));
        }
      }
      lctx.closePath();
      lctx.fill();

      // Subtle close personal visibility halo
      const pHalo = lctx.createRadialGradient(
        wxToL(px),
        wyToL(py),
        3,
        wxToL(px),
        wyToL(py),
        76 * this.zoom * ls
      );
      pHalo.addColorStop(0, 'rgba(255,255,255,0.85)');
      pHalo.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = pHalo;
      lctx.beginPath();
      lctx.arc(wxToL(px), wyToL(py), 76 * this.zoom * ls, 0, Math.PI * 2);
      lctx.fill();
    }

    // Campfire cutouts
    for (const cf of this.world.campfires) {
      if (Math.abs(cf.x - this.camX) > halfW + 180 || Math.abs(cf.y - this.camY) > halfH + 180) continue;
      const r = (130 + Math.sin(this.totalTime * 6 + cf.phase) * 14) * this.zoom * ls;
      const sxp = wxToL(cf.x);
      const syp = wyToL(cf.y);
      const g = lctx.createRadialGradient(sxp, syp, 4, sxp, syp, r);
      g.addColorStop(0, 'rgba(255,255,255,0.98)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sxp, syp, r, 0, Math.PI * 2);
      lctx.fill();
    }

    // Anomaly glow cutouts
    for (const a of this.world.anomalies) {
      if (Math.abs(a.x - this.camX) > halfW + 100 || Math.abs(a.y - this.camY) > halfH + 100) continue;
      const r = (a.activeTimer > 0 ? 110 : 54) * this.zoom * ls;
      const sxp = wxToL(a.x);
      const syp = wyToL(a.y);
      const g = lctx.createRadialGradient(sxp, syp, 2, sxp, syp, r);
      g.addColorStop(0, 'rgba(255,255,255,0.7)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sxp, syp, r, 0, Math.PI * 2);
      lctx.fill();
    }

    // Muzzle flash cutout
    if (this.muzzleFlashTimer > 0) {
      const sxp = wxToL(this.muzzleFlashX);
      const syp = wyToL(this.muzzleFlashY);
      const r = 90 * this.zoom * ls;
      const g = lctx.createRadialGradient(sxp, syp, 2, sxp, syp, r);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sxp, syp, r, 0, Math.PI * 2);
      lctx.fill();
    }

    // Composite half-res darkness smoothly onto main canvas
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.drawImage(this.lightCanvas, 0, 0, this.viewW, this.viewH);
    this.ctx.imageSmoothingEnabled = false;

    // Warm additive orange glow around campfires + subtle distant headlights on title diorama
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'lighter';
    for (const cf of this.world.campfires) {
      if (Math.abs(cf.x - this.camX) > halfW + 180 || Math.abs(cf.y - this.camY) > halfH + 180) continue;
      const r = (86 + Math.sin(this.totalTime * 7 + cf.phase) * 10) * this.zoom;
      const sxp = worldToScreenX(cf.x);
      const syp = worldToScreenY(cf.y);
      const g = this.ctx.createRadialGradient(sxp, syp, 4, sxp, syp, r);
      g.addColorStop(0, 'rgba(255, 145, 45, 0.28)');
      g.addColorStop(1, 'rgba(255, 110, 20, 0)');
      this.ctx.fillStyle = g;
      this.ctx.beginPath();
      this.ctx.arc(sxp, syp, r, 0, Math.PI * 2);
      this.ctx.fill();
    }
    if (isTitle) {
      // Distant sweeping vehicle headlight beams across upper Cordon background
      const sweep = ((this.totalTime * 0.14) % 1) * (this.viewW + 460) - 230;
      const flicker = 0.08 + Math.sin(this.totalTime * 19) * 0.02;
      const hg = this.ctx.createLinearGradient(sweep, 0, sweep + 210, 140);
      hg.addColorStop(0, `rgba(255, 224, 155, ${flicker})`);
      hg.addColorStop(1, 'rgba(255, 224, 155, 0)');
      this.ctx.fillStyle = hg;
      this.ctx.beginPath();
      this.ctx.moveTo(sweep, 20);
      this.ctx.lineTo(sweep + 220, 95);
      this.ctx.lineTo(sweep + 190, 165);
      this.ctx.lineTo(sweep - 10, 60);
      this.ctx.closePath();
      this.ctx.fill();
    }
    this.ctx.restore();
  }

  private drawGroundProp(ctx: CanvasRenderingContext2D, prop: GeneratedWorld['groundProps'][number]): void {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    if (prop.type === 'puddle') {
      const shimmer = 0.28 + Math.sin(this.totalTime * 2.2 + prop.x * 0.05) * 0.07;
      ctx.fillStyle = `rgba(48, 72, 82, ${this.weather === 'rain' ? 0.56 : 0.38})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, prop.size, prop.size * 0.62, prop.rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(165, 200, 215, ${shimmer})`;
      ctx.beginPath();
      ctx.ellipse(-prop.size * 0.2, -prop.size * 0.14, prop.size * 0.45, prop.size * 0.22, prop.rot, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.type === 'tire_track') {
      ctx.rotate(prop.rot);
      ctx.fillStyle = 'rgba(20, 18, 14, 0.26)';
      ctx.fillRect(-prop.size, -2, prop.size * 2, 2);
      ctx.fillRect(-prop.size, 3, prop.size * 2, 2);
    } else if (prop.type === 'brick') {
      ctx.rotate(prop.rot);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-2, -1, 6, 4);
      ctx.fillStyle = prop.tint;
      ctx.fillRect(-3, -2, 6, 3);
    } else if (prop.type === 'can') {
      ctx.rotate(prop.rot);
      ctx.fillStyle = prop.tint;
      ctx.fillRect(-2, -1.5, 4, 3);
      ctx.fillStyle = '#c8c4bc';
      ctx.fillRect(-2, -1.5, 1, 3);
    } else if (prop.type === 'leaf') {
      ctx.fillStyle = prop.tint;
      ctx.fillRect(-1.5, -1, 3, 2);
    } else if (prop.type === 'bones') {
      ctx.rotate(prop.rot);
      ctx.fillStyle = '#c8c2b0';
      ctx.fillRect(-4, -1, 8, 2);
      ctx.fillRect(-4, -2, 2, 4);
      ctx.fillRect(2, -2, 2, 4);
    } else if (prop.type === 'branch') {
      ctx.rotate(prop.rot);
      ctx.fillStyle = '#4a3724';
      ctx.fillRect(-prop.size * 0.6, -1, prop.size * 1.2, 2);
      ctx.fillRect(0, -3, 2, 2);
    }
    ctx.restore();
  }

  private drawCampfire(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number): void {
    // Ash pit shadow ring
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Stones around pit
    ctx.fillStyle = '#4e524e';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillRect(x + Math.cos(a) * 9 - 2, y + Math.sin(a) * 4.5 - 1, 4, 3);
    }
    // Crossed logs
    ctx.fillStyle = '#4a2f18';
    ctx.fillRect(x - 8, y - 2, 16, 4);
    ctx.fillRect(x - 2, y - 6, 4, 12);
    // Multi-tongue animated flame
    const f1 = Math.sin(this.totalTime * 11 + phase) * 2.2;
    const f2 = Math.cos(this.totalTime * 14 + phase * 1.3) * 1.8;
    ctx.fillStyle = '#e64d14';
    ctx.fillRect(x - 6, y - 9 - f1 * 0.5, 12, 10);
    ctx.fillStyle = '#ff7d1a';
    ctx.fillRect(x - 4, y - 10 - f2 * 0.6, 8, 9);
    ctx.fillStyle = '#ffe052';
    ctx.fillRect(x - 2.5, y - 7 - f1, 5, 6);
  }

  private drawAnomaly(ctx: CanvasRenderingContext2D, a: GeneratedWorld['anomalies'][number]): void {
    const def = ANOMALY_DEFS[a.type];
    const dPlayer = this.mode === 'playing' ? dist(this.player.x, this.player.y, a.x, a.y) : 999;
    const danger = dPlayer < a.radius * 3.4 ? 1 - dPlayer / (a.radius * 3.4) : 0;

    ctx.save();
    if (a.deactivatedTimer > 0) {
      ctx.globalAlpha = 0.24;
    }

    // Active discharge burst flash
    if (a.activeTimer > 0) {
      const burst = a.activeTimer / 0.45;
      ctx.fillStyle = def.color;
      ctx.globalAlpha = burst * 0.72;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius + (1 - burst) * 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Proximity ground warning ripple
    if (danger > 0.1 && a.deactivatedTimer <= 0) {
      const rip = ((this.totalTime * (1.8 + danger * 2)) % 1) * a.radius * 1.65;
      ctx.strokeStyle = def.color;
      ctx.globalAlpha = danger * 0.45 * (1 - rip / (a.radius * 1.65));
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(a.x, a.y, Math.max(4, rip), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (a.type === 'electro') {
      // Soft pulsing plasma field + radiating zigzag lightning arcs
      ctx.fillStyle = 'rgba(0, 215, 255, 0.20)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius * (0.72 + Math.sin(a.phase * 1.5) * 0.08), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(110, 238, 255, ${0.45 + danger * 0.45})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius * 0.8 + Math.sin(a.phase * 2) * 3, 0, Math.PI * 2);
      ctx.stroke();

      const arcCount = danger > 0.25 ? 3 : Math.sin(a.phase * 2.2) > 0.1 ? 2 : 1;
      for (let i = 0; i < arcCount; i++) {
        const ang = (a.phase * 1.7 + i * 2.1 + Math.sin(this.totalTime * 17 + i) * 0.8);
        const reach = a.radius * (0.65 + danger * 0.45);
        ctx.strokeStyle = i === 0 ? '#e8fcff' : '#57e3ff';
        ctx.lineWidth = i === 0 ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        const midR = reach * 0.48;
        const jx = (Math.sin(this.totalTime * 42 + i * 5) * 5);
        const jy = (Math.cos(this.totalTime * 37 + i * 3) * 5);
        ctx.lineTo(a.x + Math.cos(ang) * midR + jx, a.y + Math.sin(ang) * midR + jy);
        ctx.lineTo(a.x + Math.cos(ang) * reach, a.y + Math.sin(ang) * reach);
        ctx.stroke();
      }
    } else if (a.type === 'burner') {
      // Scorched crater + wavering heat shimmer rings + rising ember core
      ctx.fillStyle = 'rgba(28, 16, 10, 0.55)';
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, a.radius * 0.9, a.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 110, 25, ${0.26 + Math.sin(a.phase * 2.6) * 0.12 + danger * 0.2})`;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 2; i++) {
        const waveY = ((this.totalTime * 18 + i * 11) % 22);
        const alpha = 1 - waveY / 22;
        ctx.strokeStyle = `rgba(255, 175, 70, ${alpha * 0.42})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(a.x + Math.sin(this.totalTime * 9 + i) * 3, a.y - waveY * 0.6, a.radius * (0.4 + alpha * 0.25), 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (a.type === 'vortex') {
      // Swirling concentric gravitational ripples contracting inward
      ctx.fillStyle = 'rgba(95, 65, 120, 0.24)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const phase = (this.totalTime * 1.1 + i * 0.33) % 1;
        const rad = a.radius * (1.25 - phase * 1.12);
        ctx.strokeStyle = `rgba(204, 174, 232, ${(1 - phase) * (0.55 + danger * 0.35)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(a.x, a.y, Math.max(2, rad), a.phase + i, a.phase + i + Math.PI * 1.4);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(30, 18, 42, 0.72)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 4.5 + Math.sin(a.phase * 2) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Fruit punch toxic acid puddle with popping bubbles
      ctx.fillStyle = 'rgba(42, 118, 22, 0.48)';
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, a.radius * 0.95, a.radius * 0.76, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(122, 255, 72, ${0.42 + Math.sin(a.phase * 2) * 0.14})`;
      ctx.beginPath();
      ctx.ellipse(a.x - 2, a.y - 1, a.radius * 0.56, a.radius * 0.42, -0.15, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const bCycle = (this.totalTime * 1.4 + i * 0.27) % 1;
        const bx = a.x + Math.cos(i * 1.9 + a.x) * a.radius * 0.48;
        const by = a.y + Math.sin(i * 2.4 + a.y) * a.radius * 0.36;
        ctx.strokeStyle = `rgba(215, 255, 165, ${(1 - bCycle) * 0.8})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, 1.5 + bCycle * 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawStalker(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    faction: FactionId,
    weapon: WeaponId,
    stepPhase: number,
    idlePhase: number,
    recoilOffset: number,
    flash: boolean,
    crouching: boolean,
    hasGuitar: boolean,
    alpha: number,
    equipped?: PlayerState['equipped'],
    healPulse = 0,
    boltThrowAnim = 0
  ): void {
    const f = FACTIONS[faction];
    const suitPrimary = equipped ? ARMORS[equipped.armor].primary : f.primary;
    const suitVest = equipped ? ARMORS[equipped.armor].vest : f.secondary;
    const suitTrim = equipped ? ARMORS[equipped.armor].trim : '#8c8062';
    const helmetColor = equipped ? HELMETS[equipped.helmet].color : f.helmet;
    const visorColor = equipped ? HELMETS[equipped.helmet].visorColor : '#2c3d40';
    const packColor = equipped ? BACKPACKS[equipped.backpack].color : '#3b3326';
    const packStraps = equipped ? BACKPACKS[equipped.backpack].straps : '#262018';
    const facingLeft = Math.cos(angle) < -0.15;

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(Math.round(x), Math.round(y));

    // Heal / medkit shimmer aura
    if (healPulse > 0) {
      ctx.strokeStyle = `rgba(102, 240, 122, ${clamp(healPulse, 0, 0.85)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -1, 14 + (1 - healPulse) * 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft anatomical ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 9, 10, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const breath = Math.sin(idlePhase) * 0.55;
    const stride = Math.sin(stepPhase) * 2.4;
    const squat = crouching ? 2.5 : 0;

    // Legs & heavy leather boots with distinct stride
    ctx.fillStyle = flash ? '#ffffff' : suitVest;
    ctx.fillRect(-5, 3 + stride * 0.65, 3.8, 5);
    ctx.fillRect(1.2, 3 - stride * 0.65, 3.8, 5);
    // Knee pads
    ctx.fillStyle = flash ? '#ffffff' : '#252624';
    ctx.fillRect(-5, 4 + stride * 0.65, 3.8, 1.8);
    ctx.fillRect(1.2, 4 - stride * 0.65, 3.8, 1.8);
    // Boots
    ctx.fillStyle = '#181715';
    ctx.fillRect(-5.5, 7 + stride * 0.75, 4.5, 2.8);
    ctx.fillRect(1, 7 - stride * 0.75, 4.5, 2.8);

    // Backpack (volume & side pouches)
    ctx.fillStyle = packStraps;
    ctx.fillRect(-8, -7 + squat + breath, 16, 10);
    ctx.fillStyle = packColor;
    ctx.fillRect(-7, -6.5 + squat + breath, 14, 8.5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(-6, -6 + squat + breath, 12, 2);

    // Torso / Jacket + armored tactical vest with pockets & belt
    ctx.fillStyle = flash ? '#ffffff' : suitPrimary;
    ctx.fillRect(-6, -6 + squat + breath, 12, 10.5);
    // Shoulder pads
    ctx.fillStyle = flash ? '#ffffff' : suitTrim;
    ctx.fillRect(-7.5, -5.5 + squat + breath, 2.5, 4.5);
    ctx.fillRect(5, -5.5 + squat + breath, 2.5, 4.5);
    // Armored vest plates + magazine pouches
    ctx.fillStyle = flash ? '#ffffff' : suitVest;
    ctx.fillRect(-4.5, -4.5 + squat + breath, 9, 6.5);
    ctx.fillStyle = '#24231f';
    ctx.fillRect(-4, -0.5 + squat + breath, 2.5, 2.5);
    ctx.fillRect(1.5, -0.5 + squat + breath, 2.5, 2.5);
    // Utility belt & brass buckle
    ctx.fillStyle = '#26211c';
    ctx.fillRect(-6, 2.2 + squat + breath * 0.5, 12, 2);
    ctx.fillStyle = '#c4a259';
    ctx.fillRect(-1.2, 2.2 + squat + breath * 0.5, 2.4, 2);

    // Neck & anatomical hooded/helmeted head
    ctx.fillStyle = '#232422';
    ctx.fillRect(-2.5, -7.5 + squat + breath, 5, 2);
    ctx.fillStyle = flash ? '#ffffff' : helmetColor;
    ctx.fillRect(-5, -14 + squat + breath, 10, 7.5);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(-4, -14 + squat + breath, 8, 2);
    // Face / gas mask visor directed slightly left/right by aim
    const vOff = facingLeft ? -1.5 : 1.5;
    ctx.fillStyle = visorColor;
    ctx.fillRect(-3.2 + vOff * 0.5, -11.2 + squat + breath, 6.4, 3.2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-2.2 + vOff * 0.5, -10.8 + squat + breath, 2, 1);
    // Gas mask respirator canister when wearing mask/sphere
    if (!equipped || equipped.helmet !== 'hood') {
      ctx.fillStyle = '#2a2e2b';
      ctx.fillRect(-1.5 + vOff * 0.6, -8.5 + squat + breath, 3, 2.5);
    }
    // Tiny headlamp lens on helmet forehead
    if (this.player.flashlightOn && equipped) {
      ctx.fillStyle = '#fff3b8';
      ctx.fillRect(-1 + vOff * 0.8, -13.2 + squat + breath, 2, 1.5);
    }

    // Bolt-throw arm swing overlay
    if (boltThrowAnim > 0) {
      ctx.save();
      ctx.rotate(angle - (boltThrowAnim / 0.28) * 1.1);
      ctx.fillStyle = suitPrimary;
      ctx.fillRect(2, -5, 6, 3);
      ctx.fillStyle = '#d4b898';
      ctx.fillRect(7, -5, 2.5, 2.5);
      ctx.restore();
    }

    if (hasGuitar) {
      // Swaying acoustic guitar at campfire
      ctx.save();
      ctx.rotate(Math.sin(this.totalTime * 2.2) * 0.11);
      ctx.fillStyle = suitPrimary;
      ctx.fillRect(-6, -2, 4, 3);
      ctx.fillRect(2, -1, 4, 3);
      ctx.fillStyle = '#8c5627';
      ctx.fillRect(-4, -2, 10, 6);
      ctx.fillStyle = '#3b2410';
      ctx.fillRect(0, 0, 2, 2);
      ctx.fillRect(6, -1, 7, 2);
      ctx.restore();
    } else {
      // Arms gripping weapon stock & foregrip + detailed silhouette with recoil kickback
      ctx.save();
      ctx.rotate(angle);
      const kick = -recoilOffset;
      // Rear arm & shoulder
      ctx.fillStyle = suitPrimary;
      ctx.fillRect(-1, 2, 6, 3.2);
      // Forearm & gloved hand reaching to foregrip
      ctx.fillStyle = '#242320';
      ctx.fillRect(4 + kick, 1.5, 2.8, 2.8);
      ctx.fillRect(weapon === 'pm' ? 5 + kick : 9 + kick, -2, 2.5, 3);
      // Weapon receiver, wooden stock/grip & barrel
      ctx.fillStyle = WEAPONS[weapon].color;
      const len = weapon === 'pm' ? 10 : weapon === 'shotgun' ? 13 : 18;
      ctx.fillRect(3 + kick, -2.2, len, 3.2);
      if (weapon === 'shotgun' || weapon === 'ak74m') {
        ctx.fillStyle = '#6e4526';
        ctx.fillRect(1 + kick, -1.8, 5, 2.8);
      }
      ctx.fillStyle = '#191b19';
      ctx.fillRect(3 + kick + len - 3, -2, 3, 2.6);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawMutant(ctx: CanvasRenderingContext2D, m: GeneratedWorld['mutants'][number]): void {
    ctx.save();
    const isStealthedBS = m.type === 'bloodsucker' && m.stealthAlpha < 0.35;
    ctx.globalAlpha = m.alive ? (isStealthedBS ? 0.16 : m.stealthAlpha) : m.deathTimer * 2;
    ctx.translate(Math.round(m.x), Math.round(m.y));
    const facingLeft = Math.cos(m.angle) < -0.1;
    const bob = Math.sin(m.stepPhase) * 2.1;
    const stride = Math.sin(m.stepPhase) * 3.5;
    const flash = m.hitFlash > 0;

    // Snork / Bloodsucker windup telegraph ring
    if (m.windupTimer > 0) {
      ctx.strokeStyle =
        m.type === 'bloodsucker' ? 'rgba(255, 24, 24, 0.92)' : 'rgba(255, 85, 45, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + Math.sin(this.totalTime * 28) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft elliptical ground shadow
    ctx.fillStyle = isStealthedBS ? 'rgba(180,220,255,0.16)' : 'rgba(0,0,0,0.46)';
    ctx.beginPath();
    ctx.ellipse(0, 8, m.type === 'blind_dog' ? 11 : 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    if (facingLeft && m.type !== 'unknown_entity') ctx.scale(-1, 1);

    if (m.type === 'blind_dog') {
      // Hairless sinewy body with curved spine, visible ribs, hollow eye sockets, fanged jaw & 4 galloping legs
      ctx.fillStyle = flash ? '#fff' : '#634338';
      ctx.fillRect(-9 + stride * 0.6, 2, 3, 6);
      ctx.fillRect(-4 - stride * 0.6, 3, 3, 5);
      ctx.fillRect(4 + stride * 0.7, 2, 3, 6);
      ctx.fillRect(7 - stride * 0.7, 3, 3, 5);
      // Tail curved back
      ctx.fillStyle = flash ? '#fff' : '#52342c';
      ctx.fillRect(-13, -3 + bob * 0.4, 4, 2);
      // Hunched body torso
      ctx.fillStyle = flash ? '#fff' : '#8a5d4f';
      ctx.fillRect(-9, -4 + bob * 0.45, 17, 7);
      // Curved spine ridge
      ctx.fillStyle = flash ? '#fff' : '#59362b';
      ctx.fillRect(-7, -6 + bob * 0.45, 11, 2);
      // Visible ribs
      ctx.fillStyle = '#472a22';
      ctx.fillRect(-4, -2 + bob * 0.45, 1, 4);
      ctx.fillRect(-1, -2 + bob * 0.45, 1, 4);
      ctx.fillRect(2, -2 + bob * 0.45, 1, 4);
      // Long head & open fanged jaw
      ctx.fillStyle = flash ? '#fff' : '#9c6c5b';
      ctx.fillRect(6, -7 + bob * 0.3, 7, 5);
      ctx.fillStyle = flash ? '#fff' : '#6e4538';
      ctx.fillRect(10, -4 + bob * 0.3, 5, 3);
      // Hollow dark eye socket (blind!)
      ctx.fillStyle = '#120c0c';
      ctx.fillRect(9, -6 + bob * 0.3, 2, 2);
      // Fangs
      ctx.fillStyle = '#ece6d8';
      ctx.fillRect(13, -3 + bob * 0.3, 1, 2);
      ctx.fillRect(11, -3 + bob * 0.3, 1, 1);
    } else if (m.type === 'snork') {
      // Anatomical gas-mask crouch/leap figure
      ctx.fillStyle = flash ? '#fff' : '#3d4537';
      ctx.fillRect(-5 - stride * 0.5, 2, 4, 7);
      ctx.fillRect(2 + stride * 0.5, 2, 4, 7);
      // Exposed spine / back humped torso
      ctx.fillStyle = flash ? '#fff' : '#5c6652';
      ctx.fillRect(-7, -8 + bob * 0.4, 14, 11);
      ctx.fillStyle = '#332d26';
      ctx.fillRect(-4, -7 + bob * 0.4, 2, 7);
      // Torn arms
      ctx.fillStyle = flash ? '#fff' : '#7a685c';
      ctx.fillRect(5, -6 + stride * 0.4, 4, 7);
      ctx.fillRect(-8, -5 - stride * 0.4, 3, 6);
      // Gas-mask head + hose
      ctx.fillStyle = flash ? '#fff' : '#6a7064';
      ctx.fillRect(-4, -14 + bob * 0.3, 9, 8);
      ctx.fillStyle = '#1c2420';
      ctx.fillRect(-1, -11 + bob * 0.3, 3, 3);
      ctx.fillRect(3, -11 + bob * 0.3, 2, 3);
      ctx.fillStyle = '#393e36';
      ctx.fillRect(4, -7 + bob * 0.3, 3, 5);
    } else if (m.type === 'unknown_entity') {
      // Tall twisted shadowy anomalous entity with elongated twitching joints & flickering cyan/white cracks
      const tw = Math.sin(m.twitchPhase ?? this.totalTime * 14) * 2.2;
      ctx.fillStyle = flash ? '#e8ffff' : '#080b0e';
      // Elongated twisted legs
      ctx.fillRect(-5 + tw * 0.3, 0, 3, 12);
      ctx.fillRect(2 - tw * 0.3, -1, 3, 13);
      // Warped ribcage silhouette
      ctx.fillRect(-6, -15 + bob * 0.3, 12, 16);
      // Elongated drooping claw arms
      ctx.fillRect(-10 - tw * 0.5, -13, 4, 17);
      ctx.fillRect(7 + tw * 0.5, -11, 4, 15);
      // Faceless tilted skull
      ctx.fillRect(-4 + tw * 0.6, -24, 8, 9);
      // Flickering white/cyan dimensional cracks
      const flick = Math.sin(this.totalTime * 22 + m.x) > -0.2;
      if (flick) {
        ctx.fillStyle = '#9effff';
        ctx.fillRect(-1 + tw * 0.4, -21, 1, 16);
        ctx.fillRect(-4, -12, 7, 1);
        ctx.fillRect(1, -6, 3, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2 + tw * 0.6, -20, 2, 2);
        ctx.fillRect(2 + tw * 0.6, -19, 1, 2);
      }
    } else {
      // Bloodsucker: hunched gray-violet humanoid, veins, clawed arms, writhing mouth tentacles, Predator shimmer
      if (isStealthedBS) {
        ctx.strokeStyle = 'rgba(155, 220, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, -4, 9 + Math.sin(this.totalTime * 10) * 1.5, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = flash ? '#fff' : '#4a3642';
      ctx.fillRect(-5 - stride * 0.4, 2, 4, 7);
      ctx.fillRect(2 + stride * 0.4, 2, 4, 7);
      // Hunched muscular torso
      ctx.fillStyle = flash ? '#fff' : '#5e4552';
      ctx.fillRect(-7, -10 + bob * 0.3, 14, 13);
      ctx.fillStyle = '#382530';
      ctx.fillRect(-4, -8 + bob * 0.3, 2, 8);
      // Long clawed arms
      ctx.fillStyle = flash ? '#fff' : '#543c48';
      ctx.fillRect(6, -7 + bob * 0.2, 4, 11);
      ctx.fillRect(-10, -7 - bob * 0.2, 4, 11);
      ctx.fillStyle = '#cfc2bd';
      ctx.fillRect(7, 4, 1, 3);
      ctx.fillRect(9, 4, 1, 3);
      // Head + writhing mouth tentacles
      ctx.fillStyle = flash ? '#fff' : '#47303b';
      ctx.fillRect(-5, -17 + bob * 0.3, 10, 9);
      const tent = Math.sin(this.totalTime * 11) * 1.6;
      ctx.fillStyle = '#75414c';
      ctx.fillRect(-4, -9, 2, 7 + tent * 0.5);
      ctx.fillRect(-1, -9, 2, 8 - tent * 0.5);
      ctx.fillRect(2, -9, 2, 7 + tent * 0.5);
      ctx.fillRect(4, -9, 1, 6 - tent * 0.4);
    }
    ctx.restore();

    // Flaring bright blood-red eyes for Bloodsucker even through stealth/darkness!
    if (m.type === 'bloodsucker' && m.alive && (m.windupTimer > 0 || m.leapTimer > 0 || m.stealthAlpha > 0.3)) {
      ctx.save();
      ctx.globalAlpha = 1;
      const ex = facingLeft ? -2 : 2;
      ctx.fillStyle = 'rgba(255, 25, 25, 0.45)';
      ctx.beginPath();
      ctx.arc(ex - 2, -13, 3.5, 0, Math.PI * 2);
      ctx.arc(ex + 2, -13, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff2626';
      ctx.fillRect(ex - 3, -14, 2, 2);
      ctx.fillRect(ex + 1, -14, 2, 2);
      ctx.restore();
    }
    ctx.restore();
  }

  private renderMinimap(): void {
    const mc = this.minimapCanvas;
    if (!mc || this.mode !== 'playing') return;
    const mctx = mc.getContext('2d');
    if (!mctx) return;
    const w = mc.width;
    const h = mc.height;

    // Indoor Blueprint Mode when inside a building
    const bp = this.getActiveBuildingBlueprint();
    if (bp) {
      mctx.fillStyle = '#0d1c24';
      mctx.fillRect(0, 0, w, h);
      // Blueprint grid
      mctx.strokeStyle = 'rgba(86, 194, 214, 0.14)';
      mctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 12) {
        mctx.beginPath();
        mctx.moveTo(gx, 0);
        mctx.lineTo(gx, h);
        mctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 12) {
        mctx.beginPath();
        mctx.moveTo(0, gy);
        mctx.lineTo(w, gy);
        mctx.stroke();
      }
      const pad = 12;
      const scale = Math.min((w - pad * 2) / bp.w, (h - pad * 2) / bp.h);
      const bx = (wx: number) => (w - bp.w * scale) / 2 + (wx - bp.x) * scale;
      const by = (wy: number) => (h - bp.h * scale) / 2 + (wy - bp.y) * scale;

      mctx.fillStyle = 'rgba(20, 48, 62, 0.7)';
      mctx.fillRect(bx(bp.x), by(bp.y), bp.w * scale, bp.h * scale);

      // Walls
      mctx.fillStyle = '#6fe3ff';
      for (const wall of bp.walls) {
        mctx.fillRect(bx(wall.x), by(wall.y), Math.max(1.5, wall.w * scale), Math.max(1.5, wall.h * scale));
      }
      // Doors
      for (const d of bp.doors) {
        mctx.fillStyle = d.open ? '#5cd65c' : '#e69b28';
        mctx.fillRect(bx(d.x), by(d.y), Math.max(2, d.w * scale), Math.max(2, d.h * scale));
      }
      // Furniture / Quest Board
      for (const f of bp.furniture) {
        mctx.fillStyle = f.type === 'quest_board' ? '#ffb84d' : 'rgba(130, 210, 230, 0.42)';
        mctx.fillRect(bx(f.x), by(f.y), Math.max(2, f.w * scale), Math.max(2, f.h * scale));
      }
      // Loot containers
      for (const c of bp.containers) {
        mctx.fillStyle = c.looted ? 'rgba(120,140,140,0.4)' : '#ffe066';
        mctx.fillRect(bx(c.x) - 2, by(c.y) - 2, 4, 4);
      }
      // Player dot inside blueprint
      mctx.save();
      mctx.translate(bx(this.player.x), by(this.player.y));
      mctx.rotate(this.player.angle);
      mctx.fillStyle = '#ffe066';
      mctx.beginPath();
      mctx.moveTo(5, 0);
      mctx.lineTo(-4, -3);
      mctx.lineTo(-4, 3);
      mctx.closePath();
      mctx.fill();
      mctx.restore();
      return;
    }

    mctx.fillStyle = '#141914';
    mctx.fillRect(0, 0, w, h);

    const viewRange = 760;
    const scale = w / (viewRange * 2);
    const ox = this.player.x - viewRange;
    const oy = this.player.y - viewRange;

    // Buildings
    mctx.fillStyle = '#4e594a';
    for (const b of this.world.buildings) {
      const bx = (b.x - ox) * scale;
      const by = (b.y - oy) * scale;
      mctx.fillRect(bx, by, Math.max(2, b.w * scale), Math.max(2, b.h * scale));
    }

    // Campfires
    mctx.fillStyle = '#ff9933';
    for (const cf of this.world.campfires) {
      mctx.fillRect((cf.x - ox) * scale - 2, (cf.y - oy) * scale - 2, 4, 4);
    }

    // Artifacts (revealed or near with detector)
    mctx.fillStyle = '#56e5ff';
    for (const a of this.world.artifacts) {
      if (a.picked || (!a.revealed && !this.player.detectorActive)) continue;
      if (dist(this.player.x, this.player.y, a.x, a.y) < DETECTOR_RANGE) {
        mctx.fillRect((a.x - ox) * scale - 2, (a.y - oy) * scale - 2, 4, 4);
      }
    }

    // NPCs
    for (const n of this.world.npcs) {
      if (!n.alive) continue;
      mctx.fillStyle = areFactionsHostile(this.worldState.faction, n.faction) ? '#e8483c' : '#5cd65c';
      mctx.fillRect((n.x - ox) * scale - 2, (n.y - oy) * scale - 2, 4, 4);
    }

    // Mutants
    mctx.fillStyle = '#ff5c4d';
    for (const m of this.world.mutants) {
      if (!m.alive || m.type === 'unknown_entity') continue;
      mctx.fillRect((m.x - ox) * scale - 1.5, (m.y - oy) * scale - 1.5, 3, 3);
    }

    // Bright orange custom waypoint marker
    if (this.player.waypoint) {
      const wx = clamp((this.player.waypoint.x - ox) * scale, 6, w - 6);
      const wy = clamp((this.player.waypoint.y - oy) * scale, 6, h - 6);
      mctx.fillStyle = '#ff8c24';
      mctx.beginPath();
      mctx.arc(wx, wy, 4, 0, Math.PI * 2);
      mctx.fill();
      mctx.strokeStyle = '#fff';
      mctx.lineWidth = 1;
      mctx.stroke();
    }

    // Player chevron at center
    mctx.fillStyle = '#ffe066';
    mctx.save();
    mctx.translate(w / 2, h / 2);
    mctx.rotate(this.player.angle);
    mctx.beginPath();
    mctx.moveTo(5, 0);
    mctx.lineTo(-4, -3);
    mctx.lineTo(-4, 3);
    mctx.closePath();
    mctx.fill();
    mctx.restore();
  }

  private pushHUD(force: boolean): void {
    void force;
    const p = this.player;
    const w = p.weapons[p.equippedWeaponIdx];
    const wDef = WEAPONS[w.id];
    const biome = getBiomeAtPixel(p.x, p.y);
    const activeQuest = this.quests.find((q) => !q.claimed && q.isMain) ?? this.quests.find((q) => !q.claimed);

    this.onHUDUpdate({
      mode: this.mode,
      outcome: this.outcome,
      endingTitle: this.endingTitle,
      hp: Math.round(p.hp),
      hpGhost: Math.round(this.hpGhost),
      stamina: Math.round(p.stamina),
      radiation: Math.round(p.radiation),
      hunger: Math.round(p.hunger),
      thirst: Math.round(p.thirst),
      bleeding: p.bleeding,
      inShelter: p.inShelter,
      shelterName: p.shelterName,
      nearBuildingName: this.nearBuildingName,
      crouching: p.crouching,
      flashlightOn: p.flashlightOn,
      detectorActive: p.detectorActive,
      detectorSignal: this.detectorSignal,
      detectorNearestDist: Math.round(this.detectorNearestDist),
      biomeName: biome.name,
      biomeId: biome.id,
      timeStr: formatGameTime(this.worldState.timeMinutes),
      day: this.worldState.day,
      weather: this.weather,
      emissionPhase: this.emissionPhase,
      emissionTimer: Math.ceil(this.emissionTimer),
      money: this.worldState.money,
      weaponName: wDef.name,
      weaponId: w.id,
      weaponMag: w.mag,
      weaponMagSize: wDef.magSize,
      weaponReserve: this.getItemCount(p.ammoType === 'ap' ? 'ammo_ap' : wDef.ammoItem),
      weaponCondition: Math.round(w.condition),
      weaponJammed: w.jammed,
      ammoType: p.ammoType,
      reloading: p.reloadTimer > 0,
      reloadingProgress: p.reloadTimer > 0 ? 1 - p.reloadTimer / wDef.reloadTime : 0,
      medkitCount: this.getItemCount('medkit'),
      bandageCount: this.getItemCount('bandage'),
      antiradCount: this.getItemCount('antirad'),
      contextPrompt: this.contextPrompt,
      messages: [...this.messages],
      activeQuestTitle: activeQuest?.title ?? 'Досліджуйте Зону',
      activeQuestProgress: activeQuest ? `${activeQuest.progress}/${activeQuest.targetCount}` : '',
      kills: p.kills,
      artifactsFound: p.artifactsFound,
      act: this.worldState.act,
      year: this.worldState.year,
      hero: this.worldState.hero,
      isFreeplay: this.worldState.isFreeplay,
      ironmanWiped: this.ironmanWiped,
      beltStats: computeBeltStats(p.belt),
      equippedStats: computeEquippedStats(p.equipped),
      muted: this.audio.isMuted(),
      hasSave: this.hasSaveCache,
      activeLoot: this.activeLoot,
      activeTrade: this.activeTrade,
      activeDialogue: this.activeDialogue,
      activeBoard: this.activeBoard,
      radioOn: this.getItemCount('radio') > 0 && Boolean(p.radioOn),
      radioMode: p.radioMode ?? 'mix',
      radioTrackName: this.audio.getRadioTrackName(p.radioMode ?? 'mix'),
      hasRadio: this.getItemCount('radio') > 0,
      nvgOn: this.getItemCount('nvg') > 0 && Boolean(p.nvgOn),
      hasNvg: this.getItemCount('nvg') > 0,
      weatherLabel: WEATHER_NAMES[this.weather],
      horrorGlitch: this.horrorGlitchTimer,
      waypoint: p.waypoint ?? null,
      waypointArrow: p.waypoint
        ? computeWaypointArrow(p.x, p.y, p.waypoint.x, p.waypoint.y, this.viewW, this.viewH)
        : null,
      quickBar: QUICK_BAR_ITEMS.map((qb) => ({
        id: qb.id,
        label: qb.label,
        qty: this.getItemCount(qb.id),
        keyHint: qb.keyHint,
      })),
      activeBuildingId: this.getActiveBuildingBlueprint()?.id ?? null,
      healPulse: p.healPulseTimer,
      lootSearchProgress: this.lootSearch ? this.lootSearch.progress : 0,
      lootSearchLabel: this.lootSearch ? this.lootSearch.label : '',
      worldState: { ...this.worldState },
      playerWeapons: p.weapons.map((wp) => ({ ...wp })),
      equippedWeaponIdx: p.equippedWeaponIdx,
      playerEquipped: { ...p.equipped },
      playerInventory: p.inventory.map((it) => ({ ...it })),
      playerBelt: [...p.belt],
      quests: this.quests.map((q) => ({ ...q })),
      playerX: p.x,
      playerY: p.y,
      playerAngle: p.angle,
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.resizeObserver?.disconnect();
    this.audio.dispose();
  }
}
