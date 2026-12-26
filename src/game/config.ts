import {
  ActDef,
  AnomalyType,
  ArmorId,
  ArtifactDef,
  ArtifactId,
  BackpackId,
  BiomeDef,
  BiomeId,
  DetectorId,
  DifficultyId,
  FactionId,
  GameSettings,
  HelmetId,
  HUDElementId,
  HUDElementLayout,
  ItemDef,
  ItemId,
  MutantType,
  NeedsRateId,
  QuestDef,
  WeaponDef,
  WeaponId,
  WeatherType,
  WorldState,
} from './types';

export const TILE_SIZE = 32;
export const CHUNK_TILES = 16;
export const CHUNK_PX = TILE_SIZE * CHUNK_TILES;

// Seamless Zone world: 96 x 64 tiles = 3072 x 2048 px (6 x 4 chunks)
export const WORLD_TILES_W = 96;
export const WORLD_TILES_H = 64;
export const WORLD_W = WORLD_TILES_W * TILE_SIZE;
export const WORLD_H = WORLD_TILES_H * TILE_SIZE;

export const SAVE_KEY = 'stalker3_pixel_save_v1';
export const SETTINGS_KEY = 'stalker3_pixel_settings_v1';

export const PLAYER_RADIUS = 10;
export const PLAYER_WALK_SPEED = 125;
export const PLAYER_SPRINT_SPEED = 210;
export const PLAYER_CROUCH_SPEED = 70;
export const DETECTOR_RANGE = 320;
export const ARTIFACT_REVEAL_DIST = 55;
export const BOLT_DEACTIVATE_SEC = 3.5;

export const BIOMES: Record<BiomeId, BiomeDef> = {
  swamp: {
    id: 'swamp',
    name: 'Болота',
    ground: '#2d3525',
    groundAlt: '#263020',
    road: '#3d392e',
    water: '#1d2b2a',
    reed: '#4a5230',
    fogColor: 'rgba(80,95,80,0.22)',
    accent: '#6b946b',
    rect: { x: 0, y: 38, w: 28, h: 26 },
  },
  cordon: {
    id: 'cordon',
    name: 'Кордон',
    ground: '#3b4428',
    groundAlt: '#333b22',
    road: '#3a3a3a',
    water: '#22312d',
    reed: '#4a5230',
    fogColor: 'rgba(90,95,75,0.14)',
    accent: '#e69b28',
    rect: { x: 28, y: 36, w: 36, h: 28 },
  },
  garbage: {
    id: 'garbage',
    name: 'Смітник',
    ground: '#353322',
    groundAlt: '#3d3228',
    road: '#3d3832',
    water: '#2a2e22',
    reed: '#4c4037',
    fogColor: 'rgba(90,82,68,0.18)',
    accent: '#c28b4d',
    rect: { x: 28, y: 18, w: 32, h: 18 },
  },
  bar: {
    id: 'bar',
    name: 'Бар «100 Рентген»',
    ground: '#343638',
    groundAlt: '#56585a',
    road: '#2f3133',
    water: '#222b2e',
    reed: '#4c5244',
    fogColor: 'rgba(70,74,80,0.14)',
    accent: '#ffaa44',
    rect: { x: 60, y: 24, w: 36, h: 16 },
  },
  yantar: {
    id: 'yantar',
    name: 'Янтар / Рудий ліс',
    ground: '#5c3317',
    groundAlt: '#4f2c14',
    road: '#4a3d33',
    water: '#2b3d28',
    reed: '#8b4513',
    fogColor: 'rgba(110,120,60,0.20)',
    accent: '#d6a43e',
    rect: { x: 0, y: 18, w: 28, h: 20 },
  },
  zaton: {
    id: 'zaton',
    name: 'Затон / Юпітер',
    ground: '#3e422b',
    groundAlt: '#383b26',
    road: '#433e36',
    water: '#24302d',
    reed: '#5c5433',
    fogColor: 'rgba(88,92,76,0.16)',
    accent: '#8ca36a',
    rect: { x: 64, y: 40, w: 32, h: 24 },
  },
  pripyat: {
    id: 'pripyat',
    name: 'Прип\'ять',
    ground: '#505355',
    groundAlt: '#2f4026',
    road: '#2f3133',
    water: '#1f2a2d',
    reed: '#3c4a31',
    fogColor: 'rgba(75,85,88,0.18)',
    accent: '#56c2d6',
    rect: { x: 0, y: 0, w: 60, h: 18 },
  },
  cnpp: {
    id: 'cnpp',
    name: 'ЧАЕС',
    ground: '#434648',
    groundAlt: '#2f3133',
    road: '#2a2b2d',
    water: '#1b2626',
    reed: '#2f4026',
    fogColor: 'rgba(50,80,88,0.22)',
    accent: '#00e5ff',
    rect: { x: 60, y: 0, w: 36, h: 24 },
  },
};

