export type GameModeState = 'title' | 'playing' | 'paused' | 'gameover';

export type BiomeId =
  | 'swamp'
  | 'cordon'
  | 'garbage'
  | 'bar'
  | 'yantar'
  | 'zaton'
  | 'pripyat'
  | 'cnpp';

export type FactionId =
  | 'loner'
  | 'duty'
  | 'freedom'
  | 'spark'
  | 'ward'
  | 'bandit'
  | 'merc'
  | 'monolith';

export type WeaponId = 'pm' | 'shotgun' | 'ak74m' | 'vss';

export type HelmetId = 'hood' | 'gasmask' | 'sphere_m12';
export type ArmorId = 'leather_jacket' | 'sunrise' | 'berill' | 'exosuit';
export type BackpackId = 'canvas_bag' | 'tourist_pack' | 'tactical_pack';
export type DetectorId = 'echo' | 'bear' | 'veles';

export type ArtifactId = 'medusa' | 'flash' | 'soul' | 'bubble' | 'goldfish';

export type AnomalyType = 'electro' | 'burner' | 'vortex' | 'fruit_punch';

export type MutantType = 'blind_dog' | 'snork' | 'bloodsucker' | 'unknown_entity';

export type WeatherType = 'clear' | 'cloudy' | 'drizzle' | 'rain' | 'fog' | 'rad_dust' | 'emission';

export type EmissionPhase = 'none' | 'warning' | 'active' | 'aftermath';

export type AmmoType = 'normal' | 'ap';

export type ItemId =
  | 'medkit'
  | 'bandage'
  | 'antirad'
  | 'canned_food'
  | 'water'
  | 'repair_kit'
  | 'ammo_9x18'
  | 'ammo_12x70'
  | 'ammo_545'
  | 'ammo_9x39'
  | 'ammo_ap'
  | 'intel_docs'
  | 'medusa'
  | 'flash'
  | 'soul'
  | 'bubble'
  | 'goldfish'
  | 'helmet_gasmask'
  | 'helmet_sphere'
  | 'armor_sunrise'
  | 'armor_berill'
  | 'armor_exo'
  | 'pack_tourist'
  | 'pack_tactical'
  | 'det_bear'
  | 'det_veles'
  | 'radio'
  | 'nvg';

export type TileType =
  | 'grass_0'
  | 'grass_1'
  | 'grass_2'
  | 'grass_3'
  | 'grass_4'
  | 'dirt_0'
  | 'dirt_1'
  | 'dirt_2'
  | 'dirt_3'
  | 'asphalt_0'
  | 'asphalt_1'
  | 'asphalt_2'
  | 'asphalt_3'
  | 'asphalt_line'
  | 'concrete_0'
  | 'concrete_1'
  | 'concrete_2'
  | 'water'
  | 'reed'
  | 'rail_h'
  | 'rail_v'
  | 'floor_wood'
  | 'floor_tile'
  | 'floor_bunker';

export type GroundPropType =
  | 'brick'
  | 'can'
  | 'leaf'
  | 'puddle'
  | 'bones'
  | 'branch'
  | 'tire_track';

export interface GroundProp {
  type: GroundPropType;
  x: number;
  y: number;
  size: number;
  rot: number;
  tint: string;
}

export interface BushProp {
  x: number;
  y: number;
  variant: 0 | 1 | 2;
  phase: number;
}

