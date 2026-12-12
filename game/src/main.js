// TIDEBELL LABYRINTH — entry point. Wires input, sound, state and rendering
// into one requestAnimationFrame loop, routes keys and clicks per screen,
// and turns game events into synthesised sound.

import { VIEW } from './config.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import {
  createGame, startRun, updateRun, nextMaze, saveSettings, SCREEN,
} from './state.js';
import { isUnlocked } from './districts.js';
import {
  drawBackground, drawPlayfield, drawHudPanel, drawToastAndBanner,
  specFooter, playerScreenPos,
} from './render.js';
import {
  drawChart, drawLedger, drawDefeat, drawPause, drawHelp, drawSettings,
  screenButtons,
} from './screens.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const game = createGame();
const input = new Input(canvas);
const sound = new SoundEngine(game.settings);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const shotMode = shot ? applyShot(game, shot) : false;

function announce(text) {
  if (status) status.textContent = text;
}

function enterMaze(district, maze) {
  if (!isUnlocked(game.progress, district, maze)) {
    sound.trap();
    announce('That maze is locked. Escape the previous maze first.');
    return;
  }
  sound.ensure();
  sound.startMusic();
  sound.bell(false);
  startRun(game, district, maze);
  announce(`Entered ${game.run.district.name}. Ring ${game.run.maze.bellsRequired} bells to unlock the exit.`);
}

function handleAction(action) {
  const screen = game.screen;
  if (action === 'h' && screen !== SCREEN.HELP) {
    game.previousScreen = screen;
    game.screen = SCREEN.HELP;
    game.hintIndex += 1;
    sound.click();
    return;
  }
  if (action === 'o' && screen !== SCREEN.SETTINGS) {
    game.previousScreen = screen;
    game.screen = SCREEN.SETTINGS;
    sound.click();
    return;
  }
  if (screen === SCREEN.CHART) {
    const cursor = game.chartCursor;
    if (action === 'arrowleft' || action === 'a') cursor.maze = Math.max(0, cursor.maze - 1);
    else if (action === 'arrowright' || action === 'd') cursor.maze = Math.min(3, cursor.maze + 1);
    else if (action === 'arrowup' || action === 'w') cursor.district = Math.max(0, cursor.district - 1);
    else if (action === 'arrowdown' || action === 's') cursor.district = Math.min(11, cursor.district + 1);
    else if (action === 'enter' || action === ' ') enterMaze(cursor.district, cursor.maze);
    return;
  }
  if (screen === SCREEN.PLAY) {
    if (action === 'p' || action === 'escape') {
      game.screen = SCREEN.PAUSE;
      game.hintIndex += 1;
    } else if (action === 'm') {
      game.screen = SCREEN.CHART;
    } else if (action === 'r') {
      enterMaze(game.run.districtIndex, game.run.mazeIndex);
    }
    return;
  }
  if (screen === SCREEN.PAUSE) {
    if (action === 'p' || action === 'escape' || action === 'enter') game.screen = SCREEN.PLAY;
    else if (action === 'r') enterMaze(game.run.districtIndex, game.run.mazeIndex);
    else if (action === 'm') game.screen = SCREEN.CHART;
    return;
  }
  if (screen === SCREEN.LEDGER) {
    if (action === 'enter' || action === ' ') {
      const next = nextMaze(game);
      enterMaze(next.district, next.maze);
    } else if (action === 'r') {
      enterMaze(game.run.districtIndex, game.run.mazeIndex);
    } else if (action === 'm' || action === 'escape') {
      game.screen = SCREEN.CHART;
    }
    return;
  }
  if (screen === SCREEN.DEFEAT) {
    if (action === 'r' || action === 'enter') {
      enterMaze(game.run.districtIndex, game.run.mazeIndex);
    } else if (action === 'm' || action === 'escape') {
      game.screen = SCREEN.CHART;
    }
    return;
  }
  if (screen === SCREEN.HELP) {
    if (action === 'escape' || action === 'enter' || action === 'h') {
      game.screen = game.previousScreen || SCREEN.CHART;
    }
    return;
  }
  if (screen === SCREEN.SETTINGS) {
    const settings = game.settings;
    if (action === '1') settings.music = !settings.music;
    else if (action === '2') settings.sound = !settings.sound;
    else if (action === '3') settings.musicVolume = (settings.musicVolume + 0.25) % 1.25;
    else if (action === '4') settings.soundVolume = (settings.soundVolume + 0.25) % 1.25;
    else if (action === '5') settings.screenShake = !settings.screenShake;
    else if (action === '6') settings.minimapLabels = !settings.minimapLabels;
    else if (action === '7') settings.highContrastWater = !settings.highContrastWater;
    else if (action === 'escape' || action === 'enter' || action === 'o') {
      game.screen = game.previousScreen || SCREEN.CHART;
    } else {
      return;
    }
    saveSettings(settings);
    sound.applySettings(settings);
    sound.click();
  }
}

