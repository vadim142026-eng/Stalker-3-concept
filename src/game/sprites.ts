import { BIOMES, TILE_SIZE } from './config';
import { ArtifactId, BiomeId, ContainerType, FurnitureType, TileType } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shade(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + delta)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

export class SpriteAtlas {
  private tiles = new Map<string, HTMLCanvasElement>();
  public furniture = new Map<FurnitureType, HTMLCanvasElement>();
  public containers = new Map<ContainerType, HTMLCanvasElement>();
  public walls = new Map<string, HTMLCanvasElement>();
  public roofs = new Map<string, HTMLCanvasElement>();
  public trees = new Map<string, HTMLCanvasElement>();
  public bushes = new Map<string, HTMLCanvasElement>();
  public artifacts = new Map<ArtifactId, HTMLCanvasElement>();

  constructor() {
    this.generateBiomeTiles();
    this.generateWalls();
    this.generateRoofs();
    this.generateFurniture();
    this.generateContainers();
    this.generateTrees();
    this.generateBushes();
    this.generateArtifacts();
  }

  public getTile(biome: BiomeId, type: TileType): HTMLCanvasElement {
    const key = `${biome}:${type}`;
    return (
      this.tiles.get(key) ??
      this.tiles.get(`cordon:${type}`) ??
      this.tiles.get('cordon:grass_0')!
    );
  }

  private generateBiomeTiles(): void {
    const biomeIds = Object.keys(BIOMES) as BiomeId[];
    for (let bi = 0; bi < biomeIds.length; bi++) {
      const id = biomeIds[bi];
      const b = BIOMES[id];

      // 5 rich grass / ground variations (grass_0..4)
      for (let v = 0; v < 5; v++) {
        const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
        const rnd = seededRand(bi * 1009 + v * 193 + 17);
        const base = v === 2 || v === 4 ? b.groundAlt : b.ground;
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

        // Organic patch blotches for break-up (no grid look)
        for (let i = 0; i < 4; i++) {
          const px = Math.floor(rnd() * 24);
          const py = Math.floor(rnd() * 24);
          const pw = 6 + Math.floor(rnd() * 10);
          const ph = 4 + Math.floor(rnd() * 8);
          ctx.fillStyle = shade(base, rnd() > 0.5 ? 7 : -9);
          ctx.fillRect(px, py, pw, ph);
        }

        // Fine 2x2 pixel micro-noise
        for (let py = 0; py < TILE_SIZE; py += 2) {
          for (let px = 0; px < TILE_SIZE; px += 2) {
            const r = rnd();
            if (r < 0.24) {
              ctx.fillStyle = shade(base, -8 - Math.floor(rnd() * 9));
              ctx.fillRect(px, py, 2, 2);
            } else if (r > 0.80) {
              ctx.fillStyle = shade(base, 8 + Math.floor(rnd() * 11));
              ctx.fillRect(px, py, 2, 2);
            }
          }
        }

        // Grass tufts & moss clusters
        const tufts = v === 1 ? 8 : v === 3 ? 6 : 4;
        for (let i = 0; i < tufts; i++) {
          const tx = Math.floor(rnd() * 26) + 2;
          const ty = Math.floor(rnd() * 24) + 5;
          ctx.fillStyle = shade(b.reed, -14);
          ctx.fillRect(tx, ty + 2, 4, 2);
          ctx.fillStyle = shade(b.reed, Math.floor(rnd() * 18) - 4);
          ctx.fillRect(tx, ty - 1, 1, 4);
          ctx.fillRect(tx + 2, ty - 3, 1, 6);
          ctx.fillRect(tx + 4, ty, 1, 3);
        }

        // Pebbles & debris specs on v === 3, 4
        if (v === 3 || v === 4) {
          for (let i = 0; i < 4; i++) {
            const sx = Math.floor(rnd() * 28) + 2;
            const sy = Math.floor(rnd() * 28) + 2;
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(sx, sy + 1, 3, 2);
            ctx.fillStyle = '#736c5e';
            ctx.fillRect(sx, sy, 2, 2);
          }
        }

        // Fallen russet leaves in Yantar / Cordon / Zaton
        if ((id === 'yantar' || id === 'cordon' || id === 'zaton') && v >= 2) {
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = id === 'yantar' ? '#a64d19' : '#735326';
            ctx.fillRect(Math.floor(rnd() * 28) + 2, Math.floor(rnd() * 28) + 2, 2, 1);
          }
        }

        // Subtle urban cracked seam in Pripyat / Bar / CNPP
        if (id === 'pripyat' || id === 'bar' || id === 'cnpp') {
          ctx.fillStyle = 'rgba(0,0,0,0.20)';
          if (v === 1 || v === 3) {
            ctx.fillRect(4, 14, 11, 1);
            ctx.fillRect(14, 15, 7, 1);
            ctx.fillRect(20, 16, 1, 6);
          }
        }

        this.tiles.set(`${id}:grass_${v}`, c);
      }

      // 4 dirt variations (dirt_0..3)
      for (let v = 0; v < 4; v++) {
        const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
        const rnd = seededRand(bi * 211 + v * 59 + 3);
        const dirtBase = id === 'swamp' ? '#3b3326' : id === 'yantar' ? '#523421' : '#4a3b2a';
        ctx.fillStyle = dirtBase;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

        // Soft mud blotches
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = shade(dirtBase, rnd() > 0.5 ? -10 : 8);
          ctx.fillRect(Math.floor(rnd() * 22), Math.floor(rnd() * 22), 10, 8);
        }
        for (let py = 0; py < TILE_SIZE; py += 2) {
          for (let px = 0; px < TILE_SIZE; px += 2) {
            const r = rnd();
            if (r < 0.30) {
              ctx.fillStyle = shade(dirtBase, -12 + Math.floor(rnd() * 6));
              ctx.fillRect(px, py, 2, 2);
            } else if (r > 0.78) {
              ctx.fillStyle = shade(dirtBase, 14);
              ctx.fillRect(px, py, 2, 2);
            }
          }
        }
        // Small stones
        for (let i = 0; i < 3 + v; i++) {
          const sx = Math.floor(rnd() * 26) + 2;
          const sy = Math.floor(rnd() * 26) + 2;
          ctx.fillStyle = '#241b13';
          ctx.fillRect(sx, sy + 1, 3, 2);
          ctx.fillStyle = '#6e6253';
          ctx.fillRect(sx, sy, 2, 2);
        }
        // Rut marks on v === 2
        if (v === 2) {
          ctx.fillStyle = 'rgba(20,14,10,0.34)';
          ctx.fillRect(0, 6, TILE_SIZE, 3);
          ctx.fillRect(0, 22, TILE_SIZE, 3);
        }
        // Sparse moss edge on v === 3
        if (v === 3) {
          ctx.fillStyle = b.ground;
          ctx.fillRect(2, 2, 7, 3);
          ctx.fillRect(22, 26, 8, 4);
        }
        this.tiles.set(`${id}:dirt_${v}`, c);
      }