export const BIOME_LIST: BiomeDef[] = Object.values(BIOMES);

export const FACTIONS: Record<
  FactionId,
  { name: string; primary: string; secondary: string; helmet: string; hostileTo: FactionId[] }
> = {
  loner: {
    name: 'Одинаки',
    primary: '#66613e',
    secondary: '#453e28',
    helmet: '#4d4a35',
    hostileTo: ['bandit', 'merc', 'monolith'],
  },
  duty: {
    name: 'Долг',
    primary: '#2a2a2d',
    secondary: '#a82c2c',
    helmet: '#1f1f22',
    hostileTo: ['freedom', 'bandit', 'monolith'],
  },
  freedom: {
    name: 'Свобода',
    primary: '#4f6e36',
    secondary: '#c4ab43',
    helmet: '#3f572b',
    hostileTo: ['duty', 'monolith', 'ward'],
  },
  spark: {
    name: 'Чисте Небо / Іскра',
    primary: '#4f6e78',
    secondary: '#374c54',
    helmet: '#3d5861',
    hostileTo: ['bandit', 'monolith', 'ward'],
  },
  ward: {
    name: 'Варта',
    primary: '#2a384c',
    secondary: '#d6742b',
    helmet: '#202b3a',
    hostileTo: ['freedom', 'spark', 'bandit', 'monolith'],
  },
  bandit: {
    name: 'Бандити',
    primary: '#252525',
    secondary: '#42362a',
    helmet: '#1b1b1b',
    hostileTo: ['loner', 'duty', 'spark', 'ward', 'monolith'],
  },
  merc: {
    name: 'Найманці',
    primary: '#2b476e',
    secondary: '#1f334f',
    helmet: '#233857',
    hostileTo: ['loner', 'monolith'],
  },
  monolith: {
    name: 'Моноліт',
    primary: '#cfd4d0',
    secondary: '#6f7872',
    helmet: '#aeb5b0',
    hostileTo: ['loner', 'duty', 'freedom', 'spark', 'ward', 'bandit', 'merc'],
  },
};

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pm: {
    id: 'pm',
    name: 'ПМ',
    caliber: '9x18',
    ammoItem: 'ammo_9x18',
    magSize: 8,
    damage: 18,
    pellets: 1,
    fireRate: 0.25,
    reloadTime: 1.2,
    spread: 0.065,
    range: 340,
    recoil: 2.5,
    suppressed: false,
    wearPerShot: 0.45,
    price: 450,
    color: '#6b6f72',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Обріз',
    caliber: '12x70',
    ammoItem: 'ammo_12x70',
    magSize: 2,
    damage: 12,
    pellets: 6,
    fireRate: 0.55,
    reloadTime: 1.6,
    spread: 0.22,
    range: 230,
    recoil: 7.0,
    suppressed: false,
    wearPerShot: 1.1,
    price: 900,
    color: '#735036',
  },
  ak74m: {
    id: 'ak74m',
    name: 'АК-74М',
    caliber: '5.45x39',
    ammoItem: 'ammo_545',
    magSize: 30,
    damage: 24,
    pellets: 1,
    fireRate: 0.11,
    reloadTime: 1.9,
    spread: 0.05,
    range: 480,
    recoil: 3.4,
    suppressed: false,
    wearPerShot: 0.35,
    price: 2800,
    color: '#52493f',
  },
  vss: {
    id: 'vss',
    name: 'Гвинтар ВСС',
    caliber: '9x39',
    ammoItem: 'ammo_9x39',
    magSize: 10,
    damage: 52,
    pellets: 1,
    fireRate: 0.22,
    reloadTime: 1.8,
    spread: 0.02,
    range: 590,
    recoil: 2.8,
    suppressed: true,
    wearPerShot: 0.5,
    price: 6200,
    color: '#3f453e',
  },
};