export interface FloorDecal {
  type: 'rug' | 'soot' | 'mud' | 'cable' | 'pipe';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface ShellCasing {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  vrot: number;
  color: string;
  length: number;
  bounced: boolean;
  life: number;
}

export interface Footprint {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  side: number;
  life: number;
  maxLife: number;
}

export interface RainSplash {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export type FurnitureType =
  | 'table'
  | 'bed'
  | 'stove'
  | 'shelf'
  | 'terminal'
  | 'barrel_blue'
  | 'barrel_red'
  | 'wall_medkit'
  | 'locker'
  | 'quest_board';

export type ContainerType = 'crate_wood' | 'crate_army' | 'safe' | 'med_box';

export type NPCState = 'idle_campfire' | 'patrol' | 'combat' | 'flee';

export type DifficultyId = 'novice' | 'stalker' | 'veteran' | 'master';

export type NeedsRateId = 'slow' | 'normal' | 'hardcore';

export type ControlLayoutId = 'dual_stick' | 'auto_aim';

export type ParticleDensity = 'low' | 'medium' | 'high';

export type LightingQuality = 'eco' | 'standard' | 'max';

export type HUDElementId =
  | 'move_stick'
  | 'aim_stick'
  | 'btn_action'
  | 'btn_med'
  | 'btn_reload'
  | 'btn_swap'
  | 'btn_crouch'
  | 'btn_bolt'
  | 'btn_detector'
  | 'btn_flash';

export interface HUDElementLayout {
  id: HUDElementId;
  anchor: 'bottom-left' | 'bottom-right';
  offsetX: number;
  offsetY: number;
  scale: number;
  opacity: number;
}

export interface EquippedGear {
  helmet: HelmetId;
  armor: ArmorId;
  backpack: BackpackId;
  detector: DetectorId;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface GameSettings {
  graphics: {
    particles: ParticleDensity;
    lighting: LightingQuality;
    crt: boolean;
    fpsLimit: 30 | 60;
  };
  controls: {
    layout: ControlLayoutId;
    hudScale: number;
    hudOpacity: number;
    vibration: boolean;
    customLayout?: Record<HUDElementId, HUDElementLayout>;
  };
  gameplay: {
    difficulty: DifficultyId;
    needsRate: NeedsRateId;
    ironman: boolean;
    autoLoot: boolean;
  };
  audio: {
    masterVolume: number;
    sfxVolume: number;
    ambientVolume: number;
    radioVolume: number;
  };
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  caliber: string;
  ammoItem: ItemId;
  magSize: number;
  damage: number;
  pellets: number;
  fireRate: number;
  reloadTime: number;
  spread: number;
  range: number;
  recoil: number;
  suppressed: boolean;
  wearPerShot: number;
  price: number;
  color: string;
}

export interface WeaponInstance {
  id: WeaponId;
  mag: number;
  condition: number;
  jammed: boolean;
}

export interface ArtifactDef {
  id: ArtifactId;
  name: string;
  shortDesc: string;
  color: string;
  glowColor: string;
  bulletProt: number;
  staminaRegen: number;
  hpRegen: number;
  radPerSec: number;
  carryBonus: number;
  price: number;
}

export interface ItemDef {
  id: ItemId;
  name: string;
  category: 'med' | 'food' | 'repair' | 'ammo' | 'artifact' | 'quest' | 'helmet' | 'armor' | 'backpack' | 'detector' | 'radio' | 'nvg';
  desc: string;
  price: number;
  stackable: boolean;
  color: string;
  isArtifact?: boolean;
  equipId?: string;
}

export interface InventoryItem {
  id: ItemId;
  qty: number;
}

export interface WorldState {
  act: 1 | 2 | 3 | 4;
  isFreeplay: boolean;
  year: number;
  hero: string;
  day: number;
  timeMinutes: number;
  money: number;
  faction: FactionId;
  reputation: Record<FactionId, number>;
  decisions: {
    helpedStrelok: boolean | null;
    lebedevAlive: boolean;
    yanovAlliance: 'neutral' | 'duty' | 'freedom';
    monolithDestroyed: boolean;
  };
  deadNamedNPCs: string[];
  controlPoints: Record<string, FactionId>;
  discoveredArtifacts: ArtifactId[];
  discoveredMutants: MutantType[];
  endingsUnlocked: string[];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Door {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  open: boolean;
  openProgress: number;
  locked: boolean;
  horizontal: boolean;
}

export interface Furniture {
  type: FurnitureType;
  x: number;
  y: number;
  w: number;
  h: number;
  solid: boolean;
}

export interface Container {
  id: string;
  type: ContainerType;
  x: number;
  y: number;
  looted: boolean;
  openProgress?: number;
  items: InventoryItem[];
  money: number;
}

export interface Building {
  id: string;
  name: string;
  type: 'hut' | 'bunker' | 'bar' | 'hangar' | 'garage' | 'trailer' | 'checkpoint' | 'apartment' | 'lab';
  biome: BiomeId;
  x: number;
  y: number;
  w: number;
  h: number;
  wallStyle: 'brick' | 'panel' | 'wood' | 'rust' | 'bunker';
  roofStyle: 'slate' | 'rust' | 'tar' | 'green_metal';
  floorType: 'floor_wood' | 'floor_tile' | 'floor_bunker';
  roofAlpha: number;
  targetRoofAlpha: number;
  isShelter: boolean;
  walls: Rect[];
  doors: Door[];
  furniture: Furniture[];
  containers: Container[];
  decals: FloorDecal[];
  windows: { x: number; y: number; horizontal: boolean; lit: boolean }[];
}

export interface Campfire {
  id: string;
  x: number;
  y: number;
  biome: BiomeId;
  phase: number;
  hasGuitar: boolean;
}

export interface TreeProp {
  x: number;
  y: number;
  variant: 0 | 1 | 2;
  radius: number;
  biome: BiomeId;
}

export interface Anomaly {
  id: string;
  type: AnomalyType;
  x: number;
  y: number;
  radius: number;
  biome: BiomeId;
  activeTimer: number;
  deactivatedTimer: number;
  cooldownTimer: number;
  phase: number;
}

export interface ArtifactWorld {
  id: string;
  artifactId: ArtifactId;
  x: number;
  y: number;
  revealed: boolean;
  picked: boolean;
  phase: number;
  biome: BiomeId;
}

export interface NPC {
  id: string;
  name: string;
  faction: FactionId;
  isNamed: boolean;
  isTrader: boolean;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  angle: number;
  hp: number;
  maxHp: number;
  weapon: WeaponId;
  state: NPCState;
  patrolPoints: { x: number; y: number }[];
  patrolIndex: number;
  fireCooldown: number;
  hitFlash: number;
  stepPhase: number;
  idlePhase: number;
  recoilOffset: number;
  lookAngleOffset: number;
  lookTimer: number;
  kx: number;
  ky: number;
  hasGuitar: boolean;
  alive: boolean;
  deathTimer: number;
  dialogLines: string[];
  questId?: string;
}

export interface Mutant {
  id: string;
  type: MutantType;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  angle: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  detectRange: number;
  attackRange: number;
  attackCooldown: number;
  windupTimer: number;
  leapTimer: number;
  leapVx: number;
  leapVy: number;
  stealthAlpha: number;
  hitFlash: number;
  stepPhase: number;
  kx: number;
  ky: number;
  alive: boolean;
  deathTimer: number;
  biome: BiomeId;
  packId?: string;
  flankSide?: number;
  growlTimer?: number;
  twitchPhase?: number;
  disappearedTimer?: number;
  roaredThisTelegraph?: boolean;
}

export interface Bullet {
  active: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  ap: boolean;
  life: number;
  fromPlayer: boolean;
  faction: FactionId;
  color: string;
}

export interface Bolt {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  bounces: number;
  rot: number;
  vrot: number;
  landed: boolean;
  life: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface QuestDef {
  id: string;
  act: 1 | 2 | 3 | 4 | 0;
  title: string;
  description: string;
  targetType: 'kill_mutants' | 'find_artifact' | 'reach_zone' | 'find_docs' | 'kill_enemies';
  targetBiome?: BiomeId;
  targetCount: number;
  progress: number;
  rewardMoney: number;
  rewardItems: InventoryItem[];
  completed: boolean;
  claimed: boolean;
  isMain: boolean;
  boardId?: string;
  giver?: string;
  targetCreature?: MutantType;
  targetZoneLabel?: string;
  isDaily?: boolean;
  dailyDateKey?: string;
}

export type RadioMode = 'mix' | 'guitar' | 'static';

export interface DispatchBoardUIState {
  boardId: string;
  buildingName: string;
  biome: BiomeId;
  contracts: QuestDef[];
  refreshCount: number;
}

export interface PlayerState {
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  stamina: number;
  radiation: number;
  hunger: number;
  thirst: number;
  bleeding: boolean;
  crouching: boolean;
  sprinting: boolean;
  flashlightOn: boolean;
  detectorActive: boolean;
  ammoType: AmmoType;
  equippedWeaponIdx: number;
  weapons: WeaponInstance[];
  inventory: InventoryItem[];
  belt: (ArtifactId | null)[];
  reloadTimer: number;
  fireCooldown: number;
  boltCooldown: number;
  stepPhase: number;
  idlePhase: number;
  recoilOffset: number;
  footprintDist: number;
  footprintSide: number;
  hitFlash: number;
  burnTimer: number;
  inShelter: boolean;
  shelterName: string;
  equipped: EquippedGear;
  boltThrowAnim: number;
  healPulseTimer: number;
  useItemAnimTimer: number;
  useItemAnimColor: string;
  kills: number;
  artifactsFound: number;
  radioOn?: boolean;
  radioMode?: RadioMode;
  nvgOn?: boolean;
  waypoint?: { x: number; y: number } | null;
}

export interface BiomeDef {
  id: BiomeId;
  name: string;
  ground: string;
  groundAlt: string;
  road: string;
  water: string;
  reed: string;
  fogColor: string;
  accent: string;
  rect: { x: number; y: number; w: number; h: number };
}

export interface ContextPrompt {
  type: 'door' | 'container' | 'artifact' | 'npc' | 'board';
  id: string;
  label: string;
  sublabel?: string;
}

export interface TradeUIState {
  npcId: string;
  npcName: string;
  faction: FactionId;
  dialog: string;
  stock: { itemId: ItemId; price: number }[];
  weaponStock: WeaponId[];
  quest?: QuestDef;
}

export interface DialogueChoice {
  id: string;
  label: string;
  icon: 'trade' | 'quest' | 'rep' | 'info' | 'leave';
  tone?: 'amber' | 'green' | 'cyan' | 'neutral';
}

export interface DialogueUIState {
  npcId: string;
  npcName: string;
  faction: FactionId;
  reputation: number;
  text: string;
  isTrader: boolean;
  emotion?: 'calm' | 'angry' | 'surprised';
  quest?: QuestDef;
  choices: DialogueChoice[];
}

export interface LootUIState {
  containerId: string;
  label: string;
  items: InventoryItem[];
  money: number;
}

export interface WorldMapData {
  worldW: number;
  worldH: number;
  playerX: number;
  playerY: number;
  playerAngle: number;
  buildings: {
    id: string;
    name: string;
    type: Building['type'];
    biome: BiomeId;
    x: number;
    y: number;
    w: number;
    h: number;
    isShelter: boolean;
    doors: { x: number; y: number; w: number; h: number }[];
  }[];
  anomalies: { x: number; y: number; radius: number; type: AnomalyType }[];
  campfires: { x: number; y: number }[];
  npcs: { x: number; y: number; name: string; faction: FactionId; isTrader: boolean; alive: boolean }[];
  artifacts: { x: number; y: number; revealed: boolean; picked: boolean }[];
  quests: QuestDef[];
  waypoint?: { x: number; y: number } | null;
  activeBuilding?: BuildingBlueprintData | null;
}

export interface BuildingBlueprintData {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  walls: Rect[];
  doors: { x: number; y: number; w: number; h: number; open: boolean }[];
  furniture: { type: FurnitureType; x: number; y: number; w: number; h: number }[];
  containers: { id: string; type: ContainerType; x: number; y: number; looted: boolean }[];
}

export interface QuickBarSlot {
  id: ItemId;
  label: string;
  qty: number;
  keyHint: string;
}

export interface HUDMessage {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'danger' | 'success';
  timer: number;
}

export interface HUDStateSnapshot {
  mode: GameModeState;
  outcome: 'none' | 'death' | 'victory';
  endingTitle: string;
  hp: number;
  hpGhost: number;
  stamina: number;
  radiation: number;
  hunger: number;
  thirst: number;
  bleeding: boolean;
  inShelter: boolean;
  shelterName: string;
  nearBuildingName: string;
  crouching: boolean;
  flashlightOn: boolean;
  detectorActive: boolean;
  detectorSignal: number;
  detectorNearestDist: number;
  biomeName: string;
  biomeId: BiomeId;
  timeStr: string;
  day: number;
  weather: WeatherType;
  emissionPhase: EmissionPhase;
  emissionTimer: number;
  money: number;
  weaponName: string;
  weaponId: WeaponId;
  weaponMag: number;
  weaponMagSize: number;
  weaponReserve: number;
  weaponCondition: number;
  weaponJammed: boolean;
  ammoType: AmmoType;
  reloading: boolean;
  reloadingProgress: number;
  medkitCount: number;
  bandageCount: number;
  antiradCount: number;
  contextPrompt: ContextPrompt | null;
  messages: HUDMessage[];
  activeQuestTitle: string;
  activeQuestProgress: string;
  kills: number;
  artifactsFound: number;
  act: 1 | 2 | 3 | 4;
  year: number;
  hero: string;
  isFreeplay: boolean;
  ironmanWiped: boolean;
  beltStats: {
    bulletProt: number;
    staminaRegen: number;
    hpRegen: number;
    radPerSec: number;
    carryBonus: number;
  };
  equippedStats: {
    armorProt: number;
    radProt: number;
    staminaBonus: number;
    carryBonus: number;
    detectorRange: number;
  };
  muted: boolean;
  hasSave: boolean;
  activeLoot: LootUIState | null;
  activeTrade: TradeUIState | null;
  activeDialogue: DialogueUIState | null;
  activeBoard: DispatchBoardUIState | null;
  radioOn: boolean;
  radioMode: RadioMode;
  radioTrackName: string;
  hasRadio: boolean;
  nvgOn: boolean;
  hasNvg: boolean;
  weatherLabel: string;
  horrorGlitch: number;
  waypoint: { x: number; y: number } | null;
  waypointArrow: { visible: boolean; x: number; y: number; angle: number; distMeters: number } | null;
  quickBar: QuickBarSlot[];
  activeBuildingId: string | null;
  healPulse: number;
  lootSearchProgress: number;
  lootSearchLabel: string;
  worldState: WorldState;
  playerWeapons: WeaponInstance[];
  equippedWeaponIdx: number;
  playerEquipped: EquippedGear;
  playerInventory: InventoryItem[];
  playerBelt: (ArtifactId | null)[];
  quests: QuestDef[];
  playerX: number;
  playerY: number;
  playerAngle: number;
}

export interface SaveData {
  version: 1;
  savedAt: number;
  worldState: WorldState;
  player: PlayerState;
  quests: QuestDef[];
  lootedContainers: string[];
  pickedArtifacts: string[];
  deadMutants: string[];
  weather: WeatherType;
  biomeName: string;
}

export interface ActDef {
  act: 1 | 2 | 3 | 4;
  year: number;
  title: string;
  subtitle: string;
  hero: string;
  faction: FactionId;
  spawnBiome: BiomeId;
  desc: string;
}