      // 4 asphalt variations (asphalt_0..3) + marked line
      for (let v = 0; v < 5; v++) {
        const withLine = v === 4;
        const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
        const rnd = seededRand(bi * 307 + v * 41 + 1);
        ctx.fillStyle = b.road;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        for (let py = 0; py < TILE_SIZE; py += 2) {
          for (let px = 0; px < TILE_SIZE; px += 2) {
            const r = rnd();
            if (r < 0.28) {
              ctx.fillStyle = shade(b.road, -9);
              ctx.fillRect(px, py, 2, 2);
            } else if (r > 0.80) {
              ctx.fillStyle = shade(b.road, 10);
              ctx.fillRect(px, py, 2, 2);
            }
          }
        }
        // Cracks & weeds peeking through
        ctx.fillStyle = '#171917';
        if (v === 0 || v === 2 || withLine) {
          ctx.fillRect(4, 7, 7, 1);
          ctx.fillRect(10, 8, 1, 6);
          ctx.fillRect(19, 21, 9, 1);
        }
        if (v === 1) {
          // Oil patch
          ctx.fillStyle = 'rgba(18, 22, 26, 0.45)';
          ctx.fillRect(8, 10, 12, 9);
          ctx.fillStyle = 'rgba(55, 78, 82, 0.25)';
          ctx.fillRect(10, 12, 6, 4);
        }
        if (v === 2) {
          // Tire marks
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(4, 0, 4, TILE_SIZE);
          ctx.fillRect(24, 0, 4, TILE_SIZE);
        }
        if (v === 3) {
          // Moss crack patch
          ctx.fillStyle = '#2f4024';
          ctx.fillRect(6, 20, 8, 3);
          ctx.fillRect(18, 6, 6, 2);
        }
        if (withLine) {
          ctx.fillStyle = 'rgba(218, 198, 132, 0.56)';
          ctx.fillRect(14, 2, 4, 11);
          ctx.fillRect(14, 19, 4, 10);
          ctx.fillStyle = b.road;
          ctx.fillRect(15, 7, 2, 1);
          ctx.fillRect(14, 24, 2, 2);
        }
        this.tiles.set(`${id}:${withLine ? 'asphalt_line' : `asphalt_${v}`}`, c);
      }

      // 3 concrete slab variations (concrete_0..2)
      for (let v = 0; v < 3; v++) {
        const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
        const rnd = seededRand(bi * 409 + v * 73 + 7);
        const cb = v === 2 ? '#505352' : '#585b5c';
        ctx.fillStyle = cb;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        for (let py = 0; py < TILE_SIZE; py += 2) {
          for (let px = 0; px < TILE_SIZE; px += 2) {
            if (rnd() < 0.28) {
              ctx.fillStyle = shade(cb, -10 + Math.floor(rnd() * 20));
              ctx.fillRect(px, py, 2, 2);
            }
          }
        }
        // Expansion joints & beveled highlight
        ctx.fillStyle = '#2f3231';
        ctx.fillRect(0, 0, TILE_SIZE, 2);
        ctx.fillRect(0, 0, 2, TILE_SIZE);
        ctx.fillStyle = '#737874';
        ctx.fillRect(2, 2, TILE_SIZE - 4, 1);
        ctx.fillRect(2, 2, 1, TILE_SIZE - 4);
        // Cracks and moss
        if (v >= 1) {
          ctx.fillStyle = '#242625';
          ctx.fillRect(8, 12, 9, 1);
          ctx.fillRect(16, 13, 1, 7);
          ctx.fillStyle = '#314529';
          ctx.fillRect(2, 2, 8, 3);
          ctx.fillRect(22, 26, 8, 4);
        }
        this.tiles.set(`${id}:concrete_${v}`, c);
      }

