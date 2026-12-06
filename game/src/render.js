// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 window shows the star map through a camera that follows the ship;
// the margin is filled with the backdrop colour. Every planet, the ship, the
// HUD, the log and the minimap are drawn here, so the game reads as a place
// in one frame: bright nebulas, glowing atmospheres, a ship you know.

import { FONT, PALETTE, SCAN, SHIP, STATION, VIEW, WIN_SHARDS, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SUN = { x: 3300, y: 300, radius: 90 };
const MINIMAP = { x: 24, y: 556, w: 200, h: 134 };
const LOG = { x: 964, y: 116, w: 292, h: 436 };
const SCAN_BUTTON = { x: 1106, y: 640, w: 150, h: 44 };
const HINTS = 'WASD / arrows — thrust · E — scan · P — pause · M — sound';

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function wrapText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (context.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const shardsLabel = cachedLabel('◆ ');
  const sitesLabel = cachedLabel('Sites ');
  const timerLabel = cachedLabel('');
  const fuelLabel = cachedLabel('');
  const hullLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function bar(x, y, w, h, fraction, fill, label) {
    context.fillStyle = 'rgba(6, 10, 26, 0.8)';
    roundRect(x, y, w, h, 5);
    context.fill();
    const inner = Math.max(0, Math.min(1, fraction));
    if (inner > 0) {
      context.fillStyle = fill;
      roundRect(x + 2, y + 2, (w - 4) * inner, h - 4, 4);
      context.fill();
    }
    context.strokeStyle = 'rgba(238, 244, 255, 0.35)';
    context.lineWidth = 1;
    roundRect(x, y, w, h, 5);
    context.stroke();
    if (label) text(label, x + w / 2, y + h / 2 + 5, 13, '#0b0620', 'center', '700');
  }

  function drawBackground(state, camera) {
    const gradient = context.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, PALETTE.backdropTop);
    gradient.addColorStop(1, PALETTE.backdropBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, VIEW.width, VIEW.height);

    // The nebulas: big soft clouds of colour, fixed to the world.
    for (const nebula of state.nebulas) {
      const nx = nebula.x - camera.x;
      const ny = nebula.y - camera.y;
      const glow = context.createRadialGradient(nx, ny, 0, nx, ny, nebula.radius);
      glow.addColorStop(0, nebula.color + '30');
      glow.addColorStop(1, nebula.color + '00');
      context.fillStyle = glow;
      context.fillRect(nx - nebula.radius, ny - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }

    // Veyra Prime, the system's sun, with its halo.
    const sunX = SUN.x - camera.x;
    const sunY = SUN.y - camera.y;
    const halo = context.createRadialGradient(sunX, sunY, 0, sunX, sunY, SUN.radius * 3);
    halo.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
    halo.addColorStop(0.4, 'rgba(255, 140, 40, 0.18)');
    halo.addColorStop(1, 'rgba(255, 140, 40, 0)');
    context.fillStyle = halo;
    context.fillRect(sunX - SUN.radius * 3, sunY - SUN.radius * 3, SUN.radius * 6, SUN.radius * 6);
    context.fillStyle = '#ffd98a';
    context.beginPath();
    context.arc(sunX, sunY, SUN.radius * 0.55, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff3c4';
    context.beginPath();
    context.arc(sunX, sunY, SUN.radius * 0.34, 0, Math.PI * 2);
    context.fill();

    // The stars, in three parallax layers, some of them twinkling.
    for (const star of state.stars) {
      const parallax = star.layer === 0 ? 0.35 : star.layer === 1 ? 0.65 : 1;
      const sx = (star.x * parallax - camera.x * parallax) % VIEW.width;
      const sy = (star.y * parallax - camera.y * parallax) % VIEW.height;
      const x = sx < 0 ? sx + VIEW.width : sx;
      const y = sy < 0 ? sy + VIEW.height : sy;
      const twinkle = 0.65 + 0.35 * Math.sin(state.elapsed * 2 + star.twinkle);
      context.globalAlpha = twinkle;
      context.fillStyle = star.warm ? '#ffd98a' : '#dfeaff';
      context.beginPath();
      context.arc(x, y, star.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawStation(state, camera) {
    const x = STATION.x - camera.x;
    const y = STATION.y - camera.y;
    const glow = context.createRadialGradient(x, y, 0, x, y, STATION.radius * 2.2);
    glow.addColorStop(0, 'rgba(255, 201, 77, 0.28)');
    glow.addColorStop(1, 'rgba(255, 201, 77, 0)');
    context.fillStyle = glow;
    context.fillRect(x - STATION.radius * 2.2, y - STATION.radius * 2.2, STATION.radius * 4.4, STATION.radius * 4.4);
    context.strokeStyle = '#ffc94d';
    context.lineWidth = 7;
    context.beginPath();
    context.arc(x, y, STATION.radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(255, 201, 77, 0.55)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, STATION.radius - 12, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffc94d';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + state.elapsed * 0.1;
      context.beginPath();
      context.arc(x + Math.cos(a) * STATION.radius, y + Math.sin(a) * STATION.radius, 4, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#eef4ff';
    context.beginPath();
    context.arc(x, y, 12, 0, Math.PI * 2);
    context.fill();
    text('HAVEN RING', x, y + STATION.radius + 26, 15, PALETTE.amber, 'center', '700');
    text('refuel', x, y + STATION.radius + 44, 13, PALETTE.muted, 'center');
  }

  function drawSite(site, state, camera) {
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    if (x < -site.radius - 80 || x > VIEW.width + site.radius + 80 || y < -site.radius - 80 || y > VIEW.height + site.radius + 80) return;
    if (site.kind === 'derelict') {
      drawDerelict(site, x, y, state);
      return;
    }
    if (site.kind === 'anomaly') {
      drawAnomaly(site, x, y, state);
      return;
    }
    const glow = context.createRadialGradient(x, y, site.radius * 0.7, x, y, site.radius * 1.9);
    glow.addColorStop(0, site.glow + '44');
    glow.addColorStop(1, site.glow + '00');
    context.fillStyle = glow;
    context.fillRect(x - site.radius * 1.9, y - site.radius * 1.9, site.radius * 3.8, site.radius * 3.8);
    const body = context.createRadialGradient(x - site.radius * 0.35, y - site.radius * 0.4, site.radius * 0.15, x, y, site.radius);
    body.addColorStop(0, site.glow);
    body.addColorStop(0.45, site.color);
    body.addColorStop(1, site.dark);
    context.fillStyle = body;
    context.beginPath();
    context.arc(x, y, site.radius, 0, Math.PI * 2);
    context.fill();
    context.save();
    context.beginPath();
    context.arc(x, y, site.radius, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = site.dark;
    for (const mark of site.marks) {
      const mx = x + Math.cos(mark.angle) * mark.dist * site.radius;
      const my = y + Math.sin(mark.angle) * mark.dist * site.radius;
      context.globalAlpha = 0.5;
      context.beginPath();
      context.arc(mx, my, mark.size * site.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (site.ring) {
      context.strokeStyle = 'rgba(232, 247, 255, 0.5)';
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(x, y, site.radius * 1.45, site.radius * 0.36, -0.4, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
    if (site.surveyed) {
      context.strokeStyle = PALETTE.green;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x, y, site.radius + 8, 0, Math.PI * 2);
      context.stroke();
    }
    drawSiteLabel(site, x, y);
  }

  function drawSiteLabel(site, x, y) {
    if (site.discovered || site.surveyed) {
      text(site.name.toUpperCase(), x, y + site.radius + 24, 15, '#ffffff', 'center', '700');
      text(site.title, x, y + site.radius + 42, 12, PALETTE.muted, 'center');
      if (site.surveyed) text('✓ SURVEYED', x, y + site.radius + 60, 12, PALETTE.green, 'center', '700');
    } else {
      text('?  UNKNOWN SIGNAL', x, y + site.radius + 24, 13, PALETTE.amber, 'center', '700');
    }
  }

  function drawDerelict(site, x, y, state) {
    context.save();
    context.translate(x, y);
    context.rotate(Math.sin(state.elapsed * 0.2) * 0.06);
    context.fillStyle = site.dark;
    roundRect(-52, -14, 104, 28, 10);
    context.fill();
    context.fillStyle = site.color;
    roundRect(-52, -14, 104, 12, 10);
    context.fill();
    context.fillStyle = '#8a6d3b';
    context.fillRect(18, -22, 26, 10);
    context.fillStyle = site.glow;
    context.fillRect(-40, -6, 8, 8);
    context.fillRect(-24, -6, 8, 8);
    context.fillRect(30, -6, 8, 8);
    context.restore();
    text('SS MERIDIAN', x, y + 44, 15, '#ffffff', 'center', '700');
    text(site.surveyed ? '✓ SURVEYED' : 'derelict freighter — survey it', x, y + 62, 12, site.surveyed ? PALETTE.green : PALETTE.muted, 'center');
  }

  function drawAnomaly(site, x, y, state) {
    const pulse = 1 + 0.08 * Math.sin(state.elapsed * 2.4);
    const glow = context.createRadialGradient(x, y, 0, x, y, site.radius * 2.4 * pulse);
    glow.addColorStop(0, 'rgba(180, 107, 255, 0.5)');
    glow.addColorStop(1, 'rgba(180, 107, 255, 0)');
    context.fillStyle = glow;
    context.fillRect(x - site.radius * 2.4, y - site.radius * 2.4, site.radius * 4.8, site.radius * 4.8);
    for (let ring = 0; ring < 3; ring += 1) {
      context.strokeStyle = ring === 0 ? '#e3b3ff' : ring === 1 ? '#b46bff' : '#7b5cff';
      context.lineWidth = ring === 0 ? 4 : 3;
      context.beginPath();
      const start = state.elapsed * (0.6 + ring * 0.3) + ring * 2.1;
      context.arc(x, y, (site.radius * (0.45 + ring * 0.28)) * pulse, start, start + Math.PI * 1.45);
      context.stroke();
    }
    context.fillStyle = '#f3e8ff';
    context.beginPath();
    context.arc(x, y, 10 * pulse, 0, Math.PI * 2);
    context.fill();
    text('THE CHOIR', x, y + site.radius + 24, 15, '#ffffff', 'center', '700');
    text(site.surveyed ? '✓ SURVEYED' : 'the Singing Rift — survey it', x, y + site.radius + 42, 12, site.surveyed ? PALETTE.green : PALETTE.muted, 'center');
  }

  function drawAsteroids(state, camera) {
    for (const rock of state.asteroids) {
      const x = rock.x - camera.x;
      const y = rock.y - camera.y;
      if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
      context.save();
      context.translate(x, y);
      context.rotate(rock.angle);
      context.fillStyle = '#6e5a44';
      context.beginPath();
      for (let i = 0; i < rock.crags.length; i += 1) {
        const a = (i / rock.crags.length) * Math.PI * 2;
        const r = rock.radius * rock.crags[i];
        if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.fillStyle = '#8a7355';
      context.beginPath();
      context.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawShip(state, camera) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    // A shake that is a function of the clock, so a staged frame is the same every run.
    const shakeX = state.shake > 0 ? Math.sin(state.elapsed * 61) * state.shake * 7 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.elapsed * 53) * state.shake * 7 : 0;
    context.save();
    context.translate(x + shakeX, y + shakeY);
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) context.globalAlpha = 0.35;
    if (ship.thrusting) {
      const flicker = 0.85 + 0.3 * Math.sin(state.elapsed * 47);
      const flame = context.createLinearGradient(0, 0, -SHIP.radius * 2.1 * flicker, 0);
      flame.addColorStop(0, PALETTE.flameCore);
      flame.addColorStop(0.5, PALETTE.flame);
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-SHIP.radius * 0.7, -7);
      context.lineTo(-SHIP.radius * 2.1 * flicker, 0);
      context.lineTo(-SHIP.radius * 0.7, 7);
      context.closePath();
      context.fill();
    }
    context.rotate(ship.angle);
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(SHIP.radius + 8, 0);
    context.lineTo(-SHIP.radius * 0.6, -11);
    context.lineTo(-SHIP.radius * 0.25, 0);
    context.lineTo(-SHIP.radius * 0.6, 11);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.moveTo(SHIP.radius * 0.55, 0);
    context.lineTo(-SHIP.radius * 0.1, -6);
    context.lineTo(-SHIP.radius * 0.1, 6);
    context.closePath();
    context.fill();
    context.fillStyle = '#0b0620';
    context.beginPath();
    context.arc(SHIP.radius * 0.28, 0, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawParticles(state, camera) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const x = p.x - camera.x;
      const y = p.y - camera.y;
      const fade = Math.max(0, p.life / p.maxLife);
      context.globalAlpha = fade;
      context.fillStyle = p.color === 'flame' ? '#ffb02e' : p.color === 'shard' ? '#5ffce0' : '#ff8a7a';
      context.beginPath();
      context.arc(x, y, p.size * fade + 0.5, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawScanRing(state, camera) {
    const scan = state.scan;
    if (scan.ring === null) return;
    const x = state.ship.x - camera.x;
    const y = state.ship.y - camera.y;
    const radius = scan.ring.t * SCAN.range * 0.55;
    context.globalAlpha = 1 - scan.ring.t;
    context.strokeStyle = PALETTE.cyan;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 1;
    context.beginPath();
    context.arc(x, y, radius * 0.82, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
  }

  function drawSurveyProgress(state, camera) {
    const target = state.surveyTarget;
    if (target === null || target.progress <= 0) return;
    const x = target.x - camera.x;
    const y = target.y - camera.y;
    context.strokeStyle = 'rgba(238, 244, 255, 0.25)';
    context.lineWidth = 6;
    context.beginPath();
    context.arc(x, y, target.radius + 16, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.green;
    context.beginPath();
    context.arc(x, y, target.radius + 16, -Math.PI / 2, -Math.PI / 2 + target.progress * Math.PI * 2);
    context.stroke();
    text(`SURVEYING ${Math.round(target.progress * 100)}%`, x, y - target.radius - 16, 15, PALETTE.green, 'center', '700');
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(6, 10, 26, 0.55)';
    roundRect(16, 12, 360, 96, 10);
    context.fill();
    text('STARLIGHT SALVAGE', 30, 32, 13, PALETTE.muted, 'left', '700');
    text(shardsLabel(`${state.shards} / ${WIN_SHARDS}`), 30, 68, 32, PALETTE.amber, 'left', '800');
    text(`STARSHARDS · Sites ${state.sites.filter((site) => site.surveyed).length} / 6`, 30, 92, 14, PALETTE.text, 'left', '700');

    const timeLeft = Math.max(0, state.timeLeft);
    const minutes = Math.floor(timeLeft / 60);
    const seconds = Math.floor(timeLeft % 60);
    const timerColor = timeLeft <= 60 ? PALETTE.red : PALETTE.text;
    context.fillStyle = 'rgba(6, 10, 26, 0.55)';
    roundRect(VIEW.width / 2 - 130, 12, 260, 92, 10);
    context.fill();
    text('ION STORM IN', VIEW.width / 2, 32, 13, PALETTE.muted, 'center', '700');
    text(timerLabel(`${minutes}:${String(seconds).padStart(2, '0')}`), VIEW.width / 2, 68, 32, timerColor, 'center', '800');

    context.fillStyle = 'rgba(6, 10, 26, 0.55)';
    roundRect(VIEW.width - 356, 12, 340, 92, 10);
    context.fill();
    text('FUEL', VIEW.width - 336, 32, 13, state.fuel < 25 ? PALETTE.red : PALETTE.muted, 'left', '700');
    bar(VIEW.width - 336, 40, 200, 16, state.fuel / SHIP.fuelMax, state.fuel < 25 ? PALETTE.red : '#ffb02e', fuelLabel(`${Math.round(state.fuel)}`));
    text('HULL', VIEW.width - 336, 74, 13, PALETTE.muted, 'left', '700');
    bar(VIEW.width - 336, 82, 200, 16, state.hull / SHIP.hullMax, state.hull < 30 ? PALETTE.red : PALETTE.green, hullLabel(`${Math.round(state.hull)}`));
    text(state.refuelling ? 'REFUELLING…' : state.docked ? 'DOCKED' : '', VIEW.width - 120, 52, 14, PALETTE.green, 'left', '700');

    // The scan button, bottom right: a real button the mouse can press.
    const ready = state.scan.cooldown <= 0;
    context.fillStyle = ready ? PALETTE.cyan : 'rgba(53, 224, 255, 0.25)';
    roundRect(SCAN_BUTTON.x, SCAN_BUTTON.y, SCAN_BUTTON.w, SCAN_BUTTON.h, 10);
    context.fill();
    text(ready ? 'SCAN  [E]' : `SCAN ${Math.ceil(state.scan.cooldown)}s`, SCAN_BUTTON.x + SCAN_BUTTON.w / 2, SCAN_BUTTON.y + 29, 18, ready ? '#06202a' : PALETTE.text, 'center', '800');
    text(HINTS, VIEW.width / 2, VIEW.height - 16, 13, PALETTE.muted, 'center');
  }

  function drawMinimap(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(MINIMAP.x, MINIMAP.y, MINIMAP.w, MINIMAP.h, 8);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(MINIMAP.x, MINIMAP.y, MINIMAP.w, MINIMAP.h, 8);
    context.stroke();
    const sx = MINIMAP.w / WORLD.width;
    const sy = MINIMAP.h / WORLD.height;
    const px = (x) => MINIMAP.x + x * sx;
    const py = (y) => MINIMAP.y + y * sy;
    context.fillStyle = '#ffc94d';
    context.fillRect(px(STATION.x) - 3, py(STATION.y) - 3, 6, 6);
    for (const site of state.sites) {
      context.fillStyle = site.surveyed ? PALETTE.green : site.discovered ? site.color : 'rgba(238, 244, 255, 0.45)';
      context.beginPath();
      context.arc(px(site.x), py(site.y), site.surveyed ? 5 : 4, 0, Math.PI * 2);
      context.fill();
      if (!site.discovered && !site.surveyed) {
        context.strokeStyle = 'rgba(238, 244, 255, 0.6)';
        context.beginPath();
        context.arc(px(site.x), py(site.y), 6.5, 0, Math.PI * 2);
        context.stroke();
      }
    }
    const shipX = px(state.ship.x);
    const shipY = py(state.ship.y);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.moveTo(shipX + 6, shipY);
    context.lineTo(shipX - 5, shipY - 4);
    context.lineTo(shipX - 5, shipY + 4);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(53, 224, 255, 0.5)';
    context.strokeRect(px(state.camera.x), py(state.camera.y), VIEW.width * sx, VIEW.height * sy);
    text('VEYRA REACH', MINIMAP.x + 4, MINIMAP.y - 10, 11, PALETTE.muted, 'left', '700');
  }

  function drawLog(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(LOG.x, LOG.y, LOG.w, LOG.h, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(LOG.x, LOG.y, LOG.w, LOG.h, 10);
    context.stroke();
    text("SHIP'S LOG", LOG.x + 14, LOG.y + 26, 15, PALETTE.cyan, 'left', '800');
    context.font = `14px ${FONT}`;
    const entries = state.log.slice(-6);
    let y = LOG.y + 52;
    for (const entry of entries) {
      context.fillStyle = PALETTE.amber;
      context.textAlign = 'left';
      context.fillText(entry.time, LOG.x + 14, y);
      const lines = wrapText(context, entry.text, LOG.w - 66);
      context.fillStyle = PALETTE.text;
      for (let i = 0; i < lines.length; i += 1) {
        context.fillText(lines[i], LOG.x + 58, y + i * 18);
      }
      y += Math.max(18, lines.length * 18) + 10;
      if (y > LOG.y + LOG.h - 12) break;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(6, 10, 26, 0.96)';
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 14);
    context.stroke();
    text(title, VIEW.width / 2, y + 66, 46, accent || PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 118 + i * 32, 19, i === 0 ? PALETTE.text : PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 30, 20, PALETTE.amber, 'center', '700');
  }

  function drawField(state) {
    const camera = state.camera;
    const shakeX = state.shake > 0 ? Math.sin(state.elapsed * 61) * state.shake * 5 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.elapsed * 53) * state.shake * 5 : 0;
    context.save();
    context.translate(-shakeX, -shakeY);
    drawBackground(state, camera);
    drawStation(state, camera);
    for (const site of state.sites) drawSite(site, state, camera);
    drawAsteroids(state, camera);
    drawScanRing(state, camera);
    drawShip(state, camera);
    drawParticles(state, camera);
    context.restore();
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdropTop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    // The survey ring belongs to live play: on the title and game-over screens
    // the field is a backdrop, and a stale ring would read as clutter.
    if (screen === SCREEN_PLAY) drawSurveyProgress(state, state.camera);
    if (screen === SCREEN_TITLE) {
      drawPanel('STARLIGHT SALVAGE', [
        'Chart the Veyra Reach. Find 12 Starshards before the ion storm arrives.',
        'WASD / arrows — thrust · E — scan · dock at Haven Ring to refuel',
        best > 0 ? `Best survey yet: ${best} Starshards.` : 'Your first survey awaits, pilot.',
      ], 'Press Space or click to launch', PALETTE.cyan);
      return;
    }
    drawHud(state);
    drawMinimap(state);
    drawLog(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The storm waits for no one — but the game will.'], 'Press P to resume', PALETTE.cyan);
    } else if (screen === SCREEN_OVER) {
      if (state.status === 'won') {
        drawPanel('REACH CHARTED', [
          `All ${WIN_SHARDS} Starshards secured. The Kestrel comes home a hero.`,
          `Sites surveyed ${state.sites.filter((site) => site.surveyed).length} of 6 · ${Math.round(state.distance / 100) / 10}k flown · ${state.scansUsed} scans`,
        ], 'Press Space or click to fly again', PALETTE.green);
      } else {
        drawPanel('MISSION LOST', [state.reason, `Starshards ${state.shards} of ${WIN_SHARDS} · Sites ${state.sites.filter((site) => site.surveyed).length} of 6`], 'Press Space or click to try again', PALETTE.red);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** The view transform, for turning a click's pixels into field coordinates. */
    view: () => view,
    /** The scan button's rectangle in field coordinates. */
    scanButton: () => SCAN_BUTTON,
  };
}