export const ARTIFACTS: Record<ArtifactId, ArtifactDef> = {
  medusa: {
    id: 'medusa',
    name: 'Медуза',
    shortDesc: '+8% захист від куль · +0.4 рад/с',
    color: '#7fd1c9',
    glowColor: 'rgba(127, 209, 201, 0.55)',
    bulletProt: 0.08,
    staminaRegen: 0,
    hpRegen: 0,
    radPerSec: 0.4,
    carryBonus: 0,
    price: 1200,
  },
  flash: {
    id: 'flash',
    name: 'Спалах',
    shortDesc: '+25% витривалість · +0.6 рад/с',
    color: '#80e5ff',
    glowColor: 'rgba(100, 220, 255, 0.65)',
    bulletProt: 0,
    staminaRegen: 0.25,
    hpRegen: 0,
    radPerSec: 0.6,
    carryBonus: 0,
    price: 1800,
  },
  soul: {
    id: 'soul',
    name: 'Душа',
    shortDesc: '+1.2 HP/с реген · +0.8 рад/с',
    color: '#ff9955',
    glowColor: 'rgba(255, 145, 70, 0.60)',
    bulletProt: 0,
    staminaRegen: 0,
    hpRegen: 1.2,
    radPerSec: 0.8,
    carryBonus: 0,
    price: 2600,
  },
  bubble: {
    id: 'bubble',
    name: 'Бульбашка',
    shortDesc: '-2.0 рад/с (очищення)',
    color: '#93ff6b',
    glowColor: 'rgba(130, 255, 95, 0.60)',
    bulletProt: 0,
    staminaRegen: 0,
    hpRegen: 0,
    radPerSec: -2.0,
    carryBonus: 0,
    price: 3400,
  },
  goldfish: {
    id: 'goldfish',
    name: 'Золота Рибка',
    shortDesc: '+30% сила / лут · +1.0 рад/с',
    color: '#ffcf40',
    glowColor: 'rgba(255, 207, 64, 0.65)',
    bulletProt: 0,
    staminaRegen: 0,
    hpRegen: 0,
    radPerSec: 1.0,
    carryBonus: 0.3,
    price: 4000,
  },
};