      // Water / Swamp with deep shading
      {
        const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
        const rnd = seededRand(bi * 503 + 5);
        ctx.fillStyle = b.water;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        for (let py = 0; py < TILE_SIZE; py += 4) {
          for (let px = 0; px < TILE_SIZE; px += 4) {
            const r = rnd();
            if (r < 0.3) {
              ctx.fillStyle = shade(b.water, 10);
              ctx.fillRect(px, py, 7, 2);
            } else if (r > 0.85) {
              ctx.fillStyle = shade(b.water, -8);
              ctx.fillRect(px, py, 6, 3);
            }
          }
        }
        // Subtle algae/duckweed specks
        if (id === 'swamp' || id === 'yantar') {
          for (let i = 0; i < 4; i++) {
            ctx.fillStyle = '#3d5232';
            ctx.fillRect(Math.floor(rnd() * 26) + 2, Math.floor(rnd() * 26) + 2, 4, 2);
          }
        }
        this.tiles.set(`${id}:water`, c);
      }

      // Reed shoreline
      {
        const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
        const rnd = seededRand(bi * 601 + 5);
        ctx.fillStyle = b.water;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = shade(b.ground, -8);
        ctx.fillRect(0, 0, TILE_SIZE, 12);
        ctx.fillStyle = b.ground;
        ctx.fillRect(0, 0, TILE_SIZE, 8);
        // Jagged muddy shore lip
        for (let x = 0; x < TILE_SIZE; x += 4) {
          ctx.fillStyle = '#2d291f';
          ctx.fillRect(x, 8 + Math.floor(rnd() * 4), 4, 3);
        }
        for (let i = 0; i < 10; i++) {
          const rx = Math.floor(rnd() * 28) + 2;
          const ry = Math.floor(rnd() * 14) + 5;
          ctx.fillStyle = b.reed;
          ctx.fillRect(rx, ry, 2, 13);
          ctx.fillStyle = shade(b.reed, 16);
          ctx.fillRect(rx, ry, 1, 6);
          ctx.fillStyle = '#5c4329';
          ctx.fillRect(rx, ry - 2, 2, 3);
        }
        this.tiles.set(`${id}:reed`, c);
      }

      // Railway horizontal & vertical
      for (const horiz of [true, false]) {
        const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
        const rnd = seededRand(bi * 701 + (horiz ? 1 : 2));
        ctx.fillStyle = '#47423c';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        for (let py = 0; py < TILE_SIZE; py += 2) {
          for (let px = 0; px < TILE_SIZE; px += 2) {
            if (rnd() < 0.45) {
              ctx.fillStyle = shade('#47423c', Math.floor(rnd() * 26) - 13);
              ctx.fillRect(px, py, 2, 2);
            }
          }
        }
        if (horiz) {
          ctx.fillStyle = '#2d2016';
          for (let x = 2; x < TILE_SIZE; x += 8) ctx.fillRect(x, 4, 4, 24);
          ctx.fillStyle = '#453122';
          for (let x = 3; x < TILE_SIZE; x += 8) ctx.fillRect(x, 5, 2, 22);
          ctx.fillStyle = '#543e2d';
          ctx.fillRect(0, 10, TILE_SIZE, 2);
          ctx.fillRect(0, 23, TILE_SIZE, 2);
          ctx.fillStyle = '#808588';
          ctx.fillRect(0, 8, TILE_SIZE, 3);
          ctx.fillRect(0, 21, TILE_SIZE, 3);
          ctx.fillStyle = '#b4b9bd';
          ctx.fillRect(0, 8, TILE_SIZE, 1);
          ctx.fillRect(0, 21, TILE_SIZE, 1);
        } else {
          ctx.fillStyle = '#2d2016';
          for (let y = 2; y < TILE_SIZE; y += 8) ctx.fillRect(4, y, 24, 4);
          ctx.fillStyle = '#808588';
          ctx.fillRect(8, 0, 3, TILE_SIZE);
          ctx.fillRect(21, 0, 3, TILE_SIZE);
          ctx.fillStyle = '#b4b9bd';
          ctx.fillRect(8, 0, 1, TILE_SIZE);
          ctx.fillRect(21, 0, 1, TILE_SIZE);
        }
        this.tiles.set(`${id}:${horiz ? 'rail_h' : 'rail_v'}`, c);
      }

