// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over. A scan is a one-shot flag the loop hands the
// world on its next step, so a press between two frames is never lost.
//
// ?seed=N fixes the starfield and the rocks. ?shot=start|play|scan|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady (and data-shot-ready on the page) for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_LOWFUEL, EVENT_LOSE, EVENT_REFUEL, EVENT_SCAN, EVENT_SURVEYED, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      document.documentElement.setAttribute('data-shot-ready', '1');
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wantScan = false;
  let wasThrusting = false;

  // The first gesture unlocks audio on this browser.
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each find.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    wantScan = false;
    screen = SCREEN_PLAY;
    announce('Playing. Find 12 Starshards before the ion storm arrives.');
  }

  function endGame(won) {
    screen = SCREEN_OVER;
    if (world.state.shards > best) {
      best = world.state.shards;
      saveBest(best);
    }
    audio.setThrust(0);
    if (won) {
      audio.fanfare();
      announce(`Reach charted. ${world.state.shards} Starshards. Best ${best}.`);
    } else {
      audio.descent();
      announce(`Mission lost. ${world.state.reason} Starshards ${world.state.shards}.`);
    }
  }

  /** A click's CSS pixels, turned into the 1280x720 field's coordinates. */
  function toField(click) {
    const view = renderer.view();
    return { x: (click.x - view.x) / view.scale, y: (click.y - view.y) / view.scale };
  }

  function handleClick() {
    const click = input.takeClick();
    if (click === null) return;
    const point = toField(click);
    if (screen === SCREEN_PLAY) {
      const button = renderer.scanButton();
      if (point.x >= button.x && point.x <= button.x + button.w && point.y >= button.y && point.y <= button.y + button.h) {
        wantScan = true;
      }
      return;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_SCAN && screen === SCREEN_PLAY) wantScan = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(0);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, false, true);
      return;
    }
    const thrust = input.thrust();
    const scan = wantScan;
    wantScan = false;
    const events = world.step(STEP, thrust, scan, false);
    const thrusting = world.state.ship.thrusting;
    if (thrusting !== wasThrusting) {
      audio.setThrust(thrusting ? 1 : 0);
      wasThrusting = thrusting;
    }
    if (events & EVENT_SURVEYED) {
      audio.chime();
      announce(`Surveyed. ${world.state.shards} Starshards.`);
    }
    if (events & EVENT_SCAN) audio.ping();
    if (events & EVENT_HIT) audio.thud();
    if (events & EVENT_LOWFUEL) audio.alarm(world.state.elapsed);
    if (events & EVENT_REFUEL && world.state.refuelling) announce('Refuelling.');
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_LOSE) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClick();
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the storm arrive unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(0);
      announce('Paused.');
    }
  });

  announce('Starlight Salvage. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
