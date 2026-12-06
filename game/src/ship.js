// The survey skiff itself: its motion, and nothing else. Thrust accelerates it,
// drag bleeds speed so it drifts instead of sliding forever, and the nose turns
// toward where it is going. Fuel is the world's business; this file only moves
// the ship and says where its exhaust comes out.

import { SHIP } from './config.js';

export function createShip(x, y, angle) {
  return {
    x, y, angle,
    vx: 0, vy: 0,
    thrusting: false,
    thrustX: 0, thrustY: 0,
    invulnerable: 0,
  };
}

/**
 * Steer the ship for one step. `thrust` is a unit vector (or 0, 0) from the
 * input; the ship accelerates along it, drag slows it, and speed is capped.
 * Returns true while the engines are lit.
 */
export function steerShip(ship, thrust, dt) {
  ship.thrusting = thrust.x !== 0 || thrust.y !== 0;
  ship.thrustX = thrust.x;
  ship.thrustY = thrust.y;
  if (ship.thrusting) {
    ship.vx += thrust.x * SHIP.accel * dt;
    ship.vy += thrust.y * SHIP.accel * dt;
  }
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (speed > 24) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
    ship.angle += turn;
  }
  if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  return ship.thrusting;
}

/** The ship's speed in world units a second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Where one exhaust mote leaves the tail, and how fast it goes. `random` is the
 * world's seeded source, so a staged frame is the same every run. */
export function makeExhaust(ship, random) {
  const back = ship.angle + Math.PI;
  const spread = (random.next() - 0.5) * 0.5;
  const dir = back + spread;
  const speed = 120 + random.next() * 90;
  return {
    x: ship.x + Math.cos(back) * (SHIP.radius + 2),
    y: ship.y + Math.sin(back) * (SHIP.radius + 2),
    vx: Math.cos(dir) * speed + ship.vx * 0.4,
    vy: Math.sin(dir) * speed + ship.vy * 0.4,
    life: 0.45,
    maxLife: 0.45,
    size: 3.5,
    color: 'flame',
  };
}