      this.tiles.set(`${id}:floor_wood`, this.makeWoodFloor());
      this.tiles.set(`${id}:floor_tile`, this.makeSovietTileFloor());
      this.tiles.set(`${id}:floor_bunker`, this.makeBunkerFloor());
    }
  }

  private makeWoodFloor(): HTMLCanvasElement {
    const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
    const rnd = seededRand(901);
    ctx.fillStyle = '#4e3925';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    for (let y = 0; y < TILE_SIZE; y += 8) {
      ctx.fillStyle = shade('#4e3925', Math.floor(rnd() * 16) - 8);
      ctx.fillRect(0, y, TILE_SIZE, 7);
      // Grain lines
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y + 3, TILE_SIZE, 1);
      ctx.fillStyle = '#24180e';
      ctx.fillRect(0, y + 7, TILE_SIZE, 1);
      const seam = Math.floor(rnd() * 22) + 5;
      ctx.fillRect(seam, y, 1, 7);
      // Nail heads
      ctx.fillStyle = '#1a120a';
      ctx.fillRect(seam - 2, y + 2, 1, 1);
      ctx.fillRect(seam + 2, y + 5, 1, 1);
    }
    return c;
  }

  private makeSovietTileFloor(): HTMLCanvasElement {
    const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
    const rnd = seededRand(905);
    for (let y = 0; y < TILE_SIZE; y += 8) {
      for (let x = 0; x < TILE_SIZE; x += 8) {
        const alt = ((x + y) / 8) % 2 === 0;
        const base = alt ? '#60665c' : '#4a5047';
        ctx.fillStyle = shade(base, Math.floor(rnd() * 8) - 4);
        ctx.fillRect(x, y, 8, 8);
        ctx.fillStyle = '#282c26';
        ctx.fillRect(x, y, 8, 1);
        ctx.fillRect(x, y, 1, 8);
        // Scuff highlight
        if (rnd() > 0.6) {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(x + 2, y + 2, 4, 2);
        }
      }
    }
    return c;
  }

  private makeBunkerFloor(): HTMLCanvasElement {
    const [c, ctx] = makeCanvas(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#393e3c';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#252928';
    ctx.fillRect(0, 0, TILE_SIZE, 1);
    ctx.fillRect(0, 0, 1, TILE_SIZE);
    ctx.fillStyle = '#4c5450';
    for (let y = 4; y < TILE_SIZE; y += 8) {
      for (let x = 4; x < TILE_SIZE; x += 8) {
        ctx.fillRect(x, y, 2, 2);
        ctx.fillStyle = '#222625';
        ctx.fillRect(x + 1, y + 1, 1, 1);
        ctx.fillStyle = '#4c5450';
      }
    }
    return c;
  }

  private generateWalls(): void {
    const styles: Record<string, { base: string; top: string; mortar: string }> = {
      brick: { base: '#784131', top: '#4a281f', mortar: '#3b241c' },
      panel: { base: '#696e6a', top: '#454946', mortar: '#363836' },
      wood: { base: '#63452d', top: '#3c291b', mortar: '#2b1c12' },
      rust: { base: '#5f3c28', top: '#382216', mortar: '#29170f' },
      bunker: { base: '#4c524f', top: '#2f3432', mortar: '#1e2120' },
    };
    for (const [name, s] of Object.entries(styles)) {
      const [c, ctx] = makeCanvas(16, 16);
      const rnd = seededRand(name.length * 77 + 5);
      // Top bevel cap + textured facade
      ctx.fillStyle = s.base;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = s.top;
      ctx.fillRect(0, 0, 16, 4);
      if (name === 'brick') {
        ctx.fillStyle = s.mortar;
        ctx.fillRect(0, 7, 16, 1);
        ctx.fillRect(0, 12, 16, 1);
        ctx.fillRect(7, 4, 1, 3);
        ctx.fillRect(3, 8, 1, 4);
        ctx.fillRect(11, 8, 1, 4);
        ctx.fillRect(8, 13, 1, 3);
      } else if (name === 'wood') {
        ctx.fillStyle = s.mortar;
        ctx.fillRect(0, 7, 16, 1);
        ctx.fillRect(0, 11, 16, 1);
        ctx.fillRect(0, 15, 16, 1);
      } else {
        for (let i = 0; i < 18; i++) {
          ctx.fillStyle = shade(s.base, rnd() > 0.5 ? 11 : -13);
          ctx.fillRect(Math.floor(rnd() * 14), 4 + Math.floor(rnd() * 10), 2, 2);
        }
      }
      // Baseboard plinth
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(0, 14, 16, 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.strokeRect(0.5, 0.5, 15, 15);
      this.walls.set(name, c);
    }
  }

  private generateRoofs(): void {
    const styles: Record<string, string> = {
      slate: '#535957',
      rust: '#6e3f27',
      tar: '#323535',
      green_metal: '#3c543e',
    };
    for (const [name, base] of Object.entries(styles)) {
      const [c, ctx] = makeCanvas(32, 32);
      const rnd = seededRand(name.length * 131 + 17);
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 32, 32);
      // Corrugated wavy ribs with highlight & trough
      for (let x = 0; x < 32; x += 4) {
        ctx.fillStyle = shade(base, 13);
        ctx.fillRect(x, 0, 1, 32);
        ctx.fillStyle = base;
        ctx.fillRect(x + 1, 0, 2, 32);
        ctx.fillStyle = shade(base, -15);
        ctx.fillRect(x + 3, 0, 1, 32);
      }
      // Horizontal sheet overlaps
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(0, 15, 32, 2);
      ctx.fillRect(0, 30, 32, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, 14, 32, 1);
      // Moss or rust streaks
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = name === 'rust' ? '#944f26' : '#3b4f32';
        ctx.fillRect(Math.floor(rnd() * 28), Math.floor(rnd() * 28), 3, 3);
      }
      this.roofs.set(name, c);
    }
  }

  private generateFurniture(): void {
    const defs: FurnitureType[] = [
      'table',
      'bed',
      'stove',
      'shelf',
      'terminal',
      'barrel_blue',
      'barrel_red',
      'wall_medkit',
      'locker',
      'quest_board',
    ];
    for (const type of defs) {
      const [c, ctx] = makeCanvas(32, 32);
      // Ground drop shadow
      if (type !== 'wall_medkit') {
        ctx.fillStyle = 'rgba(0,0,0,0.36)';
        ctx.beginPath();
        ctx.ellipse(17, 26, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (type === 'table') {
        ctx.fillStyle = '#24180e';
        ctx.fillRect(2, 4, 28, 22);
        ctx.fillStyle = '#6e4e31';
        ctx.fillRect(4, 6, 24, 18);
        ctx.fillStyle = '#876342';
        ctx.fillRect(4, 6, 24, 3);
        // Worn map sheet + enamel mug + oil lamp
        ctx.fillStyle = '#d4ccb6';
        ctx.fillRect(7, 10, 9, 10);
        ctx.fillStyle = '#5c4d3c';
        ctx.fillRect(9, 12, 5, 1);
        ctx.fillRect(9, 15, 4, 1);
        ctx.fillStyle = '#40606b';
        ctx.fillRect(20, 14, 4, 4);
        ctx.fillStyle = '#e69b28';
        ctx.fillRect(21, 9, 3, 3);
      } else if (type === 'bed') {
        ctx.fillStyle = '#2c302f';
        ctx.fillRect(2, 2, 28, 26);
        ctx.fillStyle = '#4e5942';
        ctx.fillRect(4, 4, 24, 22);
        ctx.fillStyle = '#d0cbc0';
        ctx.fillRect(6, 5, 20, 7);
        ctx.fillStyle = '#38422e';
        ctx.fillRect(4, 13, 24, 13);
        ctx.fillStyle = '#596649';
        ctx.fillRect(6, 14, 18, 3);
      } else if (type === 'stove') {
        ctx.fillStyle = '#191919';
        ctx.fillRect(5, 4, 22, 24);
        ctx.fillStyle = '#363638';
        ctx.fillRect(7, 6, 18, 20);
        ctx.fillStyle = '#545459';
        ctx.fillRect(7, 6, 18, 3);
        // Stove pipe
        ctx.fillStyle = '#242426';
        ctx.fillRect(13, 1, 6, 6);
        // Ember glow inside grate
        ctx.fillStyle = '#ff5914';
        ctx.fillRect(10, 17, 12, 5);
        ctx.fillStyle = '#ffd15c';
        ctx.fillRect(12, 18, 8, 3);
      } else if (type === 'shelf') {
        ctx.fillStyle = '#2f3331';
        ctx.fillRect(2, 4, 28, 22);
        ctx.fillStyle = '#595f5b';
        ctx.fillRect(4, 7, 24, 3);
        ctx.fillRect(4, 15, 24, 3);
        ctx.fillStyle = '#8a6239';
        ctx.fillRect(6, 8, 6, 5);
        ctx.fillStyle = '#446b44';
        ctx.fillRect(15, 16, 8, 5);
        ctx.fillStyle = '#8a322c';
        ctx.fillRect(18, 8, 5, 4);
      } else if (type === 'terminal') {
        ctx.fillStyle = '#222625';
        ctx.fillRect(4, 4, 24, 24);
        ctx.fillStyle = '#474f4c';
        ctx.fillRect(6, 6, 20, 13);
        ctx.fillStyle = '#143619';
        ctx.fillRect(8, 8, 16, 9);
        ctx.fillStyle = '#5cd65c';
        ctx.fillRect(10, 10, 8, 2);
        ctx.fillRect(10, 14, 12, 1);
        ctx.fillStyle = '#3b4240';
        ctx.fillRect(7, 21, 12, 4);
        ctx.fillStyle = '#d9483b';
        ctx.fillRect(21, 21, 3, 3);
      } else if (type === 'barrel_blue' || type === 'barrel_red') {
        const col = type === 'barrel_blue' ? '#2c5a7a' : '#8f2c26';
        ctx.fillStyle = '#161616';
        ctx.fillRect(6, 4, 20, 22);
        ctx.fillStyle = col;
        ctx.fillRect(8, 6, 16, 18);
        ctx.fillStyle = shade(col, 28);
        ctx.fillRect(10, 7, 5, 16);
        ctx.fillStyle = shade(col, -28);
        ctx.fillRect(8, 11, 16, 2);
        ctx.fillRect(8, 18, 16, 2);
      } else if (type === 'wall_medkit') {
        ctx.fillStyle = '#1b1d1b';
        ctx.fillRect(7, 7, 18, 18);
        ctx.fillStyle = '#d9d7d0';
        ctx.fillRect(8, 8, 16, 16);
        ctx.fillStyle = '#c4322b';
        ctx.fillRect(14, 10, 4, 12);
        ctx.fillRect(10, 14, 12, 4);
      } else if (type === 'locker') {
        ctx.fillStyle = '#252b28';
        ctx.fillRect(4, 3, 24, 25);
        ctx.fillStyle = '#47524c';
        ctx.fillRect(6, 5, 9, 21);
        ctx.fillRect(17, 5, 9, 21);
        ctx.fillStyle = '#606e67';
        ctx.fillRect(6, 5, 20, 2);
        ctx.fillStyle = '#1e2220';
        ctx.fillRect(12, 13, 2, 4);
        ctx.fillRect(18, 13, 2, 4);
      } else if (type === 'quest_board') {
        // Dark wooden frame + cork interior
        ctx.fillStyle = '#24180f';
        ctx.fillRect(2, 3, 28, 22);
        ctx.fillStyle = '#5c3f25';
        ctx.fillRect(3, 4, 26, 20);
        ctx.fillStyle = '#8f6a42';
        ctx.fillRect(5, 6, 22, 16);
        // Subtle top frame lamp highlight
        ctx.fillStyle = '#d9b56c';
        ctx.fillRect(11, 2, 10, 2);
        // Pinned yellowed bounty & artifact flyers
        ctx.fillStyle = '#e8dfc1';
        ctx.fillRect(6, 8, 7, 9);
        ctx.fillStyle = '#d8cbb0';
        ctx.fillRect(14, 7, 6, 8);
        ctx.fillStyle = '#ece6d1';
        ctx.fillRect(21, 9, 5, 10);
        ctx.fillStyle = '#f2e8bd';
        ctx.fillRect(9, 14, 7, 7);
        // Ink lines on notes
        ctx.fillStyle = '#3b352c';
        ctx.fillRect(7, 11, 5, 1);
        ctx.fillRect(7, 13, 4, 1);
        ctx.fillRect(15, 10, 4, 1);
        ctx.fillRect(10, 17, 5, 1);
        ctx.fillRect(22, 12, 3, 1);
        // Red & green thumbtacks
        ctx.fillStyle = '#d9483b';
        ctx.fillRect(9, 8, 2, 2);
        ctx.fillRect(23, 9, 2, 2);
        ctx.fillStyle = '#5cd65c';
        ctx.fillRect(16, 7, 2, 2);
        ctx.fillStyle = '#e69b28';
        ctx.fillRect(12, 14, 2, 2);
      }
      this.furniture.set(type, c);
    }
  }

  private generateContainers(): void {
    const defs: ContainerType[] = ['crate_wood', 'crate_army', 'safe', 'med_box'];
    for (const type of defs) {
      const [c, ctx] = makeCanvas(26, 26);
      // Soft elliptical shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(14, 21, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      if (type === 'crate_wood') {
        ctx.fillStyle = '#26190f';
        ctx.fillRect(2, 2, 22, 20);
        ctx.fillStyle = '#805d38';
        ctx.fillRect(4, 4, 18, 16);
        ctx.fillStyle = '#5c4023';
        ctx.fillRect(4, 10, 18, 2);
        ctx.fillRect(11, 4, 2, 16);
        ctx.fillStyle = '#a37b4d';
        ctx.fillRect(4, 4, 18, 2);
      } else if (type === 'crate_army') {
        ctx.fillStyle = '#182116';
        ctx.fillRect(2, 2, 22, 20);
        ctx.fillStyle = '#42593a';
        ctx.fillRect(4, 4, 18, 16);
        ctx.fillStyle = '#5a784f';
        ctx.fillRect(4, 4, 18, 2);
        ctx.fillStyle = '#e69b28';
        ctx.fillRect(10, 10, 6, 3);
      } else if (type === 'safe') {
        ctx.fillStyle = '#171a19';
        ctx.fillRect(3, 2, 20, 20);
        ctx.fillStyle = '#555d5a';
        ctx.fillRect(5, 4, 16, 16);
        ctx.fillStyle = '#929e98';
        ctx.fillRect(5, 4, 16, 2);
        ctx.fillStyle = '#e69b28';
        ctx.fillRect(14, 10, 4, 4);
      } else {
        ctx.fillStyle = '#261f1f';
        ctx.fillRect(3, 3, 20, 18);
        ctx.fillStyle = '#dedcd6';
        ctx.fillRect(5, 5, 16, 14);
        ctx.fillStyle = '#d9483b';
        ctx.fillRect(11, 7, 4, 10);
        ctx.fillRect(8, 10, 10, 4);
      }
      this.containers.set(type, c);
    }
  }

  private generateTrees(): void {
    const sets: { id: string; dark: string; mid: string; light: string; trunk: string }[] = [
      { id: 'green_0', dark: '#1a2916', mid: '#293f22', light: '#3f5c32', trunk: '#3b2b1e' },
      { id: 'green_1', dark: '#212e18', mid: '#324626', light: '#4d6638', trunk: '#3b2b1e' },
      { id: 'red_0', dark: '#451d0c', mid: '#733414', light: '#a3521c', trunk: '#382419' },
      { id: 'dead_0', dark: '#262420', mid: '#3d3933', light: '#595247', trunk: '#29241e' },
    ];
    for (const s of sets) {
      const [c, ctx] = makeCanvas(56, 56);
      // Soft elliptical ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath();
      ctx.ellipse(30, 41, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Trunk + bark highlight
      ctx.fillStyle = s.trunk;
      ctx.fillRect(24, 28, 8, 14);
      ctx.fillStyle = shade(s.trunk, 18);
      ctx.fillRect(25, 29, 2, 12);

      // Layer 1: dark shadowed lower canopy
      ctx.fillStyle = s.dark;
      ctx.beginPath();
      ctx.arc(28, 25, 17, 0, Math.PI * 2);
      ctx.arc(17, 27, 10, 0, Math.PI * 2);
      ctx.arc(39, 27, 10, 0, Math.PI * 2);
      ctx.fill();

      // Layer 2: mid-tone volumetric clusters
      ctx.fillStyle = s.mid;
      ctx.beginPath();
      ctx.arc(27, 21, 14, 0, Math.PI * 2);
      ctx.arc(18, 23, 8, 0, Math.PI * 2);
      ctx.arc(36, 22, 9, 0, Math.PI * 2);
      ctx.fill();

      // Layer 3: moon/sun-lit top crown highlights
      ctx.fillStyle = s.light;
      ctx.beginPath();
      ctx.arc(24, 15, 7, 0, Math.PI * 2);
      ctx.arc(33, 17, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade(s.light, 16);
      ctx.fillRect(21, 11, 5, 3);
      ctx.fillRect(31, 14, 4, 2);

      this.trees.set(s.id, c);
    }
  }

  private generateBushes(): void {
    const sets = [
      { id: '0', dark: '#1e2c18', mid: '#324a28', light: '#4d6a3b' },
      { id: '1', dark: '#42200e', mid: '#6e3616', light: '#995220' },
      { id: '2', dark: '#292722', mid: '#403c33', light: '#5c5547' },
    ];
    for (const s of sets) {
      const [c, ctx] = makeCanvas(28, 24);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(15, 19, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s.dark;
      ctx.beginPath();
      ctx.arc(14, 14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s.mid;
      ctx.beginPath();
      ctx.arc(11, 12, 6, 0, Math.PI * 2);
      ctx.arc(18, 13, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s.light;
      ctx.fillRect(9, 8, 4, 3);
      ctx.fillRect(16, 10, 3, 2);
      this.bushes.set(s.id, c);
    }
  }

  private generateArtifacts(): void {
    // 1. Medusa: translucent turquoise-green dome with wavy tendrils
    {
      const [c, ctx] = makeCanvas(16, 16);
      ctx.fillStyle = '#1b4744';
      ctx.fillRect(4, 3, 8, 5);
      ctx.fillStyle = '#3e9990';
      ctx.fillRect(3, 4, 10, 4);
      ctx.fillStyle = '#6fe0d4';
      ctx.fillRect(4, 2, 8, 2);
      ctx.fillRect(5, 4, 6, 3);
      // Highlight glass rim
      ctx.fillStyle = '#c8fff8';
      ctx.fillRect(5, 3, 2, 2);
      ctx.fillRect(7, 2, 2, 1);
      // Inner core
      ctx.fillStyle = '#9effe8';
      ctx.fillRect(7, 5, 2, 2);
      // Wavy tendrils
      ctx.fillStyle = '#4fbdb2';
      ctx.fillRect(4, 8, 1, 3);
      ctx.fillRect(3, 11, 1, 2);
      ctx.fillRect(6, 8, 1, 4);
      ctx.fillRect(7, 12, 1, 2);
      ctx.fillRect(9, 8, 1, 3);
      ctx.fillRect(10, 11, 1, 2);
      ctx.fillRect(11, 8, 1, 2);
      ctx.fillRect(12, 10, 1, 3);
      this.artifacts.set('medusa', c);
    }

    // 2. Flash: sharp electric crystal with white-blue sparks
    {
      const [c, ctx] = makeCanvas(16, 16);
      ctx.fillStyle = '#1b4d78';
      ctx.fillRect(7, 1, 2, 14);
      ctx.fillRect(5, 4, 6, 8);
      ctx.fillStyle = '#3fb8ff';
      ctx.fillRect(6, 2, 4, 12);
      ctx.fillRect(4, 6, 8, 4);
      // Jagged branches
      ctx.fillStyle = '#9eeeff';
      ctx.fillRect(2, 4, 3, 1);
      ctx.fillRect(3, 5, 2, 1);
      ctx.fillRect(11, 10, 3, 1);
      ctx.fillRect(11, 9, 2, 1);
      ctx.fillRect(12, 3, 2, 1);
      ctx.fillRect(2, 11, 2, 1);
      // Bright white-blue electric core
      ctx.fillStyle = '#e8fbff';
      ctx.fillRect(7, 4, 2, 8);
      ctx.fillRect(5, 7, 6, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(7, 7, 2, 2);
      this.artifacts.set('flash', c);
    }

    // 3. Soul: pulsing warm-flesh/amber heart sphere
    {
      const [c, ctx] = makeCanvas(16, 16);
      ctx.fillStyle = '#5c1f14';
      ctx.fillRect(4, 4, 8, 8);
      ctx.fillRect(3, 5, 10, 6);
      ctx.fillRect(5, 3, 6, 10);
      ctx.fillStyle = '#a83c20';
      ctx.fillRect(4, 5, 8, 6);
      ctx.fillRect(5, 4, 6, 8);
      // Warm glowing veins
      ctx.fillStyle = '#f28238';
      ctx.fillRect(5, 5, 5, 4);
      ctx.fillRect(6, 9, 3, 2);
      ctx.fillRect(4, 7, 1, 2);
      ctx.fillRect(10, 6, 2, 2);
      // Pulsing amber core
      ctx.fillStyle = '#ffc970';
      ctx.fillRect(6, 6, 3, 3);
      ctx.fillStyle = '#fff1cc';
      ctx.fillRect(6, 6, 2, 1);
      this.artifacts.set('soul', c);
    }

    // 4. Bubble: iridescent hollow levitating glass orb
    {
      const [c, ctx] = makeCanvas(16, 16);
      // Hollow outer emerald-lime rim
      ctx.fillStyle = '#2d7a36';
      ctx.fillRect(5, 2, 6, 1);
      ctx.fillRect(5, 13, 6, 1);
      ctx.fillRect(2, 5, 1, 6);
      ctx.fillRect(13, 5, 1, 6);
      ctx.fillStyle = '#7dff66';
      ctx.fillRect(4, 3, 2, 1);
      ctx.fillRect(10, 3, 2, 1);
      ctx.fillRect(3, 4, 1, 2);
      ctx.fillRect(12, 4, 1, 2);
      ctx.fillRect(3, 10, 1, 2);
      ctx.fillRect(12, 10, 1, 2);
      ctx.fillRect(4, 12, 2, 1);
      ctx.fillRect(10, 12, 2, 1);
      // Translucent interior wash
      ctx.fillStyle = 'rgba(130, 255, 150, 0.25)';
      ctx.fillRect(4, 4, 8, 8);
      // Iridescent inner specks + cyan arc
      ctx.fillStyle = '#66fff0';
      ctx.fillRect(5, 4, 3, 1);
      ctx.fillRect(4, 5, 1, 3);
      ctx.fillStyle = '#e8ffaa';
      ctx.fillRect(10, 10, 2, 1);
      ctx.fillRect(11, 9, 1, 1);
      // Specular highlight dot
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(5, 5, 2, 1);
      ctx.fillRect(5, 6, 1, 1);
      this.artifacts.set('bubble', c);
    }

    // 5. Goldfish: golden geometric lattice with glowing core
    {
      const [c, ctx] = makeCanvas(16, 16);
      // Dark bronze geometric outer diamond frame
      ctx.fillStyle = '#6e4710';
      ctx.fillRect(7, 1, 2, 1);
      ctx.fillRect(5, 2, 2, 1);
      ctx.fillRect(9, 2, 2, 1);
      ctx.fillRect(3, 4, 2, 2);
      ctx.fillRect(11, 4, 2, 2);
      ctx.fillRect(2, 7, 1, 2);
      ctx.fillRect(13, 7, 1, 2);
      ctx.fillRect(3, 10, 2, 2);
      ctx.fillRect(11, 10, 2, 2);
      ctx.fillRect(5, 13, 2, 1);
      ctx.fillRect(9, 13, 2, 1);
      ctx.fillRect(7, 14, 2, 1);
      // Golden lattice diagonals
      ctx.fillStyle = '#e6aa28';
      ctx.fillRect(4, 4, 8, 1);
      ctx.fillRect(4, 11, 8, 1);
      ctx.fillRect(4, 4, 1, 8);
      ctx.fillRect(11, 4, 1, 8);
      ctx.fillRect(7, 2, 2, 12);
      ctx.fillRect(2, 7, 12, 2);
      // Bright yellow-gold inner struts
      ctx.fillStyle = '#ffdc5e';
      ctx.fillRect(6, 5, 4, 6);
      ctx.fillRect(5, 6, 6, 4);
      // Hot glowing core
      ctx.fillStyle = '#fff9d6';
      ctx.fillRect(7, 7, 2, 2);
      this.artifacts.set('goldfish', c);
    }
  }
}