function handleClick(click) {
  sound.ensure();
  for (const button of screenButtons(game)) {
    if (click.x < button.x || click.x > button.x + button.width) continue;
    if (click.y < button.y || click.y > button.y + button.height) continue;
    const [kind, a, b] = button.id.split(':');
    if (kind === 'maze') {
      game.chartCursor = { district: Number(a), maze: Number(b) };
      enterMaze(Number(a), Number(b));
    } else if (button.id === 'help') {
      game.previousScreen = game.screen;
      game.screen = SCREEN.HELP;
    } else if (button.id === 'settings') {
      game.previousScreen = game.screen;
      game.screen = SCREEN.SETTINGS;
    } else if (button.id === 'back') {
      game.screen = game.previousScreen || SCREEN.CHART;
    } else if (button.id === 'resume') {
      game.screen = SCREEN.PLAY;
    } else if (button.id === 'retry' && game.run) {
      enterMaze(game.run.districtIndex, game.run.mazeIndex);
    } else if (button.id === 'next' && game.run) {
      if (game.screen === SCREEN.DEFEAT) {
        enterMaze(game.run.districtIndex, game.run.mazeIndex);
      } else {
        const next = nextMaze(game);
        enterMaze(next.district, next.maze);
      }
    } else if (button.id === 'chart') {
      game.screen = SCREEN.CHART;
    }
    sound.click();
    return;
  }
}

function drainEvents() {
  for (const event of game.events) {
    switch (event.kind) {
      case 'bell': sound.bell(false); break;
      case 'unlock': sound.unlock(); break;
      case 'gem': sound.gem(); break;
      case 'key': sound.key(); break;
      case 'gate': sound.gate(); break;
      case 'chest': sound.chest(); break;
      case 'scroll': sound.scroll(); break;
      case 'portal': sound.portal(); break;
      case 'trap': sound.trap(); break;
      case 'shrine': sound.shrine(); break;
      case 'hurt': sound.hurt(); break;
      case 'warning': sound.warning(); break;
      case 'locked': sound.trap(); break;
      case 'step': sound.step(event.inWater); break;
      case 'victory': sound.victory(); break;
      case 'defeat': sound.defeat(); break;
      default: break;
    }
  }
  game.events.length = 0;
}

function draw() {
  drawBackground(ctx, game);
  switch (game.screen) {
    case SCREEN.CHART:
      drawChart(ctx, game);
      break;
    case SCREEN.PLAY:
      drawPlayfield(ctx, game);
      drawHudPanel(ctx, game);
      drawToastAndBanner(ctx, game);
      break;
    case SCREEN.PAUSE:
      drawPlayfield(ctx, game);
      drawHudPanel(ctx, game);
      drawPause(ctx, game);
      break;
    case SCREEN.LEDGER:
      drawLedger(ctx, game);
      break;
    case SCREEN.DEFEAT:
      drawDefeat(ctx, game);
      break;
    case SCREEN.HELP:
      if (game.run && game.previousScreen === SCREEN.PLAY) {
        drawPlayfield(ctx, game);
        drawHudPanel(ctx, game);
      }
      drawHelp(ctx, game);
      break;
    case SCREEN.SETTINGS:
      if (game.run && game.previousScreen === SCREEN.PLAY) {
        drawPlayfield(ctx, game);
        drawHudPanel(ctx, game);
      }
      drawSettings(ctx, game);
      break;
    default:
      drawChart(ctx, game);
      break;
  }
  specFooter(ctx, game);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!shotMode) {
    game.time += dt;
    for (const action of input.takeActions()) handleAction(action);
    const click = input.takeClick();
    if (click) handleClick(click);
    if (game.screen === SCREEN.PLAY && game.run) {
      updateRun(game, input.movement(playerScreenPos(game)), dt);
    }
    game.particles.update(dt);
    game.toastTimer = Math.max(0, game.toastTimer - dt);
    game.bannerTimer = Math.max(0, game.bannerTimer - dt);
    game.shake = game.settings.screenShake
      ? Math.max(0, game.shake - dt * 1.8)
      : 0;
    drainEvents();
  }
  draw();
  window.requestAnimationFrame(frame);
}

announce('Tidebell Labyrinth. Choose a maze on the district chart, then ring the drowned bells to hold back the tide.');
window.requestAnimationFrame(frame);