export const ITEMS: Record<ItemId, ItemDef> = {
  medkit: {
    id: 'medkit',
    name: 'Аптечка',
    category: 'med',
    desc: '+45 HP миттєво',
    price: 350,
    stackable: true,
    color: '#d9483b',
  },
  bandage: {
    id: 'bandage',
    name: 'Бинт',
    category: 'med',
    desc: 'Зупиняє кровотечу · +10 HP',
    price: 140,
    stackable: true,
    color: '#e6dfd3',
  },
  antirad: {
    id: 'antirad',
    name: 'Антирад',
    category: 'med',
    desc: '-55 радіації',
    price: 320,
    stackable: true,
    color: '#4da8c9',
  },
  canned_food: {
    id: 'canned_food',
    name: 'Консерва',
    category: 'food',
    desc: '+40 ситості',
    price: 160,
    stackable: true,
    color: '#c98836',
  },
  water: {
    id: 'water',
    name: 'Енергетик / Вода',
    category: 'food',
    desc: '+45 спрага · +50 витривалість',
    price: 180,
    stackable: true,
    color: '#4cb8b0',
  },
  repair_kit: {
    id: 'repair_kit',
    name: 'Ремнабір',
    category: 'repair',
    desc: '+35% стану активної зброї',
    price: 550,
    stackable: true,
    color: '#9c8b68',
  },
  ammo_9x18: {
    id: 'ammo_9x18',
    name: 'Набої 9x18',
    category: 'ammo',
    desc: 'Для пістолета ПМ',
    price: 90,
    stackable: true,
    color: '#b89f6b',
  },
  ammo_12x70: {
    id: 'ammo_12x70',
    name: 'Дріб 12x70',
    category: 'ammo',
    desc: 'Для обріза',
    price: 150,
    stackable: true,
    color: '#a84239',
  },
  ammo_545: {
    id: 'ammo_545',
    name: 'Набої 5.45',
    category: 'ammo',
    desc: 'Для автомата АК-74М',
    price: 220,
    stackable: true,
    color: '#5b7a4c',
  },
  ammo_9x39: {
    id: 'ammo_9x39',
    name: 'Набої 9x39',
    category: 'ammo',
    desc: 'Для Гвинтаря ВСС',
    price: 360,
    stackable: true,
    color: '#4a5c63',
  },
  ammo_ap: {
    id: 'ammo_ap',
    name: 'Бронебійні (AP)',
    category: 'ammo',
    desc: '+35% шкоди по броні',
    price: 400,
    stackable: true,
    color: '#2f3235',
  },
  intel_docs: {
    id: 'intel_docs',
    name: 'Дані лабораторії X',
    category: 'quest',
    desc: 'Секретна флешка з координатами',
    price: 2500,
    stackable: true,
    color: '#5cd65c',
  },
  radio: {
    id: 'radio',
    name: 'Радіоприймач «Вега»',
    category: 'radio',
    desc: 'Акустична гітара й моторошний ефір аномалій. Перемикач [V].',
    price: 480,
    stackable: false,
    color: '#d6a34a',
  },
  nvg: {
    id: 'nvg',
    name: 'ПНБ-1 «Око»',
    category: 'nvg',
    desc: 'Прилад нічного бачення з зеленим люмінофором. Перемикач [N].',
    price: 1450,
    stackable: false,
    color: '#5eff72',
  },
  medusa: {
    id: 'medusa',
    name: 'Медуза',
    category: 'artifact',
    desc: ARTIFACTS.medusa.shortDesc,
    price: ARTIFACTS.medusa.price,
    stackable: true,
    color: ARTIFACTS.medusa.color,
    isArtifact: true,
  },
  flash: {
    id: 'flash',
    name: 'Спалах',
    category: 'artifact',
    desc: ARTIFACTS.flash.shortDesc,
    price: ARTIFACTS.flash.price,
    stackable: true,
    color: ARTIFACTS.flash.color,
    isArtifact: true,
  },
  soul: {
    id: 'soul',
    name: 'Душа',
    category: 'artifact',
    desc: ARTIFACTS.soul.shortDesc,
    price: ARTIFACTS.soul.price,
    stackable: true,
    color: ARTIFACTS.soul.color,
    isArtifact: true,
  },
  bubble: {
    id: 'bubble',
    name: 'Бульбашка',
    category: 'artifact',
    desc: ARTIFACTS.bubble.shortDesc,
    price: ARTIFACTS.bubble.price,
    stackable: true,
    color: ARTIFACTS.bubble.color,
    isArtifact: true,
  },
  goldfish: {
    id: 'goldfish',
    name: 'Золота Рибка',
    category: 'artifact',
    desc: ARTIFACTS.goldfish.shortDesc,
    price: ARTIFACTS.goldfish.price,
    stackable: true,
    color: ARTIFACTS.goldfish.color,
    isArtifact: true,
  },
  helmet_gasmask: {
    id: 'helmet_gasmask',
    name: 'Протигаз ГП-5',
    category: 'helmet',
    desc: '+18% захист від радіації · +4% кулі',
    price: 1100,
    stackable: false,
    color: '#5b6652',
    equipId: 'gasmask',
  },
  helmet_sphere: {
    id: 'helmet_sphere',
    name: 'Шолом Сфера М-12',
    category: 'helmet',
    desc: '+32% радіація · +14% кулі',
    price: 3100,
    stackable: false,
    color: '#4f5d66',
    equipId: 'sphere_m12',
  },
  armor_sunrise: {
    id: 'armor_sunrise',
    name: 'Комбінезон «Зоря»',
    category: 'armor',
    desc: '+18% кулі · +15% радіація · +10 витр.',
    price: 2400,
    stackable: false,
    color: '#6b6740',
    equipId: 'sunrise',
  },
  armor_berill: {
    id: 'armor_berill',
    name: 'Бронекостюм «Берил-5М»',
    category: 'armor',
    desc: '+32% кулі · +22% радіація',
    price: 4600,
    stackable: false,
    color: '#47593e',
    equipId: 'berill',
  },
  armor_exo: {
    id: 'armor_exo',
    name: 'Екзоскелет',
    category: 'armor',
    desc: '+48% кулі · +28% радіація · +35% вантаж',
    price: 8900,
    stackable: false,
    color: '#3f454d',
    equipId: 'exosuit',
  },
  pack_tourist: {
    id: 'pack_tourist',
    name: 'Туристичний рюкзак',
    category: 'backpack',
    desc: '+20% вантаж · +10 витр.',
    price: 950,
    stackable: false,
    color: '#6d5c40',
    equipId: 'tourist_pack',
  },
  pack_tactical: {
    id: 'pack_tactical',
    name: 'Тактичний ранець',
    category: 'backpack',
    desc: '+40% вантаж · +20 витр.',
    price: 2600,
    stackable: false,
    color: '#404a3d',
    equipId: 'tactical_pack',
  },
  det_bear: {
    id: 'det_bear',
    name: 'Детектор «Ведмідь»',
    category: 'detector',
    desc: 'Дальність пошуку артефактів 420px',
    price: 1600,
    stackable: false,
    color: '#6c8549',
    equipId: 'bear',
  },
  det_veles: {
    id: 'det_veles',
    name: 'Детектор «Велес»',
    category: 'detector',
    desc: 'Дальність 540px · підсвічує контур',
    price: 3800,
    stackable: false,
    color: '#4e8a9c',
    equipId: 'veles',
  },
};

