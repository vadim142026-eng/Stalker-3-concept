import {
  ARMORS,
  ARTIFACTS,
  BACKPACKS,
  DETECTORS,
  DIFFICULTY_MULT,
  FACTIONS,
  HELMETS,
  NEEDS_RATE_MULT,
  WEAPONS,
} from './config';
import {
  ArtifactId,
  BiomeId,
  DifficultyId,
  EquippedGear,
  FactionId,
  GameSettings,
  HUDElementId,
  HUDElementLayout,
  MutantType,
  NeedsRateId,
  QuestDef,
  RadioMode,
  Rect,
  SaveData,
  WeaponId,
} from './types';

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function formatGameTime(timeMinutes: number): string {
  const total = ((Math.floor(timeMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeBeltStats(belt: (ArtifactId | null)[]) {
  let bulletProt = 0;
  let staminaRegen = 0;
  let hpRegen = 0;
  let radPerSec = 0;
  let carryBonus = 0;

  for (const id of belt) {
    if (!id) continue;
    const art = ARTIFACTS[id];
    if (!art) continue;
    bulletProt += art.bulletProt;
    staminaRegen += art.staminaRegen;
    hpRegen += art.hpRegen;
    radPerSec += art.radPerSec;
    carryBonus += art.carryBonus;
  }

  return {
    bulletProt: Math.min(0.65, bulletProt),
    staminaRegen,
    hpRegen,
    radPerSec,
    carryBonus,
  };
}

export function computeEquippedStats(equipped?: Partial<EquippedGear>) {
  const helmet = HELMETS[equipped?.helmet ?? 'hood'] ?? HELMETS.hood;
  const armor = ARMORS[equipped?.armor ?? 'leather_jacket'] ?? ARMORS.leather_jacket;
  const backpack = BACKPACKS[equipped?.backpack ?? 'canvas_bag'] ?? BACKPACKS.canvas_bag;
  const detector = DETECTORS[equipped?.detector ?? 'echo'] ?? DETECTORS.echo;

  return {
    armorProt: Math.min(0.72, armor.bulletProt + helmet.bulletProt),
    radProt: Math.min(0.78, armor.radProt + helmet.radProt),
    staminaBonus: armor.staminaBonus + backpack.staminaBonus,
    carryBonus: armor.carryBonus + backpack.carryBonus,
    detectorRange: detector.range,
  };
}

export function getDefaultEquippedGear(): EquippedGear {
  return {
    helmet: 'hood',
    armor: 'leather_jacket',
    backpack: 'canvas_bag',
    detector: 'echo',
  };
}

export function computeWeaponDamage(
  weaponId: WeaponId,
  isAP: boolean,
  targetArmored: boolean,
  difficulty: DifficultyId,
  fromPlayer: boolean
): number {
  const def = WEAPONS[weaponId];
  let dmg = def.damage;
  if (isAP && targetArmored) {
    dmg *= 1.35;
  }
  const diff = DIFFICULTY_MULT[difficulty];
  dmg *= fromPlayer ? diff.playerDmg : diff.enemyDmg;
  return Math.max(1, Math.round(dmg));
}

export function shouldWeaponJam(condition: number, roll: number): boolean {
  if (condition >= 35) return false;
  const jamChance = clamp((35 - condition) / 100, 0.04, 0.38);
  return roll < jamChance;
}

export function computeNightAlpha(timeMinutes: number): {
  alpha: number;
  tint: string;
} {
  const t = ((timeMinutes % 1440) + 1440) % 1440;
  // 06:30-18:00 overcast daylight
  if (t >= 390 && t < 1080) {
    return { alpha: 0.12, tint: 'rgba(18, 26, 20, 0.12)' };
  }
  // 18:00-21:00 warm orange sunset transition
  if (t >= 1080 && t < 1260) {
    const p = (t - 1080) / 180;
    const alpha = 0.12 + p * 0.66;
    const r = Math.round(145 * (1 - p) + 5 * p);
    const g = Math.round(68 * (1 - p) + 8 * p);
    const b = Math.round(24 * (1 - p) + 18 * p);
    return { alpha, tint: `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})` };
  }
  // 05:00-06:30 soft rose dawn transition
  if (t >= 300 && t < 390) {
    const p = (t - 300) / 90;
    const alpha = 0.78 - p * 0.66;
    const r = Math.round(5 * (1 - p) + 138 * p);
    const g = Math.round(8 * (1 - p) + 74 * p);
    const b = Math.round(18 * (1 - p) + 82 * p);
    return { alpha, tint: `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})` };
  }
  // 21:00-05:00 deep night
  return { alpha: 0.78, tint: 'rgba(5, 8, 18, 0.78)' };
}

export function computeEffectiveNightAlpha(timeMinutes: number, nvgOn: boolean): {
  alpha: number;
  tint: string;
} {
  const base = computeNightAlpha(timeMinutes);
  if (!nvgOn) return base;
  // NVG phosphor cuts through night/fog darkness cleanly
  const alpha = Math.max(0.06, base.alpha * 0.24);
  return { alpha, tint: `rgba(12, 42, 18, ${alpha.toFixed(3)})` };
}

export function computeWaypointArrow(
  px: number,
  py: number,
  wx: number,
  wy: number,
  viewW: number,
  viewH: number
): { visible: boolean; x: number; y: number; angle: number; distMeters: number } {
  const dx = wx - px;
  const dy = wy - py;
  const dPx = Math.hypot(dx, dy);
  const distMeters = Math.round(dPx / 8);
  const halfW = viewW / 2 - 42;
  const halfH = viewH / 2 - 58;
  const inView = Math.abs(dx) < halfW && Math.abs(dy) < halfH;
  if (inView || dPx < 24) {
    return { visible: false, x: viewW / 2 + dx, y: viewH / 2 + dy, angle: Math.atan2(dy, dx), distMeters };
  }
  const angle = Math.atan2(dy, dx);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const scaleX = Math.abs(cos) > 0.0001 ? halfW / Math.abs(cos) : 1e9;
  const scaleY = Math.abs(sin) > 0.0001 ? halfH / Math.abs(sin) : 1e9;
  const s = Math.min(scaleX, scaleY);
  return {
    visible: true,
    x: Math.round(viewW / 2 + cos * s),
    y: Math.round(viewH / 2 + sin * s),
    angle,
    distMeters,
  };
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect
): boolean {
  const nearX = clamp(cx, rect.x, rect.x + rect.w);
  const nearY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearX;
  const dy = cy - nearY;
  return dx * dx + dy * dy < r * r;
}

export function resolveCircleRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect
): { x: number; y: number; collided: boolean } {
  const nearX = clamp(cx, rect.x, rect.x + rect.w);
  const nearY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearX;
  const dy = cy - nearY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return { x: cx, y: cy, collided: false };
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    const push = r - d;
    return { x: cx + (dx / d) * push, y: cy + (dy / d) * push, collided: true };
  }
  // Center is inside rect; push to nearest edge
  const left = cx - rect.x;
  const right = rect.x + rect.w - cx;
  const top = cy - rect.y;
  const bottom = rect.y + rect.h - cy;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { x: rect.x - r, y: cy, collided: true };
  if (m === right) return { x: rect.x + rect.w + r, y: cy, collided: true };
  if (m === top) return { x: cx, y: rect.y - r, collided: true };
  return { x: cx, y: rect.y + rect.h + r, collided: true };
}

export function rayIntersectsRect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  maxDist: number,
  rect: Rect
): number {
  const invX = dx !== 0 ? 1 / dx : 1e9;
  const invY = dy !== 0 ? 1 / dy : 1e9;

  const t1 = (rect.x - ox) * invX;
  const t2 = (rect.x + rect.w - ox) * invX;
  const t3 = (rect.y - oy) * invY;
  const t4 = (rect.y + rect.h - oy) * invY;

  const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
  const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

  if (tmax < 0 || tmin > tmax || tmin > maxDist) return maxDist;
  return tmin >= 0 ? tmin : maxDist;
}

export function stepSurvivalNeeds(params: {
  hp: number;
  radiation: number;
  hunger: number;
  thirst: number;
  bleeding: boolean;
  beltHpRegen: number;
  beltRadPerSec: number;
  needsRate: NeedsRateId;
  dt: number;
  inActiveEmission: boolean;
  inShelter: boolean;
}): {
  hp: number;
  radiation: number;
  hunger: number;
  thirst: number;
} {
  const rate = NEEDS_RATE_MULT[params.needsRate].mult;
  let hp = params.hp;
  let radiation = clamp(params.radiation + params.beltRadPerSec * params.dt, 0, 100);
  const hunger = clamp(params.hunger - 0.14 * rate * params.dt, 0, 100);
  const thirst = clamp(params.thirst - 0.2 * rate * params.dt, 0, 100);

  if (params.beltHpRegen > 0) {
    hp += params.beltHpRegen * params.dt;
  }
  if (radiation > 30) {
    hp -= ((radiation - 25) * 0.085) * params.dt;
  }
  if (params.bleeding) {
    hp -= 2.4 * params.dt;
  }
  if (hunger <= 0) {
    hp -= 1.2 * params.dt;
  }
  if (thirst <= 0) {
    hp -= 1.5 * params.dt;
  }
  if (params.inActiveEmission && !params.inShelter) {
    hp -= 12 * params.dt;
    radiation = clamp(radiation + 5 * params.dt, 0, 100);
  }

  return {
    hp: clamp(hp, 0, 100),
    radiation,
    hunger,
    thirst,
  };
}

export function areFactionsHostile(a: FactionId, b: FactionId): boolean {
  if (a === b) return false;
  return FACTIONS[a].hostileTo.includes(b) || FACTIONS[b].hostileTo.includes(a);
}

export function computeDetectorBeepHz(distance: number, maxRange: number): number {
  if (distance >= maxRange) return 0;
  const p = 1 - clamp(distance / maxRange, 0, 1);
  return 1 + p * 7;
}

export function mergeSettings(raw: unknown): GameSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<GameSettings>;
  if (!obj.graphics || !obj.controls || !obj.gameplay || !obj.audio) return null;
  return {
    graphics: {
      particles: obj.graphics.particles === 'low' || obj.graphics.particles === 'high' ? obj.graphics.particles : 'medium',
      lighting: obj.graphics.lighting === 'eco' || obj.graphics.lighting === 'max' ? obj.graphics.lighting : 'standard',
      crt: Boolean(obj.graphics.crt),
      fpsLimit: obj.graphics.fpsLimit === 30 ? 30 : 60,
    },
    controls: {
      layout: obj.controls.layout === 'auto_aim' ? 'auto_aim' : 'dual_stick',
      hudScale: clamp(Number(obj.controls.hudScale) || 100, 50, 150),
      hudOpacity: clamp(Number(obj.controls.hudOpacity) || 90, 30, 100),
      vibration: Boolean(obj.controls.vibration),
      customLayout:
        obj.controls.customLayout && typeof obj.controls.customLayout === 'object'
          ? (sanitizeCustomLayout(obj.controls.customLayout) ?? undefined)
          : undefined,
    },
    gameplay: {
      difficulty:
        obj.gameplay.difficulty === 'novice' ||
        obj.gameplay.difficulty === 'veteran' ||
        obj.gameplay.difficulty === 'master'
          ? obj.gameplay.difficulty
          : 'stalker',
      needsRate:
        obj.gameplay.needsRate === 'slow' || obj.gameplay.needsRate === 'hardcore'
          ? obj.gameplay.needsRate
          : 'normal',
      ironman: Boolean(obj.gameplay.ironman),
      autoLoot: Boolean(obj.gameplay.autoLoot),
    },
    audio: {
      masterVolume: clamp(Number(obj.audio.masterVolume ?? 70), 0, 100),
      sfxVolume: clamp(Number(obj.audio.sfxVolume ?? 80), 0, 100),
      ambientVolume: clamp(Number(obj.audio.ambientVolume ?? 65), 0, 100),
      radioVolume: clamp(Number(obj.audio.radioVolume ?? 50), 0, 100),
    },
  };
}

