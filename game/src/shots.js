// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the
// real rules forward from a fresh world, steered by an autopilot that flies
// like a careful pilot — toward the nearest unsurveyed site, slowing to
// survey it, scanning for new ones, and detouring to the station when fuel
// runs low — so each frame is what a real game looks like, and the same seed
// always gives the same frame.

import { SCAN, SHIP, STATION, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 15;
const SCAN_SECONDS = 19;
const END_LIMIT_SECONDS = 600;

/**
 * What the autopilot wants to do this step: a thrust vector, and whether to
 * fire the scanner. It knows the map — it is staging a scene, not playing
 * fair — but it flies with the same thrust, fuel and survey rules as a player.
 */
export function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);

  // Low on fuel: make for the station, and hold still beside it to refuel.
  if (state.fuel < 35 && !state.docked) {
    return steerToward(world, STATION.x, STATION.y, 0);
  }
  if (state.docked && state.fuel < 92) return { thrust: { x: 0, y: 0 }, scan: false };

  // The nearest site still unsurveyed; the scan finds the ones it cannot see.
  let target = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      target = site;
    }
  }
  if (target === null) return { thrust: { x: 0, y: 0 }, scan: false };
  const wantScan = state.scan.cooldown <= 0 && state.sites.some((site) => !site.discovered && Math.hypot(site.x - ship.x, site.y - ship.y) <= SCAN.range);
  const inRange = Math.hypot(target.x - ship.x, target.y - ship.y) < target.radius + 30;
  if (inRange && speed < 80) return { thrust: { x: 0, y: 0 }, scan: wantScan };
  return { ...steerToward(world, target.x, target.y, 0), scan: wantScan };
}

/** A thrust vector toward a point, easing off as it arrives, and steering around rocks. */
function steerToward(world, tx, ty, _unused) {
  const state = world.state;
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return { thrust: { x: 0, y: 0 } };
  const arrive = Math.min(SHIP.maxSpeed, Math.max(70, dist * 0.55));
  let wantX = (dx / dist) * arrive - ship.vx;
  let wantY = (dy / dist) * arrive - ship.vy;
  // Steer around any rock close ahead.
  for (const rock of state.asteroids) {
    const rx = rock.x - ship.x;
    const ry = rock.y - ship.y;
    const rdist = Math.hypot(rx, ry);
    if (rdist < 220 && rdist > 0.01) {
      const push = ((220 - rdist) / 220) * 260;
      wantX -= (rx / rdist) * push;
      wantY -= (ry / rdist) * push;
    }
  }
  const mag = Math.hypot(wantX, wantY);
  if (mag < 40) return { thrust: { x: 0, y: 0 } };
  return { thrust: { x: wantX / mag, y: wantY / mag } };
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is
 * start) and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const move = autopilot(world);
      if (world.step(STEP, move.thrust, move.scan, false) & 8) break;
      if (world.state.status !== 'playing') break;
    }
    return { screen: SCREEN_PLAY, best: world.state.shards };
  }
  if (name === 'scan') {
    for (let i = 0; i < SCAN_SECONDS / STEP; i += 1) {
      const move = autopilot(world);
      if (world.step(STEP, move.thrust, false, false) & 8) break;
      if (world.state.status !== 'playing') break;
    }
    world.step(STEP, { x: 0, y: 0 }, true, false);
    for (let i = 0; i < 0.5 / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, false);
    return { screen: SCREEN_PLAY, best: world.state.shards };
  }
  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const move = autopilot(world);
      world.step(STEP, move.thrust, move.scan, false);
      if (world.state.status !== 'playing') break;
    }
    return { screen: SCREEN_OVER, best: world.state.shards };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
