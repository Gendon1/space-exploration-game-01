// Every tuning number, colour and place name in one place. The world is a
// 3600x2400 star map; the renderer shows a 1280x720 window of it through a
// camera that follows the ship, so no rule below depends on the screen size.

/** The star map's size, and the window the camera shows of it. */
export const WORLD = { width: 3600, height: 2400 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The mission clock: seconds until the ion storm reaches the Reach. */
export const MISSION_SECONDS = 300;
/** Starshards needed to chart the Reach and win. */
export const WIN_SHARDS = 12;

export const SHIP = {
  radius: 16,
  accel: 300,
  maxSpeed: 380,
  drag: 0.12,
  turnRate: 9,
  fuelBurn: 2.6,
  fuelMax: 100,
  hullMax: 100,
  refuelRate: 26,
  dockRange: 110,
  dockSpeed: 70,
  invulnerable: 1.2,
};

export const SURVEY = {
  /** How close and how slow a ship must be to survey a site. */
  range: 46,
  maxSpeed: 95,
  seconds: 2.5,
};

export const SCAN = {
  range: 1500,
  reveal: 3,
  cooldown: 5,
  ringSeconds: 1.2,
};

export const ASTEROIDS = { count: 26, minRadius: 13, maxRadius: 30, maxSpeed: 26, hitDamage: 12 };

/** The six places worth reaching, and what each one is worth. */
export const SITES = [
  {
    id: 'aurelia', kind: 'planet', name: 'Aurelia', title: 'the Crystal World',
    x: 1150, y: 700, radius: 112, shards: 3,
    color: '#2ee6c8', dark: '#0e7d6e', glow: '#5ffce0',
    blurb: 'Singing crystal reefs hum under a teal sky.',
  },
  {
    id: 'ember', kind: 'planet', name: 'Ember', title: 'the Furnace World',
    x: 2100, y: 550, radius: 122, shards: 3,
    color: '#ff7a1a', dark: '#a32e00', glow: '#ffb02e',
    blurb: 'Rivers of lava light the ash clouds from below.',
  },
  {
    id: 'verdant', kind: 'planet', name: 'Verdant', title: 'the Garden World',
    x: 2900, y: 1000, radius: 106, shards: 2,
    color: '#59d867', dark: '#1d7a2e', glow: '#9df2a8',
    blurb: 'A green ocean of canopy, unbroken for a thousand years.',
  },
  {
    id: 'glaciem', kind: 'planet', name: 'Glaciem', title: 'the Glass World',
    x: 2600, y: 1900, radius: 102, shards: 2,
    color: '#bfe9ff', dark: '#4d7ea6', glow: '#e8f7ff',
    blurb: 'Frozen seas catch the starlight and throw it back.',
  },
  {
    id: 'meridian', kind: 'derelict', name: 'SS Meridian', title: 'the Lost Freighter',
    x: 1500, y: 1800, radius: 58, shards: 2,
    color: '#c9a86a', dark: '#6e5326', glow: '#ffd98a',
    blurb: 'A colony freighter, silent for forty years. Her hold is intact.',
  },
  {
    id: 'choir', kind: 'anomaly', name: 'The Choir', title: 'the Singing Rift',
    x: 3200, y: 1750, radius: 72, shards: 2,
    color: '#b46bff', dark: '#5b21b6', glow: '#e3b3ff',
    blurb: 'A rift that sings in six voices at once. Nobody knows why.',
  },
];

/** The refuelling station, and the ship's starting berth beside it. */
export const STATION = { name: 'Haven Ring', x: 500, y: 1200, radius: 64 };
export const START = { x: 640, y: 1200, angle: 0 };

export const PALETTE = {
  backdropTop: '#0b0620',
  backdropBottom: '#1a0b38',
  nebulaPink: '#ff2e88',
  nebulaTeal: '#00e5c7',
  nebulaAmber: '#ffb02e',
  nebulaViolet: '#7b5cff',
  panel: 'rgba(10, 16, 38, 0.82)',
  panelEdge: 'rgba(53, 224, 255, 0.35)',
  text: '#eef4ff',
  muted: '#9fb2d8',
  amber: '#ffc94d',
  green: '#59d867',
  red: '#ff5a5a',
  cyan: '#35e0ff',
  ship: '#eaf6ff',
  flame: '#ffb02e',
  flameCore: '#fff3b0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';