function sanitizeCustomLayout(raw: Record<string, unknown>): Record<HUDElementId, HUDElementLayout> | null {
  const ids: HUDElementId[] = [
    'move_stick',
    'aim_stick',
    'btn_action',
    'btn_med',
    'btn_reload',
    'btn_swap',
    'btn_crouch',
    'btn_bolt',
    'btn_detector',
    'btn_flash',
  ];
  const out = {} as Record<HUDElementId, HUDElementLayout>;
  for (const id of ids) {
    const entry = raw[id] as Partial<HUDElementLayout> | undefined;
    if (!entry || typeof entry.offsetX !== 'number' || typeof entry.offsetY !== 'number') {
      return null;
    }
    out[id] = {
      id,
      anchor: entry.anchor === 'bottom-left' ? 'bottom-left' : 'bottom-right',
      offsetX: clamp(entry.offsetX, 24, 520),
      offsetY: clamp(entry.offsetY, 24, 420),
      scale: clamp(Number(entry.scale ?? 1), 0.7, 1.4),
      opacity: clamp(Number(entry.opacity ?? 1), 0.3, 1.0),
    };
  }
  return out;
}

export function validateSaveData(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<SaveData>;
  if (d.version !== 1 || !d.worldState || !d.player || !Array.isArray(d.quests)) return null;
  if (typeof d.player.x !== 'number' || typeof d.player.y !== 'number') return null;
  return d as SaveData;
}