export const HELMETS: Record<
  HelmetId,
  { id: HelmetId; name: string; radProt: number; bulletProt: number; color: string; visorColor: string }
> = {
  hood: { id: 'hood', name: 'Капюшон', radProt: 0.04, bulletProt: 0.02, color: '#585337', visorColor: '#222624' },
  gasmask: { id: 'gasmask', name: 'Протигаз ГП-5', radProt: 0.18, bulletProt: 0.04, color: '#4d5444', visorColor: '#8fb5bd' },
  sphere_m12: { id: 'sphere_m12', name: 'Шолом Сфера М-12', radProt: 0.32, bulletProt: 0.14, color: '#3b4a54', visorColor: '#ffaa44' },
};

export const ARMORS: Record<
  ArmorId,
  { id: ArmorId; name: string; bulletProt: number; radProt: number; staminaBonus: number; carryBonus: number; primary: string; vest: string; trim: string }
> = {
  leather_jacket: { id: 'leather_jacket', name: 'Шкіряна куртка', bulletProt: 0.05, radProt: 0.04, staminaBonus: 0, carryBonus: 0, primary: '#5c4a36', vest: '#3d3024', trim: '#826b4e' },
  sunrise: { id: 'sunrise', name: 'Комбінезон «Зоря»', bulletProt: 0.18, radProt: 0.15, staminaBonus: 10, carryBonus: 0.1, primary: '#6e6a40', vest: '#3c4033', trim: '#b8a258' },
  berill: { id: 'berill', name: 'Бронекостюм «Берил-5М»', bulletProt: 0.32, radProt: 0.22, staminaBonus: 5, carryBonus: 0.15, primary: '#3d4f37', vest: '#2a3326', trim: '#8a9978' },
  exosuit: { id: 'exosuit', name: 'Екзоскелет', bulletProt: 0.48, radProt: 0.28, staminaBonus: 15, carryBonus: 0.35, primary: '#394048', vest: '#23282e', trim: '#d69938' },
};

export const BACKPACKS: Record<
  BackpackId,
  { id: BackpackId; name: string; carryBonus: number; staminaBonus: number; color: string; straps: string }
> = {
  canvas_bag: { id: 'canvas_bag', name: 'Брезентова сумка', carryBonus: 0, staminaBonus: 0, color: '#6b6346', straps: '#423b28' },
  tourist_pack: { id: 'tourist_pack', name: 'Туристичний рюкзак', carryBonus: 0.2, staminaBonus: 10, color: '#785a3a', straps: '#473624' },
  tactical_pack: { id: 'tactical_pack', name: 'Тактичний ранець', carryBonus: 0.4, staminaBonus: 20, color: '#3b4738', straps: '#222b20' },
};

export const DETECTORS: Record<
  DetectorId,
  { id: DetectorId; name: string; range: number; color: string; glow: string }
> = {
  echo: { id: 'echo', name: '«Ехо»', range: DETECTOR_RANGE, color: '#9ca878', glow: '#e69b28' },
  bear: { id: 'bear', name: '«Ведмідь»', range: 420, color: '#6d8a4b', glow: '#73ff45' },
  veles: { id: 'veles', name: '«Велес»', range: 540, color: '#4c8899', glow: '#57e3ff' },
};

