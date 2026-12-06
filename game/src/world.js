// The game's rules and state, with no drawing and no browser in it: the ship,
// the sites, the asteroids, fuel and hull, the storm clock, and the log of
// what was found. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react (and play sounds) without the world
// knowing about screens or sound. Nothing here allocates after createWorld
// returns, except the log's short strings.

import { ASTEROIDS, MISSION_SECONDS, SHIP, STATION, START, VIEW, WIN_SHARDS, WORLD } from './config.js';
import { createShip, makeExhaust, shipSpeed, steerShip } from './ship.js';
import { createScan, fireScan, updateScan } from './scan.js';
import { createSites, surveyedCount, siteInRange, updateSurvey } from './planets.js';

export const EVENT_SURVEYED = 1;
export const EVENT_SCAN = 2;
export const EVENT_HIT = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_REFUEL = 32;
export const EVENT_LOWFUEL = 64;

const LOG_MAX = 40;
const PARTICLE_MAX = 240;
const LOW_FUEL_LINE = 25;
const HIT_MIN_SPEED = 140;

function farFromStartAndSites(random, x, y) {
  if (Math.hypot(x - START.x, y - START.y) < 320) return false;
  return true;
}

export function createWorld(random) {
  const sites = createSites(random);
  const ship = createShip(START.x, START.y, START.angle);
  const scan = createScan();

  // The sky: three parallax layers of stars, and seven soft nebula clouds.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = layer === 0 ? 90 : layer === 1 ? 120 : 150;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random.range(0, WORLD.width),
        y: random.range(0, WORLD.height),
        layer,
        size: layer === 0 ? 1.2 : layer === 1 ? 1.8 : 2.6,
        twinkle: random.range(0, Math.PI * 2),
        warm: random.next() < 0.3,
      });
    }
  }
  const nebulas = [];
  const nebulaColors = ['#ff2e88', '#00e5c7', '#ffb02e', '#7b5cff', '#ff5a7a', '#ff9e5e', '#4dd8ff'];
  for (let i = 0; i < 7; i += 1) {
    nebulas.push({
      x: random.range(400, WORLD.width - 400),
      y: random.range(400, WORLD.height - 400),
      radius: random.range(420, 700),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  // The asteroids: drifting rocks, kept clear of the berth and the sites.
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = random.range(120, WORLD.width - 120);
      y = random.range(120, WORLD.height - 120);
      tries += 1;
    } while (tries < 24 && (!farFromStartAndSites(random, x, y) || sites.some((site) => Math.hypot(x - site.x, y - site.y) < site.radius + 150)));
    const angle = random.next() * Math.PI * 2;
    const speed = random.range(6, ASTEROIDS.maxSpeed);
    asteroids.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: random.range(ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      spin: random.range(-0.6, 0.6),
      angle: random.next() * Math.PI * 2,
      crags: Array.from({ length: 6 }, () => 0.75 + random.next() * 0.4),
    });
  }

  const particles = [];
  for (let i = 0; i < PARTICLE_MAX; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: 'flame' });
  }

  const state = {
    ship, sites, asteroids, particles, stars, nebulas, scan,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    shards: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    status: 'playing',
    reason: '',
    log: [],
    camera: { x: 0, y: 0 },
    shake: 0,
    distance: 0,
    scansUsed: 0,
    refuelling: false,
    docked: false,
    surveyTarget: null,
    lowFuelWarned: false,
    stormWarned60: false,
    stormWarned30: false,
    best: 0,
  };

  function addLog(text) {
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60);
    const stamp = `${minutes}:${String(seconds).padStart(2, '0')}`;
    state.log.push({ time: stamp, text });
    if (state.log.length > LOG_MAX) state.log.shift();
  }

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (p === null) return;
      const angle = (i / count) * Math.PI * 2 + random.next() * 0.6;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed * (0.5 + random.next() * 0.8);
      p.vy = Math.sin(angle) * speed * (0.5 + random.next() * 0.8);
      p.life = 0.8;
      p.maxLife = 0.8;
      p.size = 3;
      p.color = color;
    }
  }

  function reset() {
    ship.x = START.x;
    ship.y = START.y;
    ship.angle = START.angle;
    ship.vx = 0;
    ship.vy = 0;
    ship.invulnerable = 0;
    for (const site of sites) {
      site.discovered = false;
      site.surveyed = false;
      site.progress = 0;
    }
    state.fuel = SHIP.fuelMax;
    state.hull = SHIP.hullMax;
    state.shards = 0;
    state.timeLeft = MISSION_SECONDS;
    state.elapsed = 0;
    state.status = 'playing';
    state.reason = '';
    state.log.length = 0;
    state.shake = 0;
    state.distance = 0;
    state.scansUsed = 0;
    state.refuelling = false;
    state.docked = false;
    state.surveyTarget = null;
    state.lowFuelWarned = false;
    state.stormWarned60 = false;
    state.stormWarned30 = false;
    scan.cooldown = 0;
    scan.ring = null;
    scan.lastFound = [];
    for (const p of particles) p.active = false;
    addLog('Launched from Haven Ring. The Reach is yours to chart.');
    addLog(`Find ${WIN_SHARDS} Starshards before the ion storm arrives.`);
  }

  /**
   * One fixed step. `thrust` is the input's unit vector; `wantScan` fires the
   * scanner. With `harmless` set (the title screen's backdrop) the ship
   * drifts, the clock holds still, and nothing is won or lost.
   */
  function step(dt, thrust, wantScan, harmless) {
    if (state.status !== 'playing' && !harmless) return 0;
    let events = 0;
    state.elapsed += dt;

    const wasDocked = state.docked;
    const stationDist = Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
    state.docked = stationDist < STATION.radius + SHIP.dockRange && shipSpeed(ship) < SHIP.dockSpeed;

    const thrusting = !harmless && state.fuel > 0 && steerShip(ship, thrust, dt);
    if (harmless) steerShip(ship, { x: 0, y: 0 }, dt);
    if (thrusting) {
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
      const exhaust = makeExhaust(ship, random);
      const p = freeParticle();
      if (p !== null) {
        p.active = true;
        p.x = exhaust.x;
        p.y = exhaust.y;
        p.vx = exhaust.vx;
        p.vy = exhaust.vy;
        p.life = exhaust.life;
        p.maxLife = exhaust.maxLife;
        p.size = exhaust.size;
        p.color = exhaust.color;
      }
      const p2 = freeParticle();
      if (p2 !== null) {
        const e2 = makeExhaust(ship, random);
        p2.active = true;
        p2.x = e2.x;
        p2.y = e2.y;
        p2.vx = e2.vx;
        p2.vy = e2.vy;
        p2.life = e2.life;
        p2.maxLife = e2.maxLife;
        p2.size = 2.5;
        p2.color = 'flame';
      }
    }
    state.distance += shipSpeed(ship) * dt;

    // Keep the ship inside the Reach.
    ship.x = Math.min(WORLD.width - 40, Math.max(40, ship.x));
    ship.y = Math.min(WORLD.height - 40, Math.max(40, ship.y));

    // Refuel at the station, and say so once per docking.
    state.refuelling = false;
    if (state.docked && state.fuel < SHIP.fuelMax) {
      state.fuel = Math.min(SHIP.fuelMax, state.fuel + SHIP.refuelRate * dt);
      state.refuelling = true;
      events |= EVENT_REFUEL;
      if (!wasDocked) addLog('Docked at Haven Ring — refuelling.');
    }

    if (!harmless) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 60 && !state.stormWarned60) {
        state.stormWarned60 = true;
        addLog('Storm warning: the ion storm is 60 seconds out.');
      }
      if (state.timeLeft <= 30 && !state.stormWarned30) {
        state.stormWarned30 = true;
        addLog('Storm warning: 30 seconds. Finish the survey now.');
      }
    }

    if (wantScan && !harmless) {
      const found = fireScan(scan, sites, ship);
      if (found !== null) {
        state.scansUsed += 1;
        events |= EVENT_SCAN;
        if (found.length === 0) addLog('Scan: nothing new in range.');
        for (const site of found) {
          const dist = Math.round(Math.hypot(site.x - ship.x, site.y - ship.y));
          addLog(`Scan: ${site.name} — ${site.title}, ${dist}m out.`);
        }
      }
    }
    updateScan(scan, dt);

    // The survey: close and slow fills it; the world says when one completes.
    const speed = shipSpeed(ship);
    state.surveyTarget = siteInRange(sites, ship);
    if (!harmless) {
      const done = updateSurvey(sites, ship, speed, dt);
      if (done !== null) {
        state.shards += done.shards;
        events |= EVENT_SURVEYED;
        burst(done.x, done.y, 'shard', 26, 190);
        addLog(`Surveyed ${done.name} — ${done.title}. +${done.shards} Starshards.`);
        if (state.shards >= WIN_SHARDS) {
          state.status = 'won';
          events |= EVENT_WIN;
          addLog(`Reach charted: ${state.shards} Starshards. The Kestrel comes home.`);
        }
      }
    }

    // The asteroids drift on, and a fast bump hurts.
    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < rock.radius) { rock.x = rock.radius; rock.vx = Math.abs(rock.vx); }
      if (rock.x > WORLD.width - rock.radius) { rock.x = WORLD.width - rock.radius; rock.vx = -Math.abs(rock.vx); }
      if (rock.y < rock.radius) { rock.y = rock.radius; rock.vy = Math.abs(rock.vy); }
      if (rock.y > WORLD.height - rock.radius) { rock.y = WORLD.height - rock.radius; rock.vy = -Math.abs(rock.vy); }
      if (harmless) continue;
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const dist = Math.hypot(dx, dy);
      if (dist < rock.radius + SHIP.radius && dist > 0.01) {
        const nx = dx / dist;
        const ny = dy / dist;
        ship.x = rock.x + nx * (rock.radius + SHIP.radius + 1);
        ship.y = rock.y + ny * (rock.radius + SHIP.radius + 1);
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 1.6 * into * nx;
          ship.vy -= 1.6 * into * ny;
        }
        if (speed > HIT_MIN_SPEED && ship.invulnerable === 0) {
          ship.invulnerable = SHIP.invulnerable;
          state.hull = Math.max(0, state.hull - ASTEROIDS.hitDamage);
          state.shake = 0.5;
          events |= EVENT_HIT;
          burst(ship.x, ship.y, 'hit', 18, 160);
          addLog(`Asteroid strike! Hull ${Math.round(state.hull)}.`);
          if (state.hull <= 0) {
            state.status = 'lost';
            state.reason = 'Hull breach — the Kestrel broke apart on the rocks.';
            events |= EVENT_LOSE;
          }
        }
      }
    }

    // The motes drift and fade.
    for (const p of particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Fuel and the storm end runs of their own.
    if (!harmless && state.status === 'playing') {
      if (state.fuel <= 0) {
        state.status = 'lost';
        state.reason = 'Out of fuel — the Kestrel drifts dark between the stars.';
        events |= EVENT_LOSE;
        addLog('Fuel empty. The engines are silent.');
      } else if (state.fuel < LOW_FUEL_LINE && !state.lowFuelWarned) {
        state.lowFuelWarned = true;
        events |= EVENT_LOWFUEL;
        addLog('Low fuel! Make for Haven Ring or finish the survey fast.');
      } else if (state.fuel > LOW_FUEL_LINE + 15) {
        state.lowFuelWarned = false;
      }
      if (state.timeLeft <= 0 && state.status === 'playing') {
        state.timeLeft = 0;
        state.status = 'lost';
        state.reason = 'The ion storm arrived before the survey was done.';
        events |= EVENT_LOSE;
      }
    }

    // The camera follows the ship, clamped to the map.
    state.camera.x = Math.min(WORLD.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2));
    state.camera.y = Math.min(WORLD.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2));
    return events;
  }

  reset();
  return { state, reset, step, addLog, surveyedCount: () => surveyedCount(sites) };
}
