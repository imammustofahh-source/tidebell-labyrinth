// Rendering: the playfield with its flooded corridors and fog, the chart
// panel with the fog-of-war minimap that fills as you explore, the HUD with
// the timed and counted run, and the spec footer strip with big live counts
// that appears on every screen.

import {
  VIEW, TILE, COLORS, FONTS, formatTime, formatNumber, clamp,
} from './config.js';
import { cellIndex } from './pathfinding.js';
import { sentryType, BUFF_INFO, interactableCounts } from './entities.js';
import { tideStateLabel } from './tide.js';
import { exploredPercent, revealRadius } from './state.js';
import { loreLineCount } from './lore.js';

export function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export function panelBox(ctx, x, y, width, height, fill = COLORS.panel) {
  ctx.save();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function drawBackground(ctx, game) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#0b1520');
  gradient.addColorStop(0.6, '#081019');
  gradient.addColorStop(1, '#050a10');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Drifting harbour motes behind every screen.
  ctx.save();
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 173.3) % VIEW.width) + Math.sin(game.time * 0.3 + i) * 8;
    const y = ((i * 97.7) % VIEW.height) + Math.cos(game.time * 0.22 + i * 1.7) * 6;
    ctx.globalAlpha = 0.1 + (i % 5) * 0.035;
    ctx.fillStyle = i % 4 === 0 ? COLORS.brassBright : COLORS.tideBright;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function specFooter(ctx, game, extra = {}) {
  const y = VIEW.height - VIEW.footerHeight;
  ctx.save();
  ctx.fillStyle = '#0a141f';
  ctx.fillRect(0, y, VIEW.width, VIEW.footerHeight);
  ctx.fillStyle = COLORS.brass;
  ctx.fillRect(0, y, VIEW.width, 2);
  const run = game.run;
  const counts = run ? interactableCounts(run.maze) : null;
  const stats = [
    { value: '48', label: 'SEEDED MAZES' },
    { value: '12', label: 'DISTRICTS' },
    { value: '9', label: 'SENTRY KINDS' },
    { value: '4', label: 'ESCAPE RANKS' },
    { value: counts ? String(counts.total) : '150+', label: 'IN THIS MAZE' },
    { value: run ? `${run.bellsRung}/${run.maze.bellsRequired}` : '0/3', label: 'BELLS RUNG' },
    { value: run ? String(run.gemsCollected) : '0', label: 'GEMS' },
    { value: run ? `${exploredPercent(run)}%` : '0%', label: 'CHARTED' },
    { value: formatNumber(loreLineCount()), label: 'LORE LINES' },
  ];
  if (extra.replaceLast) stats[stats.length - 1] = extra.replaceLast;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.brassBright;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('TIDEBELL', 16, y + 25);
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText('LABYRINTH', 16, y + 44);
  const startX = 128;
  const slotWidth = (VIEW.width - startX - 12) / stats.length;
  stats.forEach((stat, i) => {
    const x = startX + i * slotWidth;
    if (i > 0) {
      ctx.fillStyle = COLORS.panelEdge;
      ctx.fillRect(x - 7, y + 10, 1, VIEW.footerHeight - 20);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = FONTS.footerNumber;
    ctx.fillText(stat.value, x, y + 30);
    ctx.fillStyle = COLORS.parchmentDim;
    ctx.font = '700 9.5px Georgia, serif';
    ctx.fillText(stat.label, x + 1, y + 47);
  });
  ctx.restore();
}

export function cameraProject(game) {
  const run = game.run;
  const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 14 : 0;
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 14 : 0;
  const halfW = VIEW.playWidth / 2 / TILE;
  const halfH = VIEW.playHeight / 2 / TILE;
  const camX = clamp(run.camera.x, Math.min(halfW, run.maze.cols / 2), Math.max(run.maze.cols - halfW, run.maze.cols / 2));
  const camY = clamp(run.camera.y, Math.min(halfH, run.maze.rows / 2), Math.max(run.maze.rows - halfH, run.maze.rows / 2));
  const originX = VIEW.playWidth / 2 - camX * TILE + shakeX;
  const originY = VIEW.playHeight / 2 - camY * TILE + shakeY;
  return {
    originX,
    originY,
    project(x, y) {
      return { x: originX + x * TILE, y: originY + y * TILE };
    },
  };
}

export function playerScreenPos(game) {
  if (!game.run) return null;
  const { project } = cameraProject(game);
  return project(game.run.player.x, game.run.player.y);
}

function drawCellFloor(ctx, game, x, y, sx, sy) {
  const run = game.run;
  const maze = run.maze;
  const palette = run.district.palette;
  const idx = cellIndex(maze, x, y);
  ctx.fillStyle = (x + y) % 2 === 0 ? palette.floor : palette.floorAlt;
  ctx.fillRect(sx, sy, TILE, TILE);
  const elevation = maze.elevation[idx];
  if (elevation > 6.4) {
    ctx.fillStyle = 'rgba(255,243,214,0.10)';
    ctx.fillRect(sx, sy, TILE, TILE);
  } else if (elevation < 2.2) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(sx, sy, TILE, TILE);
  }
  // Stone seams and the odd carved shell.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
  const hash = (x * 31 + y * 57) % 13;
  if (hash === 0) {
    ctx.strokeStyle = 'rgba(232,220,192,0.16)';
    ctx.beginPath();
    ctx.arc(sx + TILE / 2, sy + TILE / 2, 5, 0.4, Math.PI * 1.5);
    ctx.stroke();
  }
  if (maze.flooded[idx]) {
    const depth = maze.floodDepth[idx];
    const alpha = clamp(0.38 + depth * 0.16, 0.38, 0.82);
    const wave = Math.sin(game.time * 2.4 + x * 0.9 + y * 0.6) * 2;
    ctx.fillStyle = game.settings.highContrastWater
      ? `rgba(40,160,255,${alpha})`
      : `rgba(36,110,160,${alpha})`;
    ctx.fillRect(sx, sy + 3 + wave * 0.4, TILE, TILE - 3);
    ctx.strokeStyle = 'rgba(160,225,255,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let px = 0; px <= TILE; px += 6) {
      const py = sy + 6 + Math.sin(game.time * 3 + (sx + px) * 0.09) * 1.8;
      if (px === 0) ctx.moveTo(sx + px, py);
      else ctx.lineTo(sx + px, py);
    }
    ctx.stroke();
    if ((x * 7 + y * 11) % 9 === 0) {
      ctx.fillStyle = 'rgba(220,245,255,0.55)';
      ctx.beginPath();
      ctx.arc(sx + 9 + ((x * 13) % 16), sy + 12 + Math.sin(game.time * 2 + x) * 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWalls(ctx, game, x, y, sx, sy) {
  const maze = game.run.maze;
  const palette = game.run.district.palette;
  const walls = maze.walls[cellIndex(maze, x, y)];
  ctx.lineCap = 'square';
  const drawSegment = (x1, y1, x2, y2) => {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 2);
    ctx.lineTo(x2, y2 + 2);
    ctx.stroke();
    ctx.strokeStyle = palette.wall;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = palette.wallTop;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 2);
    ctx.lineTo(x2, y2 - 2);
    ctx.stroke();
  };
  if (walls & 1) drawSegment(sx - 2, sy, sx + TILE + 2, sy);
  if (walls & 4) drawSegment(sx - 2, sy + TILE, sx + TILE + 2, sy + TILE);
  if (walls & 8) drawSegment(sx, sy - 2, sx, sy + TILE + 2);
  if (walls & 2) drawSegment(sx + TILE, sy - 2, sx + TILE, sy + TILE + 2);
}

function drawBell(ctx, game, bell, sx, sy) {
  const cx = sx + TILE / 2;
  const cy = sy + TILE / 2;
  const bob = Math.sin(game.time * 2 + bell.id * 1.7) * 1.6;
  ctx.save();
  if (!bell.rung) {
    const pulse = 15 + Math.sin(game.time * 3.2 + bell.id) * 3.5;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, pulse + 12);
    glow.addColorStop(0, 'rgba(255,217,122,0.5)');
    glow.addColorStop(1, 'rgba(255,217,122,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, pulse + 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#4a3820';
  ctx.fillRect(cx - 13, cy - 15 + bob, 26, 5);
  ctx.fillStyle = bell.rung ? '#8a6f35' : '#e8b64d';
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 11 + bob);
  ctx.quadraticCurveTo(cx - 11, cy - 2 + bob, cx - 12, cy + 8 + bob);
  ctx.lineTo(cx + 12, cy + 8 + bob);
  ctx.quadraticCurveTo(cx + 11, cy - 2 + bob, cx + 4, cy - 11 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = bell.rung ? '#6e5626' : '#c98f2b';
  ctx.fillRect(cx - 13, cy + 8 + bob, 26, 4);
  ctx.beginPath();
  ctx.arc(cx, cy + 15 + bob, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = bell.rung ? '#5c4a22' : '#ffd97a';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(cx - 6, cy - 8 + bob, 3, 13);
  ctx.restore();
}

function drawExit(ctx, game, sx, sy) {
  const run = game.run;
  const cx = sx + TILE / 2;
  const cy = sy + TILE / 2;
  const open = run.exitUnlocked;
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 44);
  glow.addColorStop(0, open ? 'rgba(127,208,138,0.55)' : 'rgba(228,87,61,0.4)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 28, sy - 28, TILE + 56, TILE + 56);
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(sx + 3, sy + 2, TILE - 6, TILE - 2);
  ctx.fillStyle = open ? '#3f7a4a' : '#6e3a30';
  const doorShift = open ? 9 : 0;
  ctx.fillRect(sx + 6 - doorShift, sy + 5, (TILE - 12) / 2, TILE - 7);
  ctx.fillRect(sx + TILE / 2 + doorShift, sy + 5, (TILE - 12) / 2, TILE - 7);
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 4, sy + 3, TILE - 8, TILE - 5);
  ctx.fillStyle = open ? COLORS.good : COLORS.danger;
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a1018';
  ctx.font = '700 9px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'OPEN' : 'EXIT', cx, cy + 1.5);
  // Flag so the exit reads from across the fog.
  ctx.strokeStyle = COLORS.parchment;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, sy + 2);
  ctx.lineTo(cx, sy - 20);
  ctx.stroke();
  ctx.fillStyle = open ? COLORS.good : COLORS.danger;
  const wave = Math.sin(game.time * 5) * 2;
  ctx.beginPath();
  ctx.moveTo(cx, sy - 20);
  ctx.lineTo(cx + 17, sy - 15 + wave);
  ctx.lineTo(cx, sy - 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawItem(ctx, game, kind, sx, sy, data) {
  const cx = sx + TILE / 2;
  const cy = sy + TILE / 2;
  const bob = Math.sin(game.time * 3 + sx * 0.05 + sy * 0.03) * 1.8;
  ctx.save();
  ctx.textAlign = 'center';
  switch (kind) {
    case 'gem': {
      ctx.fillStyle = data.color;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8 + bob);
      ctx.lineTo(cx + 6, cy + bob);
      ctx.lineTo(cx, cy + 8 + bob);
      ctx.lineTo(cx - 6, cy + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8 + bob);
      ctx.lineTo(cx + 3, cy - 1 + bob);
      ctx.lineTo(cx - 3, cy - 1 + bob);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'key': {
      ctx.strokeStyle = data.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx - 5, cy + bob, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 1, cy + bob);
      ctx.lineTo(cx + 11, cy + bob);
      ctx.moveTo(cx + 7, cy + bob);
      ctx.lineTo(cx + 7, cy + 5 + bob);
      ctx.moveTo(cx + 11, cy + bob);
      ctx.lineTo(cx + 11, cy + 6 + bob);
      ctx.stroke();
      break;
    }
    case 'gate': {
      ctx.fillStyle = 'rgba(10,16,24,0.72)';
      ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = data.color;
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(sx + 7 + i * 7, sy + 4);
        ctx.lineTo(sx + 7 + i * 7, sy + TILE - 4);
        ctx.stroke();
      }
      ctx.fillStyle = data.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0a1018';
      ctx.beginPath();
      ctx.arc(cx, cy - 1, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 1, cy, 2, 4);
      break;
    }
    case 'torch': {
      ctx.fillStyle = '#4a3820';
      ctx.fillRect(cx - 2, cy - 2, 4, 13);
      const flame = data.lit ? 1 : 0.35;
      const flicker = Math.sin(game.time * 11 + sx) * 1.6;
      const glow = ctx.createRadialGradient(cx, cy - 7, 1, cx, cy - 7, 26 * flame);
      glow.addColorStop(0, `rgba(255,179,71,${0.55 * flame})`);
      glow.addColorStop(1, 'rgba(255,179,71,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy - 7, 26 * flame, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = data.lit ? '#ffb347' : '#6e5a3a';
      ctx.beginPath();
      ctx.ellipse(cx + flicker * 0.4, cy - 8, 4.4 * flame + 1, 8 * flame + 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (data.lit) {
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 6, 2.2, 4.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'shrine': {
      ctx.fillStyle = '#33404f';
      ctx.fillRect(sx + 6, sy + TILE - 9, TILE - 12, 6);
      ctx.fillRect(sx + 10, sy + 12, 4, TILE - 21);
      ctx.fillRect(sx + TILE - 14, sy + 12, 4, TILE - 21);
      ctx.fillRect(sx + 6, sy + 7, TILE - 12, 5);
      ctx.fillStyle = data.color;
      const pulse = data.used ? 0.35 : 0.8 + Math.sin(game.time * 3.4) * 0.2;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0a1018';
      ctx.font = '700 10px Georgia, serif';
      ctx.fillText('✦', cx, cy + 4.5);
      break;
    }
    case 'trap': {
      if (!data.revealed) {
        ctx.fillStyle = 'rgba(232,220,192,0.14)';
        ctx.beginPath();
        ctx.arc(cx - 6, cy + 4, 2, 0, Math.PI * 2);
        ctx.arc(cx + 5, cy - 3, 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = data.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = data.color;
        ctx.font = '700 12px Georgia, serif';
        ctx.fillText('✕', cx, cy + 4);
      }
      break;
    }
    case 'chest': {
      ctx.fillStyle = data.opened ? '#4a3820' : '#7a5526';
      ctx.fillRect(sx + 6, cy - 2, TILE - 12, 13);
      ctx.fillStyle = data.opened ? '#5c452a' : '#96682e';
      ctx.beginPath();
      ctx.arc(cx, cy - 2, (TILE - 12) / 2, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = COLORS.brass;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 6, cy - 2, TILE - 12, 13);
      ctx.fillStyle = COLORS.brassBright;
      ctx.fillRect(cx - 3, cy - 4, 6, 8);
      break;
    }
    case 'scroll': {
      ctx.fillStyle = '#e8dcc0';
      ctx.save();
      ctx.translate(cx, cy + bob * 0.5);
      ctx.rotate(-0.35);
      ctx.fillRect(-9, -5, 18, 10);
      ctx.fillStyle = '#b9ac8d';
      ctx.fillRect(-9, -5, 3, 10);
      ctx.fillRect(6, -5, 3, 10);
      ctx.strokeStyle = '#7a6a4a';
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-4, -2 + i * 3);
        ctx.lineTo(4, -2 + i * 3);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'portal': {
      const colors = ['#a678e8', '#6fd3f2', '#e87fa8', '#7fd08a'];
      const color = colors[data.pairId % colors.length];
      for (let ring = 0; ring < 3; ring += 1) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.85 - ring * 0.22;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 11 - ring * 3, 14 - ring * 3.4,
          Math.sin(game.time * 2 + ring) * 0.24, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.font = '700 11px Georgia, serif';
      ctx.fillText(String(data.pairId + 1), cx, cy + 4);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function drawSentry(ctx, game, sentry, project) {
  const type = sentryType(sentry.typeId);
  const pos = project(sentry.px, sentry.py);
  const bob = Math.sin(game.time * 5 + sentry.phase) * 1.6;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 12, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const hunting = sentry.state === 'hunt' || sentry.state === 'strike' || sentry.state === 'charge';
  if (hunting) {
    ctx.strokeStyle = COLORS.danger;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y + bob, 17 + Math.sin(game.time * 7) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = type.color;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,16,24,0.88)';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = type.color;
  ctx.font = '700 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(type.glyph, pos.x, pos.y + bob + 5);
  // Eyes toward the player when hunting.
  if (hunting) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px Georgia, serif';
    ctx.fillText('!', pos.x, pos.y + bob - 17);
  }
  ctx.restore();
}

function drawPlayer(ctx, game, project) {
  const run = game.run;
  const player = run.player;
  const pos = project(player.x, player.y);
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 2.4 : Math.sin(game.time * 2.2) * 0.8;
  ctx.save();
  if (player.invulnerable > 0 && Math.floor(game.time * 10) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  const glowRadius = 66 + revealRadius(run) * 9;
  const glow = ctx.createRadialGradient(pos.x, pos.y, 4, pos.x, pos.y, glowRadius);
  glow.addColorStop(0, 'rgba(255,217,122,0.34)');
  glow.addColorStop(0.55, 'rgba(255,179,71,0.12)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, glowRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 13, 12, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Keeper's oilskin coat.
  ctx.fillStyle = '#c9862b';
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y - 12 - bob);
  ctx.quadraticCurveTo(pos.x + 12, pos.y - 4 - bob, pos.x + 10, pos.y + 12);
  ctx.lineTo(pos.x - 10, pos.y + 12);
  ctx.quadraticCurveTo(pos.x - 12, pos.y - 4 - bob, pos.x, pos.y - 12 - bob);
  ctx.fill();
  ctx.fillStyle = '#a86a1e';
  ctx.fillRect(pos.x - 10, pos.y + 6, 20, 3);
  // Head and sou'wester hat.
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - 13 - bob, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a1a';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y - 17 - bob, 10.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(pos.x - 6, pos.y - 23 - bob, 12, 6);
  // Lantern in the facing hand.
  const handX = pos.x + (player.facing === 3 ? -15 : 15);
  const handY = pos.y + 1 - bob;
  ctx.strokeStyle = '#4a3820';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pos.x + (player.facing === 3 ? -8 : 8), pos.y - 2 - bob);
  ctx.lineTo(handX, handY - 6);
  ctx.stroke();
  const lanternGlow = ctx.createRadialGradient(handX, handY, 1, handX, handY, 24);
  lanternGlow.addColorStop(0, 'rgba(255,233,168,0.9)');
  lanternGlow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = lanternGlow;
  ctx.beginPath();
  ctx.arc(handX, handY, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(handX - 4, handY - 6, 8, 11);
  ctx.strokeStyle = '#4a3820';
  ctx.strokeRect(handX - 4, handY - 6, 8, 11);
  if (run.buffs.ward > 0) {
    ctx.strokeStyle = 'rgba(232,127,168,0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - 4, 21 + Math.sin(game.time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPlayfield(ctx, game) {
  const run = game.run;
  const maze = run.maze;
  const { originX, originY, project } = cameraProject(game);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW.playWidth, VIEW.playHeight);
  ctx.clip();
  ctx.fillStyle = '#05090f';
  ctx.fillRect(0, 0, VIEW.playWidth, VIEW.playHeight);
  const minCellX = Math.max(0, Math.floor(-originX / TILE) - 1);
  const maxCellX = Math.min(maze.cols - 1, Math.ceil((VIEW.playWidth - originX) / TILE) + 1);
  const minCellY = Math.max(0, Math.floor(-originY / TILE) - 1);
  const maxCellY = Math.min(maze.rows - 1, Math.ceil((VIEW.playHeight - originY) / TILE) + 1);
  for (let y = minCellY; y <= maxCellY; y += 1) {
    for (let x = minCellX; x <= maxCellX; x += 1) {
      drawCellFloor(ctx, game, x, y, originX + x * TILE, originY + y * TILE);
    }
  }
  const inView = (x, y) => x >= minCellX - 1 && x <= maxCellX + 1 && y >= minCellY - 1 && y <= maxCellY + 1;
  const cellPos = (x, y) => ({ sx: originX + x * TILE, sy: originY + y * TILE });
  for (const torch of maze.torches) {
    if (inView(torch.x, torch.y)) {
      const { sx, sy } = cellPos(torch.x, torch.y);
      drawItem(ctx, game, 'torch', sx, sy, torch);
    }
  }
  for (const portal of maze.portals) {
    if (inView(portal.x, portal.y)) {
      const { sx, sy } = cellPos(portal.x, portal.y);
      drawItem(ctx, game, 'portal', sx, sy, portal);
    }
  }
  for (const trap of maze.traps) {
    if (inView(trap.x, trap.y)) {
      const { sx, sy } = cellPos(trap.x, trap.y);
      drawItem(ctx, game, 'trap', sx, sy, trap);
    }
  }
  for (const gem of maze.gems) {
    if (!gem.taken && inView(gem.x, gem.y)) {
      const { sx, sy } = cellPos(gem.x, gem.y);
      drawItem(ctx, game, 'gem', sx, sy, gem);
    }
  }
  for (const scroll of maze.scrolls) {
    if (!scroll.read && inView(scroll.x, scroll.y)) {
      const { sx, sy } = cellPos(scroll.x, scroll.y);
      drawItem(ctx, game, 'scroll', sx, sy, scroll);
    }
  }
  for (const chest of maze.chests) {
    if (inView(chest.x, chest.y)) {
      const { sx, sy } = cellPos(chest.x, chest.y);
      drawItem(ctx, game, 'chest', sx, sy, chest);
    }
  }
  for (const shrine of maze.shrines) {
    if (inView(shrine.x, shrine.y)) {
      const { sx, sy } = cellPos(shrine.x, shrine.y);
      drawItem(ctx, game, 'shrine', sx, sy, shrine);
    }
  }
  for (const key of maze.keys) {
    if (!key.taken && inView(key.x, key.y)) {
      const { sx, sy } = cellPos(key.x, key.y);
      drawItem(ctx, game, 'key', sx, sy, key);
    }
  }
  for (const gate of maze.gates) {
    if (!gate.open && inView(gate.x, gate.y)) {
      const { sx, sy } = cellPos(gate.x, gate.y);
      drawItem(ctx, game, 'gate', sx, sy, gate);
    }
  }
  for (const bell of maze.bells) {
    if (inView(bell.x, bell.y)) {
      const { sx, sy } = cellPos(bell.x, bell.y);
      drawBell(ctx, game, bell, sx, sy);
    }
  }
  if (inView(maze.exit.x, maze.exit.y)) {
    const { sx, sy } = cellPos(maze.exit.x, maze.exit.y);
    drawExit(ctx, game, sx, sy);
  }
  // Start marker.
  if (inView(maze.start.x, maze.start.y)) {
    const { sx, sy } = cellPos(maze.start.x, maze.start.y);
    ctx.strokeStyle = 'rgba(127,208,138,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx + TILE / 2, sy + TILE / 2, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.good;
    ctx.font = '700 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('START', sx + TILE / 2, sy + TILE / 2 + 3);
  }
  for (let y = minCellY; y <= maxCellY; y += 1) {
    for (let x = minCellX; x <= maxCellX; x += 1) {
      drawWalls(ctx, game, x, y, originX + x * TILE, originY + y * TILE);
    }
  }
  for (const sentry of maze.sentries) {
    if (inView(Math.floor(sentry.px), Math.floor(sentry.py))) {
      drawSentry(ctx, game, sentry, project);
    }
  }
  drawPlayer(ctx, game, project);
  game.particles.draw(ctx, project, TILE);

  // Fog of war over the playfield: unexplored stone is near-black, explored
  // but distant corridors are dimmed to chart-memory.
  const radius = revealRadius(run);
  for (let y = minCellY; y <= maxCellY; y += 1) {
    for (let x = minCellX; x <= maxCellX; x += 1) {
      const explored = run.explored[cellIndex(maze, x, y)];
      const distance = Math.hypot(x - run.player.cellX, y - run.player.cellY);
      let alpha = 0;
      if (!explored) alpha = distance <= radius ? 0.42 : 0.76;
      else if (distance > radius + 2.5) alpha = 0.3;
      else if (distance > radius) alpha = 0.18;
      if (alpha > 0) {
        ctx.fillStyle = `rgba(4,8,13,${alpha})`;
        ctx.fillRect(originX + x * TILE, originY + y * TILE, TILE, TILE);
      }
    }
  }
  // Vignette.
  const vignette = ctx.createRadialGradient(
    VIEW.playWidth / 2, VIEW.playHeight / 2, VIEW.playHeight * 0.42,
    VIEW.playWidth / 2, VIEW.playHeight / 2, VIEW.playHeight * 0.86,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.playWidth, VIEW.playHeight);
  ctx.restore();
}

export function drawMinimap(ctx, game, x, y, width, height, options = {}) {
  const run = game.run;
  const maze = run.maze;
  const palette = run.district.palette;
  const cellW = width / maze.cols;
  const cellH = height / maze.rows;
  ctx.save();
  ctx.fillStyle = '#060d15';
  roundRect(ctx, x - 4, y - 4, width + 8, height + 8, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      const idx = cellIndex(maze, cx, cy);
      const explored = options.revealAll || run.explored[idx];
      const px = x + cx * cellW;
      const py = y + cy * cellH;
      if (!explored) {
        ctx.fillStyle = (cx + cy) % 2 === 0 ? '#0a141f' : '#0c1824';
        ctx.fillRect(px, py, cellW, cellH);
        continue;
      }
      ctx.fillStyle = maze.flooded[idx] ? '#1f5f8f' : palette.floorAlt;
      ctx.fillRect(px, py, cellW, cellH);
      const walls = maze.walls[idx];
      ctx.fillStyle = palette.wallTop;
      if (walls & 1) ctx.fillRect(px, py, cellW, 1.4);
      if (walls & 4) ctx.fillRect(px, py + cellH - 1.4, cellW, 1.4);
      if (walls & 8) ctx.fillRect(px, py, 1.4, cellH);
      if (walls & 2) ctx.fillRect(px + cellW - 1.4, py, 1.4, cellH);
    }
  }
  const dot = (cx, cy, color, size = 3) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + (cx + 0.5) * cellW, y + (cy + 0.5) * cellH, size, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const bell of maze.bells) {
    if (options.revealAll || run.explored[cellIndex(maze, bell.x, bell.y)]) {
      dot(bell.x, bell.y, bell.rung ? '#8a6f35' : COLORS.brassBright, 3.4);
    }
  }
  for (const gate of maze.gates) {
    if (!gate.open) dot(gate.x, gate.y, gate.color, 2.6);
  }
  for (const sentry of maze.sentries) {
    if (options.revealAll || run.explored[cellIndex(maze, sentry.x, sentry.y)]) {
      dot(sentry.x, sentry.y, COLORS.danger, 2.4);
    }
  }
  // The exit is always charted: worth finding, and the brief demands it.
  dot(maze.exit.x, maze.exit.y, run.exitUnlocked ? COLORS.good : COLORS.danger, 4.4);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x + (maze.exit.x + 0.5) * cellW, y + (maze.exit.y + 0.5) * cellH, 6.4, 0, Math.PI * 2);
  ctx.stroke();
  if (game.settings.minimapLabels) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 9px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('EXIT', x + (maze.exit.x + 0.5) * cellW - 8, y + (maze.exit.y + 0.5) * cellH + 3);
  }
  dot(maze.start.x, maze.start.y, COLORS.good, 2.6);
  const playerX = x + run.player.x * cellW;
  const playerY = y + run.player.y * cellH;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(playerX, playerY, 3.6 + Math.sin(game.time * 5) * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(playerX, playerY, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHearts(ctx, x, y, hearts, maxHearts = 5) {
  ctx.save();
  ctx.font = '17px Georgia, serif';
  ctx.textAlign = 'left';
  for (let i = 0; i < maxHearts; i += 1) {
    ctx.fillStyle = i < hearts ? '#ff5a6e' : 'rgba(255,255,255,0.16)';
    ctx.fillText('♥', x + i * 20, y);
  }
  ctx.restore();
}

export function drawHudPanel(ctx, game) {
  const run = game.run;
  const maze = run.maze;
  const x = VIEW.panelX;
  ctx.save();
  ctx.fillStyle = '#0a141f';
  ctx.fillRect(x, 0, VIEW.panelWidth, VIEW.playHeight);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(x, 0, 2, VIEW.playHeight);
  const innerX = x + 16;
  const innerWidth = VIEW.panelWidth - 32;

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.brassBright;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(run.district.name.toUpperCase(), innerX, 30);
  ctx.fillStyle = COLORS.parchment;
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText(`${mazeNameOf(run)} · Maze ${run.districtIndex * 4 + run.mazeIndex + 1} of 48`, innerX, 51);

  // Timed + counted run, big and unmissable.
  panelBox(ctx, innerX, 62, innerWidth, 74);
  const stat = (sx, label, value, color = '#ffffff') => {
    ctx.fillStyle = COLORS.parchmentDim;
    ctx.font = '700 10px Georgia, serif';
    ctx.fillText(label, sx, 82);
    ctx.fillStyle = color;
    ctx.font = FONTS.bigNumber;
    ctx.fillText(value, sx, 116);
  };
  stat(innerX + 14, 'TIME', formatTime(run.timer));
  stat(innerX + 118, 'STEPS', formatNumber(run.steps));
  stat(innerX + 226, 'SCORE', formatNumber(run.score), COLORS.brassBright);
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = FONTS.tiny;
  ctx.fillText(`par ${formatTime(maze.parTime)} · ${maze.parSteps} steps`, innerX + 14, 131);

  drawHearts(ctx, innerX + 2, 162, run.player.hearts);
  ctx.fillStyle = COLORS.parchment;
  ctx.font = FONTS.small;
  ctx.fillText(`Bells ${run.bellsRung}/${maze.bellsRequired}`, innerX + 108, 162);
  ctx.fillStyle = COLORS.tideBright;
  ctx.fillText(`◆ Gems ${run.gemsCollected}/${maze.gems.length}`, innerX + 186, 162);
  ctx.fillStyle = run.exitUnlocked ? COLORS.good : COLORS.danger;
  ctx.font = '700 12px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(run.exitUnlocked ? 'EXIT OPEN →' : 'EXIT SEALED', innerX + innerWidth, 162);
  ctx.textAlign = 'left';

  // Tide gauge.
  const gaugeY = 176;
  panelBox(ctx, innerX, gaugeY, innerWidth, 58);
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 10px Georgia, serif';
  ctx.fillText('THE TIDE', innerX + 12, gaugeY + 18);
  ctx.fillStyle = run.tide.level > 5.5 ? COLORS.danger : COLORS.tideBright;
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(tideStateLabel(run.tide), innerX + innerWidth - 12, gaugeY + 18);
  ctx.textAlign = 'left';
  const barX = innerX + 12;
  const barWidth = innerWidth - 24;
  const barY = gaugeY + 26;
  ctx.fillStyle = '#12222f';
  roundRect(ctx, barX, barY, barWidth, 14, 6);
  ctx.fill();
  const tideFraction = clamp((run.tide.level + 1.2) / 10.7, 0, 1);
  const gradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  gradient.addColorStop(0, '#2e7fa8');
  gradient.addColorStop(0.7, '#2e6fd8');
  gradient.addColorStop(1, '#e4573d');
  ctx.fillStyle = gradient;
  roundRect(ctx, barX, barY, Math.max(10, barWidth * tideFraction), 14, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let mark = 0; mark <= 9; mark += 3) {
    const markX = barX + barWidth * ((mark + 1.2) / 10.7);
    ctx.fillRect(markX, barY + 2, 1.4, 10);
  }
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = FONTS.tiny;
  ctx.fillText(
    `level ${run.tide.level.toFixed(1)} · ${run.tide.floodedPercent || 0}% of corridors flooded`
    + (run.tide.holdTimer > 0 ? ` · held ${run.tide.holdTimer.toFixed(0)}s` : ''),
    barX, gaugeY + 53,
  );

  // Fog-of-war chart.
  const mapY = 248;
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 10px Georgia, serif';
  ctx.fillText(`FOG CHART — ${exploredPercent(run)}% EXPLORED`, innerX, mapY - 6);
  const mapHeight = Math.min(216, innerWidth * (maze.rows / maze.cols));
  drawMinimap(ctx, game, innerX, mapY, innerWidth, mapHeight);

  let cursorY = mapY + mapHeight + 24;
  // Buffs and inventory.
  const activeBuffs = Object.entries(run.buffs).filter(([, seconds]) => seconds > 0);
  if (activeBuffs.length > 0) {
    let buffX = innerX;
    for (const [buff, seconds] of activeBuffs) {
      const info = BUFF_INFO[buff];
      if (!info) continue;
      const label = `${info.icon} ${info.label} ${Math.ceil(seconds)}s`;
      ctx.font = '700 11px Georgia, serif';
      const width = ctx.measureText(label).width + 16;
      if (buffX + width > innerX + innerWidth) break;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(ctx, buffX, cursorY - 14, width, 20, 9);
      ctx.fill();
      ctx.fillStyle = info.color;
      ctx.fillText(label, buffX + 8, cursorY);
      buffX += width + 6;
    }
    cursorY += 26;
  }
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 10px Georgia, serif';
  ctx.fillText('SATCHEL', innerX, cursorY);
  cursorY += 16;
  ctx.font = FONTS.small;
  if (run.inventory.length === 0) {
    ctx.fillStyle = 'rgba(185,172,141,0.6)';
    ctx.fillText('Empty but for hope and dry matches.', innerX, cursorY);
    cursorY += 17;
  } else {
    const shown = run.inventory.slice(-4);
    for (const item of shown) {
      ctx.fillStyle = item.color;
      ctx.fillText('◆', innerX, cursorY);
      ctx.fillStyle = COLORS.parchment;
      ctx.fillText(truncate(item.label, 44), innerX + 16, cursorY);
      cursorY += 17;
    }
  }
  cursorY += 6;
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 10px Georgia, serif';
  ctx.fillText('KEEPER\'S LOG', innerX, cursorY);
  cursorY += 16;
  ctx.font = 'italic 12px Georgia, serif';
  for (const line of run.log.slice(0, 3)) {
    ctx.fillStyle = 'rgba(232,220,192,0.85)';
    for (const wrapped of wrapText(ctx, line, innerWidth).slice(0, 2)) {
      if (cursorY > VIEW.playHeight - 12) break;
      ctx.fillText(wrapped, innerX, cursorY);
      cursorY += 15;
    }
  }
  ctx.restore();
}

function mazeNameOf(run) {
  return run.district.mazes[run.mazeIndex];
}

export function truncate(text, maxLength) {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

export function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawToastAndBanner(ctx, game) {
  ctx.save();
  if (game.banner && game.bannerTimer > 0) {
    const alpha = clamp(game.bannerTimer / 0.8, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(6,11,18,0.78)';
    const width = 640;
    roundRect(ctx, (VIEW.playWidth - width) / 2, 54, width, 78, 12);
    ctx.fill();
    ctx.strokeStyle = COLORS.brass;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.brassBright;
    ctx.font = '700 25px Georgia, serif';
    ctx.fillText(game.banner.title, VIEW.playWidth / 2, 90);
    ctx.fillStyle = COLORS.parchment;
    ctx.font = 'italic 15px Georgia, serif';
    ctx.fillText(game.banner.subtitle, VIEW.playWidth / 2, 115);
    ctx.globalAlpha = 1;
  }
  if (game.toast && game.toastTimer > 0) {
    ctx.font = 'italic 14.5px Georgia, serif';
    const lines = wrapText(ctx, game.toast, 700).slice(0, 3);
    const height = lines.length * 20 + 22;
    const y = VIEW.playHeight - height - 16;
    ctx.fillStyle = 'rgba(6,11,18,0.84)';
    roundRect(ctx, 28, y, 756, height, 10);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.stroke();
    ctx.fillStyle = COLORS.parchment;
    ctx.textAlign = 'left';
    lines.forEach((line, i) => {
      ctx.fillText(line, 46, y + 28 + i * 20);
    });
  }
  if (game.run && game.run.player.drownTimer > 0.4) {
    ctx.fillStyle = 'rgba(228,87,61,0.9)';
    ctx.font = '700 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('TOO DEEP — FIND HIGH STONE!', VIEW.playWidth / 2, 40);
  }
  ctx.restore();
}