/** Guaranteed non-overlapping radial arc around the red aim stick */
export const DEFAULT_HUD_LAYOUT: Record<HUDElementId, HUDElementLayout> = {
  move_stick: { id: 'move_stick', anchor: 'bottom-left', offsetX: 84, offsetY: 84, scale: 1, opacity: 1 },
  aim_stick: { id: 'aim_stick', anchor: 'bottom-right', offsetX: 84, offsetY: 84, scale: 1, opacity: 1 },
  // Inner ring (R=92 around 84,84): clear >= 16px from stick and each other
  btn_action: { id: 'btn_action', anchor: 'bottom-right', offsetX: 174, offsetY: 104, scale: 1, opacity: 1 },
  btn_med: { id: 'btn_med', anchor: 'bottom-right', offsetX: 147, offsetY: 152, scale: 1, opacity: 1 },
  btn_reload: { id: 'btn_reload', anchor: 'bottom-right', offsetX: 98, offsetY: 176, scale: 1, opacity: 1 },
  btn_swap: { id: 'btn_swap', anchor: 'bottom-right', offsetX: 44, offsetY: 168, scale: 1, opacity: 1 },
  // Outer ring (R=146 staggered): guaranteed zero overlap with inner ring or stick
  btn_crouch: { id: 'btn_crouch', anchor: 'bottom-right', offsetX: 228, offsetY: 66, scale: 1, opacity: 1 },
  btn_bolt: { id: 'btn_bolt', anchor: 'bottom-right', offsetX: 214, offsetY: 148, scale: 1, opacity: 1 },
  btn_detector: { id: 'btn_detector', anchor: 'bottom-right', offsetX: 160, offsetY: 212, scale: 1, opacity: 1 },
  btn_flash: { id: 'btn_flash', anchor: 'bottom-right', offsetX: 84, offsetY: 232, scale: 1, opacity: 1 },
};

export const ANOMALY_DEFS: Record<
  AnomalyType,
  { name: string; damage: number; color: string; glow: string; desc: string }
> = {
  electro: {
    name: 'Електра',
    damage: 45,
    color: '#57e3ff',
    glow: 'rgba(0, 229, 255, 0.5)',
    desc: 'Блакитний електричний розряд',
  },
  burner: {
    name: 'Жарка',
    damage: 35,
    color: '#ff7722',
    glow: 'rgba(255, 110, 30, 0.5)',
    desc: 'Термальний стовп вогню з підпалом',
  },
  vortex: {
    name: 'Воронка',
    damage: 50,
    color: '#c7a4e0',
    glow: 'rgba(180, 140, 220, 0.45)',
    desc: 'Гравітаційне притягання до центру',
  },
  fruit_punch: {
    name: 'Кисіль',
    damage: 20,
    color: '#73ff45',
    glow: 'rgba(115, 255, 69, 0.48)',
    desc: 'Кислотна калюжа, роз\'їдає спорядження',
  },
};

export const MUTANT_DEFS: Record<
  MutantType,
  { name: string; desc: string; hp: number; speed: number; damage: number; detect: number; attackRange: number }
> = {
  blind_dog: {
    name: 'Сліпий пес',
    desc: 'Швидкий хижак, атакує зграєю на Кордоні та Смітнику.',
    hp: 46,
    speed: 148,
    damage: 14,
    detect: 240,
    attackRange: 26,
  },
  snork: {
    name: 'Снорк',
    desc: 'Мутант у протигазі; робить різкий стрибок після підготовки.',
    hp: 88,
    speed: 112,
    damage: 24,
    detect: 270,
    attackRange: 30,
  },
  bloodsucker: {
    name: 'Кровосос',
    desc: 'Майже невидимий у стелсі; виявляє себе червоними очима перед ударом.',
    hp: 135,
    speed: 136,
    damage: 32,
    detect: 290,
    attackRange: 32,
  },
  unknown_entity: {
    name: 'Невідома істота',
    desc: 'Тіньова аномальна сутність із викривленими суглобами та біло-блакитними тріщинами. Спостерігає з темряви й тікає від променя ліхтаря.',
    hp: 175,
    speed: 158,
    damage: 28,
    detect: 340,
    attackRange: 34,
  },
};

export const WEATHER_NAMES: Record<WeatherType, string> = {
  clear: 'Ясно',
  cloudy: 'Похмуро',
  drizzle: 'Мряка',
  rain: 'Злива / Гроза',
  fog: 'Густий туман',
  rad_dust: 'Радіоактивний пил',
  emission: 'ВИКИД',
};