export function nextRadioMode(current: RadioMode): RadioMode {
  if (current === 'mix') return 'guitar';
  if (current === 'guitar') return 'static';
  return 'mix';
}

export function createDispatchBoardContracts(
  boardId: string,
  biome: BiomeId,
  seed: number
): QuestDef[] {
  let s = (seed ^ hashString(boardId)) >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const bountyMutants = [
    {
      title: 'Відстріл зграї біля периметра',
      desc: 'Знищіть 3 мутантів, що тривожать каравани сталкерів.',
      count: 3,
      reward: 1350,
      giver: '«Долг»',
    },
    {
      title: 'Полювання на снорків',
      desc: 'Зачистіть 4 мутантів у найближчому небезпечному секторі.',
      count: 4,
      reward: 1850,
      giver: 'Бармен',
    },
    {
      title: 'Контракт: Охорона табору',
      desc: 'Ліквідуйте 2 мутантів неподалік від стежки до Бара.',
      count: 2,
      reward: 980,
      giver: 'Сидорович',
    },
  ];

  const bountyEnemies = [
    {
      title: 'Замовлення: Рекетири на трасі',
      desc: 'Ліквідуйте 2 ворожих бійців (бандитів, найманців або фанатиків).',
      count: 2,
      reward: 1650,
      giver: '«Долг»',
    },
    {
      title: 'Зачистка засідки найманців',
      desc: 'Знищіть 3 озброєних супротивників у Зоні.',
      count: 3,
      reward: 2450,
      giver: 'Бармен',
    },
    {
      title: 'Контракт: Тиха ліквідація',
      desc: 'Нейтралізуйте 2 ворожих сталкерів, що грабують новачків.',
      count: 2,
      reward: 1780,
      giver: '«Одиночки»',
    },
  ];

  const artifactMissions = [
    {
      title: 'Замовлення вчених: Артефакт',
      desc: 'Увімкніть детектор (F) біля аномалій та дістаньте 1 артефакт.',
      count: 1,
      reward: 1900,
      giver: 'Проф. Сахаров',
    },
    {
      title: 'Рідкісний зразок для колекції',
      desc: 'Знайдіть та підберіть 2 артефакти в аномальних зонах.',
      count: 2,
      reward: 3400,
      giver: 'Сидорович',
    },
    {
      title: 'Перевірка аномального поля',
      desc: 'Вилучіть 1 свіжий артефакт після викиду або біля «Електри».',
      count: 1,
      reward: 2100,
      giver: 'Бармен',
    },
  ];

  const docsMissions = [
    {
      title: 'Зниклі нотатки розвідки',
      desc: 'Обшукайте укріплені схованки та знайдіть дані лабораторії X.',
      count: 1,
      reward: 2800,
      giver: '«Іскра»',
    },
    {
      title: 'Секретний архів експедиції',
      desc: 'Отримайте 1 флешку з даними лабораторії у високорівневих будівлях.',
      count: 1,
      reward: 3000,
      giver: 'Проф. Сахаров',
    },
  ];

  const bonusByBiome: Record<BiomeId, number> = {
    swamp: 0,
    cordon: 0,
    garbage: 150,
    bar: 250,
    yantar: 450,
    zaton: 400,
    pripyat: 650,
    cnpp: 900,
  };
  const bBonus = bonusByBiome[biome] ?? 0;

  const mPick = bountyMutants[Math.floor(rnd() * bountyMutants.length)];
  const ePick = bountyEnemies[Math.floor(rnd() * bountyEnemies.length)];
  const aPick = artifactMissions[Math.floor(rnd() * artifactMissions.length)];
  const dPick = docsMissions[Math.floor(rnd() * docsMissions.length)];

  return [
    {
      id: `board_${boardId}_${seed}_mut`,
      act: 0,
      title: mPick.title,
      description: mPick.desc,
      targetType: 'kill_mutants',
      targetCount: mPick.count,
      progress: 0,
      rewardMoney: mPick.reward + bBonus,
      rewardItems: [{ id: 'ammo_12x70', qty: 16 }, { id: 'bandage', qty: 2 }],
      completed: false,
      claimed: false,
      isMain: false,
      boardId,
      giver: mPick.giver,
    },
    {
      id: `board_${boardId}_${seed}_enm`,
      act: 0,
      title: ePick.title,
      description: ePick.desc,
      targetType: 'kill_enemies',
      targetCount: ePick.count,
      progress: 0,
      rewardMoney: ePick.reward + bBonus,
      rewardItems: [{ id: 'ammo_545', qty: 40 }, { id: 'medkit', qty: 1 }],
      completed: false,
      claimed: false,
      isMain: false,
      boardId,
      giver: ePick.giver,
    },
    {
      id: `board_${boardId}_${seed}_art`,
      act: 0,
      title: aPick.title,
      description: aPick.desc,
      targetType: 'find_artifact',
      targetCount: aPick.count,
      progress: 0,
      rewardMoney: aPick.reward + bBonus,
      rewardItems: [{ id: 'antirad', qty: 2 }, { id: 'repair_kit', qty: 1 }],
      completed: false,
      claimed: false,
      isMain: false,
      boardId,
      giver: aPick.giver,
    },
    {
      id: `board_${boardId}_${seed}_doc`,
      act: 0,
      title: dPick.title,
      description: dPick.desc,
      targetType: 'find_docs',
      targetCount: dPick.count,
      progress: 0,
      rewardMoney: dPick.reward + bBonus,
      rewardItems: [{ id: 'ammo_ap', qty: 20 }, { id: 'medkit', qty: 2 }],
      completed: false,
      claimed: false,
      isMain: false,
      boardId,
      giver: dPick.giver,
    },
  ];
}

