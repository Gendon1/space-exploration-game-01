// The long-range scan: one press sends a pulse out from the ship, and the
// pulse answers. The nearest undiscovered sites inside its reach are revealed
// and logged, with their distance; anything already found, or beyond reach,
// stays dark. A scan then needs time to recharge.

import { SCAN } from './config.js';
import { undiscoveredNear } from './planets.js';

export function createScan() {
  return {
    cooldown: 0,
    /** The expanding ring, 0..1 of its life, or null when no ring is out. */
    ring: null,
    /** The sites the last scan revealed, for the log to name. */
    lastFound: [],
  };
}

/**
 * Fire a scan. Returns the sites it revealed (possibly none), or null when the
 * scan is still recharging. Firing also starts the visible ring.
 */
export function fireScan(scan, sites, ship) {
  if (scan.cooldown > 0) return null;
  scan.cooldown = SCAN.cooldown;
  scan.ring = { t: 0 };
  const near = undiscoveredNear(sites, ship).filter((entry) => entry.dist <= SCAN.range);
  const found = near.slice(0, SCAN.reveal).map((entry) => entry.site);
  for (const site of found) site.discovered = true;
  scan.lastFound = found;
  return found;
}

/** Advance the cooldown and the ring by one step. */
export function updateScan(scan, dt) {
  if (scan.cooldown > 0) scan.cooldown = Math.max(0, scan.cooldown - dt);
  if (scan.ring !== null) {
    scan.ring.t += dt / SCAN.ringSeconds;
    if (scan.ring.t >= 1) scan.ring = null;
  }
}

/** 0 when the scan is ready, else the seconds left to recharge. */
export function scanCooldown(scan) {
  return scan.cooldown;
}