export const QUICK_BAR_ITEMS: { id: ItemId; label: string; keyHint: string }[] = [
  { id: 'medkit', label: 'Аптечка', keyHint: '1' },
  { id: 'bandage', label: 'Бинт', keyHint: '2' },
  { id: 'antirad', label: 'Антирад', keyHint: '3' },
  { id: 'canned_food', label: 'Консерва', keyHint: '4' },
  { id: 'water', label: 'Енергетик', keyHint: '5' },
];

export const DIFFICULTY_MULT: Record<
  DifficultyId,
  { name: string; enemyDmg: number; lootPrice: number; playerDmg: number }
> = {
  novice: { name: 'Новачок', enemyDmg: 0.65, lootPrice: 1.25, playerDmg: 1.2 },
  stalker: { name: 'Сталкер', enemyDmg: 1.0, lootPrice: 1.0, playerDmg: 1.0 },
  veteran: { name: 'Ветеран', enemyDmg: 1.35, lootPrice: 0.85, playerDmg: 0.9 },
  master: { name: 'Майстер', enemyDmg: 1.75, lootPrice: 0.72, playerDmg: 0.82 },
};

export const NEEDS_RATE_MULT: Record<NeedsRateId, { name: string; mult: number }> = {
  slow: { name: 'Повільно', mult: 0.55 },
  normal: { name: 'Норм', mult: 1.0 },
  hardcore: { name: 'Хардкор', mult: 1.85 },
};

export const ACTS: ActDef[] = [
  {
    act: 1,
    year: 2011,
    title: 'Акт I: «Іскра та Шрам»',
    subtitle: 'Болота · Війна угруповань',
    hero: 'Шрам',
    faction: 'spark',
    spawnBiome: 'swamp',
    desc: 'Знайдіть артефакти на Болотах та допоможіть Чистому Небу зупинити прорив.',
  },
  {
    act: 2,
    year: 2012,
    title: 'Акт II: «Шлях Міченого»',
    subtitle: 'Кордон · Лабораторії X',
    hero: 'Стрілець',
    faction: 'loner',
    spawnBiome: 'cordon',
    desc: 'Вийдіть із Села новачків, перевірте бункер Сидоровича та рушайте на північ.',
  },
  {
    act: 3,
    year: 2012,
    title: 'Акт III: «Операція Фарватер»',
    subtitle: 'Затон · Юпітер · Скадовськ',
    hero: 'Дегтярьов',
    faction: 'loner',
    spawnBiome: 'zaton',
    desc: 'Розслідуйте аномальні зони біля Скадовська та зберіть дані зі станції Янів.',
  },
  {
    act: 4,
    year: 2022,
    title: 'Акт IV: «Серце та Поклик»',
    subtitle: 'Прип\'ять · ЧАЕС · Фінал',
    hero: 'Скіф',
    faction: 'loner',
    spawnBiome: 'pripyat',
    desc: 'Прорвіться крізь багатоповерхівки Прип\'яті до 4-го енергоблоку ЧАЕС.',
  },
];

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: {
    particles: 'medium',
    lighting: 'standard',
    crt: true,
    fpsLimit: 60,
  },
  controls: {
    layout: 'dual_stick',
    hudScale: 100,
    hudOpacity: 90,
    vibration: true,
  },
  gameplay: {
    difficulty: 'stalker',
    needsRate: 'normal',
    ironman: false,
    autoLoot: false,
  },
  audio: {
    masterVolume: 70,
    sfxVolume: 80,
    ambientVolume: 65,
    radioVolume: 50,
  },
};

export function createInitialWorldState(act: 1 | 2 | 3 | 4 = 2, isFreeplay = false): WorldState {
  const actDef = ACTS.find((a) => a.act === act) ?? ACTS[1];
  return {
    act,
    isFreeplay,
    year: isFreeplay ? 2025 : actDef.year,
    hero: isFreeplay ? 'Вільний сталкер' : actDef.hero,
    day: 1,
    timeMinutes: 420,
    money: isFreeplay ? 2500 : 1500,
    faction: actDef.faction,
    reputation: {
      loner: 20,
      duty: 0,
      freedom: 0,
      spark: act === 1 ? 35 : 10,
      ward: 0,
      bandit: -50,
      merc: -30,
      monolith: -100,
    },
    decisions: {
      helpedStrelok: null,
      lebedevAlive: true,
      yanovAlliance: 'neutral',
      monolithDestroyed: false,
    },
    deadNamedNPCs: [],
    controlPoints: {
      swamp: 'spark',
      cordon: 'loner',
      garbage: 'bandit',
      bar: 'duty',
      zaton: 'loner',
      pripyat: 'monolith',
    },
    discoveredArtifacts: [],
    discoveredMutants: [],
    endingsUnlocked: [],
  };
}

