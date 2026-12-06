// The places worth reaching: the six sites of the Veyra Reach, and the slow
// work of surveying one. A site is surveyed by holding the ship close and
// slow beside it; when the survey fills, its Starshards are yours and the log
// records what was found there. Sites start hidden: only a scan, or flying
// close, reveals one.

import { SITES, SURVEY } from './config.js';

export function createSites(random) {
  return SITES.map((site) => ({
    ...site,
    discovered: false,
    surveyed: false,
    progress: 0,
    // A few seeded surface marks, so each planet reads as a place, not a disc.
    marks: Array.from({ length: 5 }, () => ({
      angle: random.next() * Math.PI * 2,
      dist: 0.25 + random.next() * 0.6,
      size: 0.08 + random.next() * 0.14,
    })),
    ring: site.id === 'glaciem',
  }));
}

/** The site the ship is close enough to survey right now, or null. */
export function siteInRange(sites, ship) {
  for (const site of sites) {
    if (site.surveyed) continue;
    const dx = site.x - ship.x;
    const dy = site.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < site.radius + SURVEY.range) return site;
  }
  return null;
}

/**
 * Advance the survey of the site in range. The ship must stay slow; speeding
 * off bleeds the progress away. Returns the site that finished surveying on
 * this step, or null.
 */
export function updateSurvey(sites, ship, speed, dt) {
  const site = siteInRange(sites, ship);
  if (site === null) {
    for (const other of sites) {
      if (!other.surveyed && other.progress > 0) other.progress = Math.max(0, other.progress - dt / SURVEY.seconds);
    }
    return null;
  }
  if (speed <= SURVEY.maxSpeed) {
    site.progress += dt / SURVEY.seconds;
    if (site.progress >= 1) {
      site.progress = 1;
      site.surveyed = true;
      site.discovered = true;
      return site;
    }
  } else {
    site.progress = Math.max(0, site.progress - dt / SURVEY.seconds);
  }
  return null;
}

/** How many sites are surveyed, of how many. */
export function surveyedCount(sites) {
  return sites.filter((site) => site.surveyed).length;
}

/** The undiscovered sites, nearest first from the ship. */
export function undiscoveredNear(sites, ship) {
  return sites
    .filter((site) => !site.discovered)
    .map((site) => ({ site, dist: Math.hypot(site.x - ship.x, site.y - ship.y) }))
    .sort((a, b) => a.dist - b.dist);
}
