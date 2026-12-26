import {
  TILE_SIZE,
  WORLD_TILES_H,
  WORLD_TILES_W,
  getBiomeAtPixel,
} from './config';
import {
  Anomaly,
  AnomalyType,
  ArtifactId,
  ArtifactWorld,
  BiomeId,
  Building,
  BushProp,
  Campfire,
  Container,
  ContainerType,
  FactionId,
  FloorDecal,
  Furniture,
  FurnitureType,
  GroundProp,
  GroundPropType,
  InventoryItem,
  Mutant,
  MutantType,
  NPC,
  Rect,
  TileType,
  TreeProp,
  WeaponId,
} from './types';

export interface GeneratedWorld {
  tiles: TileType[];
  biomeGrid: BiomeId[];
  buildings: Building[];
  campfires: Campfire[];
  trees: TreeProp[];
  bushes: BushProp[];
  groundProps: GroundProp[];
  anomalies: Anomaly[];
  artifacts: ArtifactWorld[];
  npcs: NPC[];
  mutants: Mutant[];
  spawnPoints: Record<BiomeId, { x: number; y: number }>;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface BuildingSpec {
  id: string;
  name: string;
  type: Building['type'];
  biome: BiomeId;
  tx: number;
  ty: number;
  tw: number;
  th: number;
  wallStyle: Building['wallStyle'];
  roofStyle: Building['roofStyle'];
  floorType: Building['floorType'];
  doorSide: 'south' | 'north' | 'east' | 'west';
  tier: 'low' | 'mid' | 'high';
}

function makeLoot(tier: 'low' | 'mid' | 'high', rnd: () => number): { items: InventoryItem[]; money: number } {
  const items: InventoryItem[] = [];
  if (tier === 'low') {
    items.push({ id: rnd() > 0.4 ? 'ammo_9x18' : 'ammo_12x70', qty: 8 + Math.floor(rnd() * 14) });
    if (rnd() > 0.3) items.push({ id: 'bandage', qty: 1 + Math.floor(rnd() * 2) });
    if (rnd() > 0.45) items.push({ id: 'canned_food', qty: 1 });
    if (rnd() > 0.55) items.push({ id: 'water', qty: 1 });
    if (rnd() > 0.65) items.push({ id: 'medkit', qty: 1 });
    return { items, money: 120 + Math.floor(rnd() * 240) };
  }
  if (tier === 'mid') {
    items.push({ id: rnd() > 0.35 ? 'ammo_545' : 'ammo_12x70', qty: 18 + Math.floor(rnd() * 24) });
    items.push({ id: 'medkit', qty: 1 + Math.floor(rnd() * 2) });
    if (rnd() > 0.4) items.push({ id: 'antirad', qty: 1 + Math.floor(rnd() * 2) });
    if (rnd() > 0.55) items.push({ id: 'repair_kit', qty: 1 });
    if (rnd() > 0.5) items.push({ id: 'ammo_ap', qty: 15 });
    return { items, money: 340 + Math.floor(rnd() * 480) };
  }
  items.push({ id: 'ammo_9x39', qty: 12 + Math.floor(rnd() * 16) });
  items.push({ id: 'ammo_ap', qty: 20 + Math.floor(rnd() * 20) });
  items.push({ id: 'medkit', qty: 2 });
  items.push({ id: 'antirad', qty: 2 });
  if (rnd() > 0.4) items.push({ id: 'repair_kit', qty: 1 });
  if (rnd() > 0.55) items.push({ id: 'intel_docs', qty: 1 });
  return { items, money: 750 + Math.floor(rnd() * 900) };
}

function createBuilding(spec: BuildingSpec, rnd: () => number): Building {
  const x = spec.tx * TILE_SIZE;
  const y = spec.ty * TILE_SIZE;
  const w = spec.tw * TILE_SIZE;
  const h = spec.th * TILE_SIZE;
  const thick = 12;
  const doorW = 46;
  const walls: Rect[] = [];
  const doors: Building['doors'] = [];
  const windows: Building['windows'] = [];

  const addHorizontalWall = (wy: number, hasDoor: boolean, isSouth: boolean) => {
    if (!hasDoor) {
      walls.push({ x, y: wy, w, h: thick });
      if (w >= 140) {
        windows.push({ x: x + w * 0.28, y: wy, horizontal: true, lit: isSouth && rnd() > 0.4 });
        windows.push({ x: x + w * 0.72, y: wy, horizontal: true, lit: isSouth && rnd() > 0.55 });
      }
      return;
    }
    const doorX = x + Math.floor((w - doorW) / 2);
    walls.push({ x, y: wy, w: doorX - x, h: thick });
    walls.push({ x: doorX + doorW, y: wy, w: x + w - (doorX + doorW), h: thick });
    doors.push({
      id: `${spec.id}_door`,
      x: doorX,
      y: wy,
      w: doorW,
      h: thick,
      open: false,
      openProgress: 0,
      locked: false,
      horizontal: true,
    });
    if (doorX - x > 44) {
      windows.push({ x: x + (doorX - x) / 2, y: wy, horizontal: true, lit: rnd() > 0.35 });
    }
  };

  const addVerticalWall = (wx: number, hasDoor: boolean) => {
    if (!hasDoor) {
      walls.push({ x: wx, y: y + thick, w: thick, h: h - thick * 2 });
      return;
    }
    const doorY = y + Math.floor((h - doorW) / 2);
    walls.push({ x: wx, y: y + thick, w: thick, h: doorY - (y + thick) });
    walls.push({ x: wx, y: doorY + doorW, w: thick, h: y + h - thick - (doorY + doorW) });
    doors.push({
      id: `${spec.id}_door`,
      x: wx,
      y: doorY,
      w: thick,
      h: doorW,
      open: false,
      openProgress: 0,
      locked: false,
      horizontal: false,
    });
  };

  addHorizontalWall(y, spec.doorSide === 'north', false);
  addHorizontalWall(y + h - thick, spec.doorSide === 'south', true);
  addVerticalWall(x, spec.doorSide === 'west');
  addVerticalWall(x + w - thick, spec.doorSide === 'east');

  // Interior furniture placed cleanly against walls (never blocking door path)
  const furniture: Furniture[] = [];
  const fTypes: FurnitureType[] =
    spec.type === 'bunker' || spec.type === 'lab'
      ? ['terminal', 'shelf', 'locker', 'wall_medkit', 'table']
      : spec.type === 'bar'
      ? ['table', 'barrel_blue', 'shelf', 'stove', 'wall_medkit']
      : spec.type === 'hangar' || spec.type === 'garage'
      ? ['barrel_red', 'barrel_blue', 'shelf', 'locker']
      : ['table', 'bed', 'stove', 'shelf', 'wall_medkit'];

  furniture.push({ type: fTypes[0], x: x + 18, y: y + 18, w: 28, h: 28, solid: true });
  furniture.push({ type: fTypes[1], x: x + w - 46, y: y + 18, w: 28, h: 28, solid: true });
  if (spec.tw >= 6 && spec.th >= 5) {
    furniture.push({
      type: fTypes[2],
      x: x + 18,
      y: y + h - 46,
      w: 28,
      h: 28,
      solid: spec.doorSide !== 'west',
    });
  }
  if (fTypes[3] === 'wall_medkit') {
    furniture.push({
      type: 'wall_medkit',
      x: x + w - 34,
      y: y + Math.floor(h / 2) - 12,
      w: 22,
      h: 22,
      solid: false,
    });
  }
  if (spec.type === 'bar' || spec.type === 'bunker') {
    // Side-quest dispatch board mounted clearly inside Bar & Bunker near the entrance area
    const boardX =
      spec.doorSide === 'north'
        ? x + Math.floor(w / 2) - 16
        : x + Math.floor(w / 2) - 16;
    const boardY =
      spec.doorSide === 'north'
        ? y + h - 42
        : y + 14;
    furniture.push({
      type: 'quest_board',
      x: boardX,
      y: boardY,
      w: 32,
      h: 26,
      solid: false,
    });
  }

  // Interior environmental decals (worn rug, doorway mud/soot, floor cables/pipes)
  const decals: FloorDecal[] = [];
  if (spec.type === 'hut' || spec.type === 'bar' || spec.type === 'apartment') {
    decals.push({
      type: 'rug',
      x: x + Math.floor(w / 2) - 34,
      y: y + Math.floor(h / 2) - 22,
      w: 68,
      h: 44,
      color: spec.type === 'bar' ? '#5e2c26' : '#573f33',
    });
  } else {
    decals.push({
      type: 'pipe',
      x: x + 14,
      y: y + h - 22,
      w: w - 28,
      h: 5,
      color: '#4f5754',
    });
    decals.push({
      type: 'cable',
      x: x + 28,
      y: y + 26,
      w: 44,
      h: 2,
      color: '#1b1d1b',
    });
  }
  // Doorway mud scuff & soot
  const mudX =
    spec.doorSide === 'west'
      ? x + 14
      : spec.doorSide === 'east'
      ? x + w - 38
      : x + w / 2 - 16;
  const mudY =
    spec.doorSide === 'north'
      ? y + 14
      : spec.doorSide === 'south'
      ? y + h - 34
      : y + h / 2 - 12;
  decals.push({ type: 'mud', x: mudX, y: mudY, w: 32, h: 18, color: 'rgba(26, 20, 14, 0.36)' });

  // 1-4 lootable containers inside every building, safely away from walls/furniture
  const count = Math.min(4, Math.max(1, Math.floor((spec.tw * spec.th) / 14)));
  const containers: Container[] = [];
  const cTypes: ContainerType[] =
    spec.tier === 'high'
      ? ['safe', 'crate_army', 'med_box']
      : spec.tier === 'mid'
      ? ['crate_army', 'crate_wood', 'med_box', 'safe']
      : ['crate_wood', 'med_box', 'crate_army'];

  const spots = [
    { cx: x + w - 42, cy: y + h - 42 },
    { cx: x + Math.floor(w / 2) + 34, cy: y + 32 },
    { cx: x + Math.floor(w / 2) - 42, cy: y + 32 },
    { cx: x + 36, cy: y + Math.floor(h / 2) },
  ];

  for (let i = 0; i < count; i++) {
    const sp = spots[i % spots.length];
    const loot = makeLoot(spec.tier, rnd);
    containers.push({
      id: `${spec.id}_c${i}`,
      type: cTypes[i % cTypes.length],
      x: sp.cx,
      y: sp.cy,
      looted: false,
      items: loot.items,
      money: loot.money,
    });
  }

  return {
    id: spec.id,
    name: spec.name,
    type: spec.type,
    biome: spec.biome,
    x,
    y,
    w,
    h,
    wallStyle: spec.wallStyle,
    roofStyle: spec.roofStyle,
    floorType: spec.floorType,
    roofAlpha: 1,
    targetRoofAlpha: 1,
    isShelter: true,
    walls,
    doors,
    furniture,
    containers,
    decals,
    windows,
  };
}

export function generateWorld(): GeneratedWorld {
  const rnd = seededRand(20260426);
  const total = WORLD_TILES_W * WORLD_TILES_H;
  const tiles = new Array<TileType>(total);
  const biomeGrid = new Array<BiomeId>(total);

  // Fill organic biome base variations (no grid look)
  for (let ty = 0; ty < WORLD_TILES_H; ty++) {
    for (let tx = 0; tx < WORLD_TILES_W; tx++) {
      const idx = ty * WORLD_TILES_W + tx;
      const b = getBiomeAtPixel(tx * TILE_SIZE + 16, ty * TILE_SIZE + 16);
      biomeGrid[idx] = b.id;
      const r = rnd();
      if (b.id === 'bar' || b.id === 'pripyat' || b.id === 'cnpp') {
        if (r < 0.42) tiles[idx] = (`concrete_${Math.floor(rnd() * 3)}` as TileType);
        else tiles[idx] = (`grass_${Math.floor(rnd() * 5)}` as TileType);
      } else {
        tiles[idx] = (`grass_${Math.floor(rnd() * 5)}` as TileType);
      }
    }
  }

  const paintRect = (tx: number, ty: number, tw: number, th: number, family: 'water' | 'reed' | 'rail_h' | 'asphalt' | 'asphalt_line' | 'dirt' | 'concrete' | TileType) => {
    for (let y = ty; y < ty + th; y++) {
      if (y < 0 || y >= WORLD_TILES_H) continue;
      for (let x = tx; x < tx + tw; x++) {
        if (x < 0 || x >= WORLD_TILES_W) continue;
        const idx = y * WORLD_TILES_W + x;
        if (family === 'asphalt') tiles[idx] = `asphalt_${Math.floor(rnd() * 4)}` as TileType;
        else if (family === 'dirt') tiles[idx] = `dirt_${Math.floor(rnd() * 4)}` as TileType;
        else if (family === 'concrete') tiles[idx] = `concrete_${Math.floor(rnd() * 3)}` as TileType;
        else tiles[idx] = family as TileType;
      }
    }
  };

  // Swamp waters & reeds
  paintRect(2, 42, 7, 8, 'water');
  paintRect(2, 41, 7, 1, 'reed');
  paintRect(16, 52, 8, 7, 'water');
  paintRect(16, 51, 8, 1, 'reed');

  // Yantar radioactive lake
  paintRect(4, 21, 9, 6, 'water');
  paintRect(4, 20, 9, 1, 'reed');

  // Zaton canal
  paintRect(82, 49, 11, 5, 'water');
  paintRect(82, 48, 11, 1, 'reed');

  // Railway
  paintRect(28, 39, 68, 1, 'rail_h');

  // Main connecting road network
  paintRect(44, 10, 3, 50, 'asphalt');
  paintRect(45, 10, 1, 50, 'asphalt_line');
  paintRect(12, 49, 66, 2, 'dirt');
  paintRect(45, 29, 34, 2, 'asphalt');
  paintRect(45, 30, 34, 1, 'asphalt_line');
  paintRect(14, 29, 32, 2, 'dirt');
  paintRect(74, 8, 2, 42, 'asphalt');
  paintRect(75, 8, 1, 42, 'asphalt_line');
  paintRect(26, 10, 52, 2, 'asphalt');

  // Courtyards
  paintRect(33, 47, 12, 7, 'dirt');
  paintRect(63, 27, 14, 8, 'concrete');
  paintRect(68, 4, 14, 10, 'concrete');
  paintRect(14, 31, 8, 6, 'concrete');

  const buildingSpecs: BuildingSpec[] = [
    { id: 'swamp_hq', name: 'Штаб «Чистого Неба»', type: 'hut', biome: 'swamp', tx: 11, ty: 43, tw: 8, th: 5, wallStyle: 'wood', roofStyle: 'green_metal', floorType: 'floor_wood', doorSide: 'south', tier: 'low' },
    { id: 'swamp_trailer', name: 'Вагончик розвідників', type: 'trailer', biome: 'swamp', tx: 21, ty: 43, tw: 5, th: 4, wallStyle: 'rust', roofStyle: 'rust', floorType: 'floor_wood', doorSide: 'south', tier: 'low' },
    { id: 'sidor_bunker', name: 'Бункер Сидоровича', type: 'bunker', biome: 'cordon', tx: 30, ty: 53, tw: 7, th: 5, wallStyle: 'bunker', roofStyle: 'green_metal', floorType: 'floor_bunker', doorSide: 'east', tier: 'mid' },
    { id: 'cordon_hut_1', name: 'Хата новачків №1', type: 'hut', biome: 'cordon', tx: 33, ty: 42, tw: 6, th: 5, wallStyle: 'wood', roofStyle: 'slate', floorType: 'floor_wood', doorSide: 'south', tier: 'low' },
    { id: 'cordon_hut_2', name: 'Хата новачків №2', type: 'hut', biome: 'cordon', tx: 48, ty: 43, tw: 6, th: 5, wallStyle: 'brick', roofStyle: 'slate', floorType: 'floor_wood', doorSide: 'south', tier: 'low' },
    { id: 'cordon_atp', name: 'Гараж АТП', type: 'garage', biome: 'cordon', tx: 52, ty: 54, tw: 8, th: 6, wallStyle: 'brick', roofStyle: 'rust', floorType: 'floor_bunker', doorSide: 'north', tier: 'mid' },
    { id: 'cordon_kpp', name: 'КПП біля залізниці', type: 'checkpoint', biome: 'cordon', tx: 38, ty: 33, tw: 5, th: 4, wallStyle: 'panel', roofStyle: 'tar', floorType: 'floor_tile', doorSide: 'south', tier: 'low' },
    { id: 'garbage_hangar', name: 'Ангар на Смітнику', type: 'hangar', biome: 'garbage', tx: 33, ty: 21, tw: 9, th: 6, wallStyle: 'rust', roofStyle: 'rust', floorType: 'floor_bunker', doorSide: 'south', tier: 'mid' },
    { id: 'garbage_shed', name: 'Стоянка техніки', type: 'garage', biome: 'garbage', tx: 50, ty: 21, tw: 7, th: 5, wallStyle: 'rust', roofStyle: 'slate', floorType: 'floor_bunker', doorSide: 'south', tier: 'mid' },
    { id: 'bar_100', name: 'Бар «100 Рентген»', type: 'bar', biome: 'bar', tx: 62, ty: 24, tw: 10, th: 5, wallStyle: 'brick', roofStyle: 'tar', floorType: 'floor_tile', doorSide: 'south', tier: 'mid' },
    { id: 'bar_duty_post', name: 'Блокпост «Долгу»', type: 'checkpoint', biome: 'bar', tx: 79, ty: 29, tw: 6, th: 5, wallStyle: 'panel', roofStyle: 'green_metal', floorType: 'floor_bunker', doorSide: 'west', tier: 'mid' },
    { id: 'yantar_bunker', name: 'Бункер вчених', type: 'bunker', biome: 'yantar', tx: 15, ty: 22, tw: 8, th: 5, wallStyle: 'bunker', roofStyle: 'green_metal', floorType: 'floor_bunker', doorSide: 'south', tier: 'high' },
    { id: 'yantar_lab', name: 'Вхід до лабораторії X-16', type: 'lab', biome: 'yantar', tx: 4, ty: 31, tw: 7, th: 5, wallStyle: 'panel', roofStyle: 'tar', floorType: 'floor_tile', doorSide: 'east', tier: 'high' },
    { id: 'zaton_skadovsk', name: '«Скадовськ» (Укриття)', type: 'hangar', biome: 'zaton', tx: 68, ty: 43, tw: 10, th: 6, wallStyle: 'rust', roofStyle: 'rust', floorType: 'floor_wood', doorSide: 'west', tier: 'mid' },
    { id: 'jupiter_yanov', name: 'Станція «Янів»', type: 'bar', biome: 'zaton', tx: 67, ty: 53, tw: 9, th: 5, wallStyle: 'brick', roofStyle: 'slate', floorType: 'floor_tile', doorSide: 'north', tier: 'high' },
    { id: 'pripyat_energetic', name: 'ПК «Енергетик»', type: 'apartment', biome: 'pripyat', tx: 8, ty: 5, tw: 10, th: 7, wallStyle: 'panel', roofStyle: 'tar', floorType: 'floor_tile', doorSide: 'south', tier: 'high' },
    { id: 'pripyat_apt_2', name: 'Готель «Полісся»', type: 'apartment', biome: 'pripyat', tx: 27, ty: 3, tw: 10, th: 6, wallStyle: 'panel', roofStyle: 'slate', floorType: 'floor_tile', doorSide: 'south', tier: 'high' },
    { id: 'pripyat_restaurant', name: 'Ресторан «Прип\'ять»', type: 'apartment', biome: 'pripyat', tx: 46, ty: 4, tw: 9, th: 6, wallStyle: 'brick', roofStyle: 'tar', floorType: 'floor_tile', doorSide: 'south', tier: 'high' },
    { id: 'pripyat_panel_4', name: 'Житловий дім №4', type: 'apartment', biome: 'pripyat', tx: 20, ty: 10, tw: 5, th: 5, wallStyle: 'panel', roofStyle: 'slate', floorType: 'floor_tile', doorSide: 'east', tier: 'mid' },
    { id: 'cnpp_sarcophagus', name: 'Саркофаг (4-й енергоблок)', type: 'lab', biome: 'cnpp', tx: 69, ty: 3, tw: 11, th: 6, wallStyle: 'bunker', roofStyle: 'tar', floorType: 'floor_bunker', doorSide: 'south', tier: 'high' },
    { id: 'cnpp_labx', name: 'Лабораторія X-8', type: 'bunker', biome: 'cnpp', tx: 84, ty: 13, tw: 7, th: 5, wallStyle: 'bunker', roofStyle: 'green_metal', floorType: 'floor_bunker', doorSide: 'west', tier: 'high' },
  ];

  const buildings = buildingSpecs.map((spec) => createBuilding(spec, rnd));

  for (const b of buildings) {
    paintRect(
      Math.floor(b.x / TILE_SIZE),
      Math.floor(b.y / TILE_SIZE),
      Math.floor(b.w / TILE_SIZE),
      Math.floor(b.h / TILE_SIZE),
      b.floorType
    );
  }

  const isInsideAnyBuilding = (px: number, py: number, pad = 20): boolean =>
    buildings.some((b) => px > b.x - pad && px < b.x + b.w + pad && py > b.y - pad && py < b.y + b.h + pad);

  const campfires: Campfire[] = [
    { id: 'cf_cordon', x: 40 * TILE_SIZE, y: 50 * TILE_SIZE, biome: 'cordon', phase: 0, hasGuitar: true },
    { id: 'cf_swamp', x: 16 * TILE_SIZE, y: 50 * TILE_SIZE, biome: 'swamp', phase: 1.2, hasGuitar: true },
    { id: 'cf_bar', x: 67 * TILE_SIZE, y: 31 * TILE_SIZE, biome: 'bar', phase: 2.4, hasGuitar: true },
    { id: 'cf_zaton', x: 65 * TILE_SIZE, y: 46 * TILE_SIZE, biome: 'zaton', phase: 0.7, hasGuitar: true },
    { id: 'cf_garbage', x: 41 * TILE_SIZE, y: 29 * TILE_SIZE, biome: 'garbage', phase: 3.1, hasGuitar: false },
  ];

  const isRoadOrWater = (t: TileType) =>
    t.startsWith('asphalt') || t.startsWith('dirt') || t.startsWith('concrete') || t === 'water' || t === 'rail_h' || t === 'rail_v';

  // Trees (audited: never inside buildings, roads, water, or campfires, never overlapping each other)
  const trees: TreeProp[] = [];
  for (let i = 0; i < 320 && trees.length < 235; i++) {
    const px = (2 + rnd() * (WORLD_TILES_W - 4)) * TILE_SIZE;
    const py = (2 + rnd() * (WORLD_TILES_H - 4)) * TILE_SIZE;
    const tx = Math.floor(px / TILE_SIZE);
    const ty = Math.floor(py / TILE_SIZE);
    if (isRoadOrWater(tiles[ty * WORLD_TILES_W + tx])) continue;
    if (isInsideAnyBuilding(px, py, 38)) continue;
    if (campfires.some((cf) => Math.hypot(px - cf.x, py - cf.y) < 115)) continue;
    if (trees.some((t) => Math.hypot(px - t.x, py - t.y) < 34)) continue;
    const biome = getBiomeAtPixel(px, py).id;
    const variant: 0 | 1 | 2 = biome === 'yantar' ? 1 : biome === 'pripyat' || biome === 'cnpp' || biome === 'garbage' ? 2 : 0;
    trees.push({ x: px, y: py, variant, radius: 9, biome });
  }

  // Swaying bushes near edges & fields
  const bushes: BushProp[] = [];
  for (let i = 0; i < 240 && bushes.length < 150; i++) {
    const px = (2 + rnd() * (WORLD_TILES_W - 4)) * TILE_SIZE;
    const py = (2 + rnd() * (WORLD_TILES_H - 4)) * TILE_SIZE;
    const tx = Math.floor(px / TILE_SIZE);
    const ty = Math.floor(py / TILE_SIZE);
    if (isRoadOrWater(tiles[ty * WORLD_TILES_W + tx])) continue;
    if (isInsideAnyBuilding(px, py, 24)) continue;
    if (campfires.some((cf) => Math.hypot(px - cf.x, py - cf.y) < 80)) continue;
    const biome = getBiomeAtPixel(px, py).id;
    const variant: 0 | 1 | 2 = biome === 'yantar' ? 1 : biome === 'pripyat' || biome === 'cnpp' ? 2 : 0;
    bushes.push({ x: px, y: py, variant, phase: rnd() * Math.PI * 2 });
  }

  // Decorative non-colliding ground props (bricks, cans, fallen leaves, puddles, bones, branches, tire tracks)
  const groundProps: GroundProp[] = [];
  const propTypes: GroundPropType[] = ['brick', 'can', 'leaf', 'puddle', 'bones', 'branch', 'tire_track'];
  for (let i = 0; i < 360 && groundProps.length < 240; i++) {
    const px = (2 + rnd() * (WORLD_TILES_W - 4)) * TILE_SIZE;
    const py = (2 + rnd() * (WORLD_TILES_H - 4)) * TILE_SIZE;
    const tx = Math.floor(px / TILE_SIZE);
    const ty = Math.floor(py / TILE_SIZE);
    const t = tiles[ty * WORLD_TILES_W + tx];
    if (t === 'water' || isInsideAnyBuilding(px, py, 8)) continue;
    let type = propTypes[Math.floor(rnd() * propTypes.length)];
    if (t.startsWith('asphalt')) {
      type = rnd() > 0.4 ? 'puddle' : rnd() > 0.5 ? 'tire_track' : 'can';
    }
    const tint =
      type === 'brick'
        ? '#7d3e2d'
        : type === 'can'
        ? '#8f897e'
        : type === 'leaf'
        ? rnd() > 0.5 ? '#8f4d1e' : '#6e5225'
        : type === 'bones'
        ? '#cfc9b8'
        : type === 'branch'
        ? '#453220'
        : '#324852';
    groundProps.push({
      type,
      x: px,
      y: py,
      size: type === 'puddle' ? 12 + rnd() * 14 : 4 + rnd() * 5,
      rot: rnd() * Math.PI * 2,
      tint,
    });
  }

  // Extra dense street clutter along Pripyat Central Plaza & Energetic steps
  for (let i = 0; i < 65; i++) {
    const px = (6 + rnd() * 52) * TILE_SIZE;
    const py = (3 + rnd() * 14) * TILE_SIZE;
    if (isInsideAnyBuilding(px, py, 6)) continue;
    const pTypes: GroundPropType[] = ['brick', 'can', 'puddle', 'tire_track', 'branch', 'leaf', 'bones'];
    const type = pTypes[Math.floor(rnd() * pTypes.length)];
    groundProps.push({
      type,
      x: px,
      y: py,
      size: type === 'puddle' ? 14 + rnd() * 12 : 4 + rnd() * 5,
      rot: rnd() * Math.PI * 2,
      tint:
        type === 'brick' ? '#7d3e2d' : type === 'can' ? '#9a9486' : type === 'leaf' ? '#6d5730' : type === 'bones' ? '#cfc9b8' : '#2d4048',
    });
  }

  // Anomalies (audited to avoid inside buildings!)
  const anomalies: Anomaly[] = [];
  const anomTypes: AnomalyType[] = ['electro', 'burner', 'vortex', 'fruit_punch'];
  const anomSpots: { biome: BiomeId; tx: number; ty: number; type?: AnomalyType }[] = [
    { biome: 'cordon', tx: 49.5, ty: 52.8, type: 'electro' },
    { biome: 'cordon', tx: 55, ty: 44 },
    { biome: 'cordon', tx: 35, ty: 38 },
    { biome: 'cordon', tx: 42, ty: 43, type: 'vortex' },
    { biome: 'swamp', tx: 10, ty: 54, type: 'fruit_punch' },
    { biome: 'swamp', tx: 22, ty: 56 },
    { biome: 'swamp', tx: 6, ty: 56, type: 'electro' },
    { biome: 'garbage', tx: 30, ty: 32 },
    { biome: 'garbage', tx: 48, ty: 33, type: 'burner' },
    { biome: 'garbage', tx: 56, ty: 27 },
    { biome: 'garbage', tx: 37, ty: 19 },
    { biome: 'yantar', tx: 12, ty: 34, type: 'fruit_punch' },
    { biome: 'yantar', tx: 22, ty: 24, type: 'electro' },
    { biome: 'yantar', tx: 20, ty: 35 },
    { biome: 'zaton', tx: 78, ty: 43, type: 'burner' },
    { biome: 'zaton', tx: 88, ty: 44 },
    { biome: 'zaton', tx: 81, ty: 57, type: 'electro' },
    { biome: 'pripyat', tx: 18, ty: 14, type: 'electro' },
    { biome: 'pripyat', tx: 37, ty: 13, type: 'vortex' },
    { biome: 'pripyat', tx: 45, ty: 14, type: 'burner' },
    { biome: 'pripyat', tx: 22, ty: 5 },
    { biome: 'cnpp', tx: 65, ty: 16, type: 'electro' },
    { biome: 'cnpp', tx: 79, ty: 12, type: 'vortex' },
    { biome: 'cnpp', tx: 86, ty: 6, type: 'burner' },
    { biome: 'bar', tx: 86, ty: 34 },
  ];

  anomSpots.forEach((sp, i) => {
    const ax = sp.tx * TILE_SIZE + 16;
    const ay = sp.ty * TILE_SIZE + 16;
    if (isInsideAnyBuilding(ax, ay, 22)) return;
    anomalies.push({
      id: `anom_${i}`,
      type: sp.type ?? anomTypes[i % anomTypes.length],
      x: ax,
      y: ay,
      radius: 26,
      biome: sp.biome,
      activeTimer: 0,
      deactivatedTimer: 0,
      cooldownTimer: 0,
      phase: rnd() * Math.PI * 2,
    });
  });

  // Artifacts near anomalies
  const artIds: ArtifactId[] = ['medusa', 'flash', 'soul', 'bubble', 'goldfish'];
  const artifacts: ArtifactWorld[] = [];
  for (let i = 0; i < 18; i++) {
    const an = anomalies[i % anomalies.length];
    const ang = rnd() * Math.PI * 2;
    const d = 42 + rnd() * 58;
    const highZone = an.biome === 'pripyat' || an.biome === 'cnpp' || an.biome === 'yantar';
    const artPool: ArtifactId[] = highZone ? ['soul', 'bubble', 'goldfish', 'flash'] : artIds;
    const ax = Math.max(64, Math.min(WORLD_TILES_W * TILE_SIZE - 64, an.x + Math.cos(ang) * d));
    const ay = Math.max(64, Math.min(WORLD_TILES_H * TILE_SIZE - 64, an.y + Math.sin(ang) * d));
    if (isInsideAnyBuilding(ax, ay, 14)) continue;
    artifacts.push({
      id: `art_${i}`,
      artifactId: artPool[Math.floor(rnd() * artPool.length)],
      x: ax,
      y: ay,
      revealed: false,
      picked: false,
      phase: rnd() * Math.PI * 2,
      biome: an.biome,
    });
  }

  const makeNpc = (
    id: string,
    name: string,
    faction: FactionId,
    tx: number,
    ty: number,
    opts: Partial<{
      isNamed: boolean;
      isTrader: boolean;
      weapon: WeaponId;
      state: NPC['state'];
      hasGuitar: boolean;
      patrol: { x: number; y: number }[];
      dialog: string[];
      questId: string;
    }> = {}
  ): NPC => ({
    id,
    name,
    faction,
    isNamed: opts.isNamed ?? false,
    isTrader: opts.isTrader ?? false,
    x: tx * TILE_SIZE + 16,
    y: ty * TILE_SIZE + 16,
    homeX: tx * TILE_SIZE + 16,
    homeY: ty * TILE_SIZE + 16,
    angle: 0,
    hp: opts.isNamed ? 160 : 85,
    maxHp: opts.isNamed ? 160 : 85,
    weapon: opts.weapon ?? 'ak74m',
    state: opts.state ?? 'idle_campfire',
    patrolPoints: opts.patrol ?? [],
    patrolIndex: 0,
    fireCooldown: 0.4,
    hitFlash: 0,
    stepPhase: 0,
    idlePhase: rnd() * Math.PI * 2,
    recoilOffset: 0,
    lookAngleOffset: 0,
    lookTimer: 1.5 + rnd() * 2.5,
    kx: 0,
    ky: 0,
    hasGuitar: opts.hasGuitar ?? false,
    alive: true,
    deathTimer: 0,
    dialogLines: opts.dialog ?? ['Зона не прощає помилок, сталкере. Тримай болти напоготові.'],
    questId: opts.questId,
  });

  const npcs: NPC[] = [
    makeNpc('sidor', 'Сидорович', 'loner', 33, 55, {
      isNamed: true,
      isTrader: true,
      weapon: 'pm',
      dialog: ['Здорово, сталкере! Приніс артефакти? Показуй, не соромся.'],
      questId: 'side_artifact',
    }),
    makeNpc('wolf', 'Вовк', 'loner', 39.1, 49.5, {
      isNamed: true,
      weapon: 'ak74m',
      hasGuitar: true,
      dialog: ['Тримайся ближче до багаття. Після Викиду аномалії зміщуються, тож не біжи всліпу.'],
      questId: 'side_mutants',
    }),
    makeNpc('cordon_rookie', 'Толик', 'loner', 40.9, 50.6, {
      weapon: 'pm',
      dialog: ['Чув? На північ від залізниці знову сліпі пси з\'явилися.'],
    }),
    makeNpc('lebedev', 'Лебедєв', 'spark', 15, 49.2, {
      isNamed: true,
      isTrader: true,
      weapon: 'ak74m',
      hasGuitar: true,
      dialog: ['Викиди частішають. Шукай укриття в кожній цілій хаті чи бункері.'],
    }),
    makeNpc('swamp_guard', 'Боєць Іскри', 'spark', 17, 50.6, { weapon: 'shotgun' }),
    makeNpc('bandit_1', 'Бандит-рейдер', 'bandit', 37, 29, {
      weapon: 'shotgun',
      state: 'patrol',
      patrol: [
        { x: 35 * TILE_SIZE, y: 29 * TILE_SIZE },
        { x: 43 * TILE_SIZE, y: 29 * TILE_SIZE },
      ],
    }),
    makeNpc('bandit_2', 'Бандит-вартовий', 'bandit', 52, 28, {
      weapon: 'pm',
      state: 'patrol',
      patrol: [
        { x: 48 * TILE_SIZE, y: 28 * TILE_SIZE },
        { x: 56 * TILE_SIZE, y: 28 * TILE_SIZE },
      ],
    }),
    makeNpc('barkeep', 'Бармен', 'loner', 66, 26.2, {
      isNamed: true,
      isTrader: true,
      weapon: 'shotgun',
      dialog: ['Ласкаво просимо до «100 Рентген»! Найкращі набої й антиради в усій Зоні.'],
    }),
    makeNpc('duty_guard', 'Капітан «Долгу»', 'duty', 68, 31.5, {
      weapon: 'ak74m',
      hasGuitar: true,
      dialog: ['Порядок на Ростоці — наша турбота. Йди до Прип\'яті лише добре озброєним.'],
    }),
    makeNpc('sakharov', 'Проф. Сахаров', 'spark', 19, 24.5, {
      isNamed: true,
      isTrader: true,
      weapon: 'pm',
      dialog: ['Так-так! Детектор (F) вловлює коливання артефактів у радіусі 320 метрів!'],
    }),
    makeNpc('beard', 'Борода', 'loner', 65.5, 45.2, {
      isNamed: true,
      isTrader: true,
      weapon: 'shotgun',
      hasGuitar: true,
      dialog: ['Заходь на «Скадовськ», сталкере. Тут перечекаєш будь-який Викид.'],
    }),
    makeNpc('freedom_scout', 'Розвідник Свободи', 'freedom', 71, 51, {
      weapon: 'vss',
      dialog: ['У Прип\'яті зараз жарко — Моноліт тримає проспект.'],
    }),
    makeNpc('mono_1', 'Фанатик Моноліту', 'monolith', 22, 11, {
      weapon: 'ak74m',
      state: 'patrol',
      patrol: [
        { x: 18 * TILE_SIZE, y: 11 * TILE_SIZE },
        { x: 30 * TILE_SIZE, y: 11 * TILE_SIZE },
      ],
    }),
    makeNpc('mono_2', 'Снайпер Моноліту', 'monolith', 48, 12, {
      weapon: 'vss',
      state: 'patrol',
      patrol: [
        { x: 44 * TILE_SIZE, y: 12 * TILE_SIZE },
        { x: 54 * TILE_SIZE, y: 12 * TILE_SIZE },
      ],
    }),
    makeNpc('mono_3', 'Охоронець Саркофагу', 'monolith', 74, 11, {
      weapon: 'ak74m',
      state: 'patrol',
      patrol: [
        { x: 70 * TILE_SIZE, y: 11 * TILE_SIZE },
        { x: 80 * TILE_SIZE, y: 11 * TILE_SIZE },
      ],
    }),
    makeNpc('merc_1', 'Найманець', 'merc', 82, 34, {
      weapon: 'ak74m',
      state: 'patrol',
      patrol: [
        { x: 80 * TILE_SIZE, y: 34 * TILE_SIZE },
        { x: 88 * TILE_SIZE, y: 34 * TILE_SIZE },
      ],
    }),
  ];

  const mutantSpots: {
    type: MutantType;
    tx: number;
    ty: number;
    biome: BiomeId;
    packId?: string;
    flankSide?: number;
  }[] = [
    // Cordon blind dog pack (4 individuals flanking together)
    { type: 'blind_dog', tx: 53.5, ty: 41.5, biome: 'cordon', packId: 'pack_cordon', flankSide: -1 },
    { type: 'blind_dog', tx: 55.2, ty: 42.3, biome: 'cordon', packId: 'pack_cordon', flankSide: 1 },
    { type: 'blind_dog', tx: 56.8, ty: 43.2, biome: 'cordon', packId: 'pack_cordon', flankSide: -0.5 },
    { type: 'blind_dog', tx: 54.4, ty: 44.0, biome: 'cordon', packId: 'pack_cordon', flankSide: 0.5 },
    // Swamp pack
    { type: 'blind_dog', tx: 24, ty: 54, biome: 'swamp', packId: 'pack_swamp', flankSide: -1 },
    { type: 'blind_dog', tx: 25.5, ty: 55, biome: 'swamp', packId: 'pack_swamp', flankSide: 1 },
    { type: 'blind_dog', tx: 8, ty: 56, biome: 'swamp', packId: 'pack_swamp_w', flankSide: 0 },
    // Garbage blind dog pack (3 individuals) + snork
    { type: 'snork', tx: 42, ty: 24, biome: 'garbage' },
    { type: 'blind_dog', tx: 54, ty: 31, biome: 'garbage', packId: 'pack_garb', flankSide: -1 },
    { type: 'blind_dog', tx: 55.8, ty: 32, biome: 'garbage', packId: 'pack_garb', flankSide: 0 },
    { type: 'blind_dog', tx: 56.5, ty: 30.5, biome: 'garbage', packId: 'pack_garb', flankSide: 1 },
    // Yantar & Wild Territory route
    { type: 'snork', tx: 10, ty: 34, biome: 'yantar' },
    { type: 'bloodsucker', tx: 24, ty: 27, biome: 'yantar' },
    { type: 'unknown_entity', tx: 21, ty: 21, biome: 'yantar' },
    // Wild Territory / Bar outskirts
    { type: 'snork', tx: 63, ty: 25, biome: 'bar' },
    { type: 'bloodsucker', tx: 61, ty: 36, biome: 'bar' },
    // Zaton
    { type: 'blind_dog', tx: 80, ty: 46, biome: 'zaton', packId: 'pack_zaton', flankSide: -1 },
    { type: 'blind_dog', tx: 81.8, ty: 47, biome: 'zaton', packId: 'pack_zaton', flankSide: 1 },
    { type: 'snork', tx: 86, ty: 56, biome: 'zaton' },
    // Pripyat
    { type: 'bloodsucker', tx: 34, ty: 15, biome: 'pripyat' },
    { type: 'snork', tx: 15, ty: 15, biome: 'pripyat' },
    { type: 'unknown_entity', tx: 41, ty: 8, biome: 'pripyat' },
    // CNPP
    { type: 'bloodsucker', tx: 65, ty: 12, biome: 'cnpp' },
    { type: 'snork', tx: 86, ty: 10, biome: 'cnpp' },
    { type: 'unknown_entity', tx: 75, ty: 15, biome: 'cnpp' },
  ];

  const mutants: Mutant[] = mutantSpots
    .filter((m) => !isInsideAnyBuilding(m.tx * TILE_SIZE, m.ty * TILE_SIZE, 16))
    .map((m, i) => {
      const baseHp =
        m.type === 'blind_dog' ? 46 : m.type === 'snork' ? 88 : m.type === 'unknown_entity' ? 175 : 135;
      const speed =
        m.type === 'blind_dog' ? 152 : m.type === 'snork' ? 112 : m.type === 'unknown_entity' ? 158 : 136;
      const dmg =
        m.type === 'blind_dog' ? 14 : m.type === 'snork' ? 24 : m.type === 'unknown_entity' ? 28 : 32;
      return {
        id: `mut_${i}`,
        type: m.type,
        x: m.tx * TILE_SIZE,
        y: m.ty * TILE_SIZE,
        homeX: m.tx * TILE_SIZE,
        homeY: m.ty * TILE_SIZE,
        angle: 0,
        hp: baseHp,
        maxHp: baseHp,
        speed,
        damage: dmg,
        detectRange:
          m.type === 'unknown_entity' ? 340 : m.type === 'bloodsucker' ? 290 : m.type === 'snork' ? 270 : 245,
        attackRange:
          m.type === 'unknown_entity' ? 34 : m.type === 'bloodsucker' ? 32 : m.type === 'snork' ? 30 : 26,
        attackCooldown: 0,
        windupTimer: 0,
        leapTimer: 0,
        leapVx: 0,
        leapVy: 0,
        stealthAlpha: m.type === 'bloodsucker' ? 0.08 : m.type === 'unknown_entity' ? 0.55 : 1,
        hitFlash: 0,
        stepPhase: rnd() * Math.PI * 2,
        kx: 0,
        ky: 0,
        alive: true,
        deathTimer: 0,
        biome: m.biome,
        packId: m.packId,
        flankSide: m.flankSide ?? 0,
        growlTimer: 1 + rnd() * 4,
        twitchPhase: rnd() * Math.PI * 2,
        disappearedTimer: 0,
        roaredThisTelegraph: false,
      };
    });

  const spawnPoints: Record<BiomeId, { x: number; y: number }> = {
    swamp: { x: 16 * TILE_SIZE, y: 51 * TILE_SIZE },
    cordon: { x: 42.8 * TILE_SIZE, y: 52.0 * TILE_SIZE },
    garbage: { x: 45 * TILE_SIZE, y: 31 * TILE_SIZE },
    bar: { x: 67 * TILE_SIZE, y: 32 * TILE_SIZE },
    yantar: { x: 18 * TILE_SIZE, y: 31 * TILE_SIZE },
    zaton: { x: 64 * TILE_SIZE, y: 47 * TILE_SIZE },
    pripyat: { x: 16 * TILE_SIZE, y: 14 * TILE_SIZE },
    cnpp: { x: 74 * TILE_SIZE, y: 15 * TILE_SIZE },
  };

  return {
    tiles,
    biomeGrid,
    buildings,
    campfires,
    trees,
    bushes,
    groundProps,
    anomalies,
    artifacts,
    npcs,
    mutants,
    spawnPoints,
  };
}