export function createQuestsForAct(act: 1 | 2 | 3 | 4): QuestDef[] {
  const mainQuests: Record<1 | 2 | 3 | 4, QuestDef> = {
    1: {
      id: 'main_act1',
      act: 1,
      title: 'Акт I: Розвідка Боліт',
      description: 'Знайдіть будь-який артефакт детектором та зачистіть 2 мутантів.',
      targetType: 'find_artifact',
      targetBiome: 'swamp',
      targetCount: 1,
      progress: 0,
      rewardMoney: 2200,
      rewardItems: [{ id: 'medkit', qty: 2 }, { id: 'ammo_545', qty: 60 }],
      completed: false,
      claimed: false,
      isMain: true,
    },
    2: {
      id: 'main_act2',
      act: 2,
      title: 'Акт II: Шлях до Бара',
      description: 'Доберіться до Бара «100 Рентген» або знайдіть дані лабораторії.',
      targetType: 'reach_zone',
      targetBiome: 'bar',
      targetCount: 1,
      progress: 0,
      rewardMoney: 2800,
      rewardItems: [{ id: 'ammo_545', qty: 60 }, { id: 'antirad', qty: 2 }],
      completed: false,
      claimed: false,
      isMain: true,
    },
    3: {
      id: 'main_act3',
      act: 3,
      title: 'Акт III: Операція Фарватер',
      description: 'Ліквідуйте 3 мутантів на шляху до Прип\'яті.',
      targetType: 'kill_mutants',
      targetBiome: 'zaton',
      targetCount: 3,
      progress: 0,
      rewardMoney: 3500,
      rewardItems: [{ id: 'ammo_9x39', qty: 30 }, { id: 'medkit', qty: 3 }],
      completed: false,
      claimed: false,
      isMain: true,
    },
    4: {
      id: 'main_act4',
      act: 4,
      title: 'Акт IV: Серце ЧАЕС',
      description: 'Увійдіть у зону ЧАЕС біля 4-го енергоблоку, щоб завершити хроніку.',
      targetType: 'reach_zone',
      targetBiome: 'cnpp',
      targetCount: 1,
      progress: 0,
      rewardMoney: 6000,
      rewardItems: [{ id: 'goldfish', qty: 1 }],
      completed: false,
      claimed: false,
      isMain: true,
    },
  };

  return [
    mainQuests[act],
    {
      id: 'side_mutants',
      act: 0,
      title: 'Контракт: Зачистка мутантів',
      description: 'Знищіть 3 мутантів у будь-якому секторі Зони.',
      targetType: 'kill_mutants',
      targetCount: 3,
      progress: 0,
      rewardMoney: 1400,
      rewardItems: [{ id: 'ammo_12x70', qty: 16 }, { id: 'bandage', qty: 3 }],
      completed: false,
      claimed: false,
      isMain: false,
    },
    {
      id: 'side_artifact',
      act: 0,
      title: 'Контракт: Пошук артефакту',
      description: 'Використайте детектор (F), щоб знайти та підібрати 1 артефакт.',
      targetType: 'find_artifact',
      targetCount: 1,
      progress: 0,
      rewardMoney: 1800,
      rewardItems: [{ id: 'antirad', qty: 2 }, { id: 'repair_kit', qty: 1 }],
      completed: false,
      claimed: false,
      isMain: false,
    },
  ];
}

export function getBiomeAtPixel(x: number, y: number): BiomeDef {
  const tx = Math.max(0, Math.min(WORLD_TILES_W - 1, Math.floor(x / TILE_SIZE)));
  const ty = Math.max(0, Math.min(WORLD_TILES_H - 1, Math.floor(y / TILE_SIZE)));
  for (const b of BIOME_LIST) {
    if (tx >= b.rect.x && tx < b.rect.x + b.rect.w && ty >= b.rect.y && ty < b.rect.y + b.rect.h) {
      return b;
    }
  }
  return BIOMES.cordon;
}