export function getDailyDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDailyWildTerritoryBounties(dateKey: string = getDailyDateKey()): QuestDef[] {
  const pool: {
    creature: MutantType;
    title: string;
    desc: string;
    count: number;
    reward: number;
    items: { id: QuestDef['rewardItems'][number]['id']; qty: number }[];
  }[] = [
    {
      creature: 'blind_dog',
      title: 'ЩОДЕННО: Зграя сліпих псів',
      desc: 'Дика територія: ліквідуйте 4 сліпих псів, що відрізали шлях до лабораторії.',
      count: 4,
      reward: 1950,
      items: [{ id: 'ammo_12x70', qty: 20 }, { id: 'bandage', qty: 3 }],
    },
    {
      creature: 'snork',
      title: 'ЩОДЕННО: Засідка снорків',
      desc: 'Дика територія: вполюйте 3 снорків у руїнах біля північного проходу.',
      count: 3,
      reward: 2550,
      items: [{ id: 'ammo_545', qty: 45 }, { id: 'medkit', qty: 2 }],
    },
    {
      creature: 'bloodsucker',
      title: 'ЩОДЕННО: Нічний кровосос',
      desc: 'Дика територія: вистежте та знищіть 2 кровососів, що нападають у темряві.',
      count: 2,
      reward: 3600,
      items: [{ id: 'ammo_ap', qty: 24 }, { id: 'antirad', qty: 2 }],
    },
    {
      creature: 'unknown_entity',
      title: 'ЩОДЕННО: Аномальна тінь',
      desc: 'Дика територія: ліквідуйте 1 невідому істоту, помічену біля розломів.',
      count: 1,
      reward: 4800,
      items: [{ id: 'ammo_9x39', qty: 25 }, { id: 'medkit', qty: 2 }],
    },
  ];

  const seed = hashString(`daily_wild_${dateKey}`);
  const firstIdx = seed % pool.length;
  const secondIdx = (firstIdx + 1 + ((seed >>> 4) % (pool.length - 1))) % pool.length;
  const picks = [pool[firstIdx], pool[secondIdx]];

  return picks.map((p, idx) => ({
    id: `daily_wild_${dateKey}_${p.creature}_${idx}`,
    act: 0,
    title: p.title,
    description: p.desc,
    targetType: 'kill_mutants',
    targetCreature: p.creature,
    targetZoneLabel: 'Дика територія',
    targetCount: p.count,
    progress: 0,
    rewardMoney: p.reward,
    rewardItems: p.items,
    completed: false,
    claimed: false,
    isMain: false,
    boardId: 'bar_100',
    giver: 'Бармен (Щодня)',
    isDaily: true,
    dailyDateKey: dateKey,
  }));
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
