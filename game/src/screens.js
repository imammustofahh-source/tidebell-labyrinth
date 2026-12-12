// The non-gameplay screens: the district chart (all 48 mazes across 12
// districts, with locks, completions and best times), the escape ledger
// that proves a finished run, defeat, pause, help and settings.

import {
  VIEW, COLORS, FONTS, formatTime, formatTimePrecise, formatNumber, RANKS,
} from './config.js';
import { DISTRICTS, campaignTotals, isUnlocked, mazeGlobalIndex } from './districts.js';
import { SENTRY_TYPES, SENTRY_ORDER } from './entities.js';
import { hintAt, loreLineCount, districtEcho } from './lore.js';
import { panelBox, roundRect, drawMinimap, truncate, wrapText } from './render.js';
import { KEY_HELP } from './input.js';

export function chartNodeRect(districtIndex, mazeIndex) {
  const gridX = 268;
  const gridY = 144;
  const nodeWidth = 238;
  const nodeHeight = 32;
  const gapX = 10;
  const gapY = 4;
  return {
    x: gridX + mazeIndex * (nodeWidth + gapX),
    y: gridY + districtIndex * (nodeHeight + gapY),
    width: nodeWidth,
    height: nodeHeight,
  };
}

export function screenButtons(game) {
  const buttons = [];
  if (game.screen === 'chart') {
    for (let d = 0; d < 12; d += 1) {
      for (let m = 0; m < 4; m += 1) {
        const rect = chartNodeRect(d, m);
        buttons.push({ id: `maze:${d}:${m}`, ...rect });
      }
    }
    buttons.push({ id: 'help', x: 28, y: 590, width: 104, height: 34 });
    buttons.push({ id: 'settings', x: 142, y: 590, width: 104, height: 34 });
  } else if (game.screen === 'ledger' || game.screen === 'defeat') {
    buttons.push({ id: 'next', x: 452, y: 592, width: 170, height: 42 });
    buttons.push({ id: 'retry', x: 634, y: 592, width: 150, height: 42 });
    buttons.push({ id: 'chart', x: 796, y: 592, width: 170, height: 42 });
  } else if (game.screen === 'pause') {
    buttons.push({ id: 'resume', x: 540, y: 300, width: 200, height: 42 });
    buttons.push({ id: 'retry', x: 540, y: 354, width: 200, height: 42 });
    buttons.push({ id: 'chart', x: 540, y: 408, width: 200, height: 42 });
  } else if (game.screen === 'help' || game.screen === 'settings') {
    buttons.push({ id: 'back', x: 540, y: 586, width: 200, height: 42 });
  }
  return buttons;
}

function drawButton(ctx, rect, label, primary = false) {
  ctx.save();
  ctx.fillStyle = primary ? COLORS.brass : 'rgba(255,255,255,0.07)';
  roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 9);
  ctx.fill();
  ctx.strokeStyle = primary ? COLORS.brassBright : COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = primary ? '#241a08' : COLORS.parchment;
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 5.5);
  ctx.restore();
}

export function drawChart(ctx, game) {
  const totals = campaignTotals(game.progress);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.brassBright;
  ctx.font = FONTS.title;
  ctx.fillText('TIDEBELL LABYRINTH', 28, 52);
  ctx.fillStyle = COLORS.parchment;
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.fillText('Ring the drowned bells to hold back the tide, or the flood seals the exit.', 30, 80);
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = FONTS.small;
  ctx.fillText(
    '48 seeded mazes · 12 districts · 9 sentry kinds · 4 escape ranks · '
    + `${formatNumber(loreLineCount())} lore lines · every run timed & step-counted`,
    30, 102,
  );

  // Campaign summary, top right.
  panelBox(ctx, 928, 22, 324, 104);
  const summary = [
    [`${totals.completed}/48`, 'mazes escaped'],
    [`${totals.percent}%`, 'of the harbour'],
    [String(totals.bells), 'bells rung (best runs)'],
    [totals.bestTime === null ? '—' : formatTime(totals.bestTime), 'fastest escape'],
  ];
  summary.forEach(([value, label], i) => {
    const sx = 946 + (i % 2) * 156;
    const sy = 52 + Math.floor(i / 2) * 44;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText(value, sx, sy);
    ctx.fillStyle = COLORS.parchmentDim;
    ctx.font = FONTS.tiny;
    ctx.fillText(label, sx, sy + 15);
  });
  // Progress bar.
  ctx.fillStyle = '#12222f';
  roundRect(ctx, 946, 112, 288, 7, 3);
  ctx.fill();
  ctx.fillStyle = COLORS.brass;
  roundRect(ctx, 946, 112, Math.max(6, 288 * (totals.completed / 48)), 7, 3);
  ctx.fill();

  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText('DISTRICT', 28, 140);
  for (let m = 0; m < 4; m += 1) {
    const rect = chartNodeRect(0, m);
    ctx.fillText(`MAZE ${m + 1}`, rect.x + 4, 140);
  }

  DISTRICTS.forEach((district, d) => {
    const rowY = chartNodeRect(d, 0).y;
    // District label with palette chip.
    ctx.fillStyle = district.palette.wall;
    roundRect(ctx, 28, rowY + 3, 30, 28, 6);
    ctx.fill();
    ctx.fillStyle = district.palette.accent;
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(d + 1), 43, rowY + 22);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.parchment;
    ctx.font = '700 13.5px Georgia, serif';
    ctx.fillText(truncate(district.name, 24), 66, rowY + 16);
    ctx.fillStyle = COLORS.parchmentDim;
    ctx.font = FONTS.tiny;
    ctx.fillText(
      `${district.algorithm} · tide ×${district.tideRate.toFixed(2)} · ${district.sentryCount}+ sentries`,
      66, rowY + 30,
    );
    district.mazes.forEach((name, m) => {
      const rect = chartNodeRect(d, m);
      const global = mazeGlobalIndex(d, m);
      const completed = game.progress.completed.includes(global);
      const unlocked = isUnlocked(game.progress, d, m);
      const selected = game.chartCursor.district === d && game.chartCursor.maze === m;
      const record = game.progress.records[global];
      ctx.fillStyle = completed
        ? 'rgba(63,122,74,0.35)'
        : unlocked ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.025)';
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 7);
      ctx.fill();
      ctx.strokeStyle = selected ? COLORS.brassBright : district.palette.wallTop;
      ctx.lineWidth = selected ? 2.4 : 1.1;
      ctx.stroke();
      ctx.fillStyle = district.palette.accent;
      ctx.fillRect(rect.x, rect.y + 6, 4, rect.height - 12);
      ctx.fillStyle = unlocked ? COLORS.parchment : 'rgba(185,172,141,0.45)';
      ctx.font = '700 12.5px Georgia, serif';
      ctx.fillText(`${global + 1}. ${truncate(name, 26)}`, rect.x + 12, rect.y + 15);
      ctx.font = FONTS.tiny;
      ctx.fillStyle = completed ? COLORS.good : COLORS.parchmentDim;
      const status = completed && record
        ? `✓ escaped ${formatTime(record.time)} · ${record.steps} steps · ${record.rankName}`
        : unlocked
          ? `ring ${district.bellsRequired + (m === 3 ? 1 : 0)} bells · ${district.cols + m * 2}×${district.rows + m} chart`
          : '🔒 escape the previous maze';
      ctx.fillText(truncate(status, 42), rect.x + 12, rect.y + 29);
    });
  });

  const selectedDistrict = DISTRICTS[game.chartCursor.district];
  ctx.fillStyle = COLORS.parchment;
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillText(
    `${selectedDistrict.name}: ${selectedDistrict.epithet}. Smells of ${districtEcho(game.chartCursor.district)}.`,
    268, 606,
  );
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = FONTS.small;
  ctx.fillText('Arrows choose · Enter dives in · click a maze to enter it', 268, 626);
  drawButton(ctx, { x: 28, y: 590, width: 104, height: 34 }, 'Help (H)');
  drawButton(ctx, { x: 142, y: 590, width: 104, height: 34 }, 'Settings (O)');
  ctx.restore();
}

export function drawLedger(ctx, game) {
  const record = game.ledger;
  if (!record) return;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.good;
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('ESCAPE LEDGER — RUN COMPLETE', 36, 42);
  ctx.fillStyle = COLORS.brassBright;
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText(record.rankName, 36, 84);
  ctx.fillStyle = COLORS.parchment;
  ctx.font = 'italic 15.5px Georgia, serif';
  ctx.fillText(record.line, 38, 110);
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = FONTS.small;
  ctx.fillText(
    `${record.districtName} · ${record.mazeName} · maze ${record.districtIndex * 4 + record.mazeIndex + 1} of 48`,
    38, 132,
  );

  // Full revealed chart of the escaped maze.
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText(`FULL CHART REVEALED — ${record.explored}% WAS EXPLORED BY HAND`, 38, 158);
  const mapWidth = 560;
  const mapHeight = Math.min(330, mapWidth * (game.run.maze.rows / game.run.maze.cols));
  drawMinimap(ctx, game, 38, 166, mapWidth, mapHeight, { revealAll: true });

  // Run numbers.
  const statsX = 630;
  panelBox(ctx, statsX, 150, 292, 348);
  const rows = [
    ['Time', formatTimePrecise(record.time)],
    ['Steps counted', formatNumber(record.steps)],
    ['Bells rung', `${record.bells} / ${record.bellsRequired} needed`],
    ['Gems gathered', `${record.gems} / ${record.gemsTotal}`],
    ['Hearts left', '♥'.repeat(record.hearts) || 'none'],
    ['Times caught', String(record.catches)],
    ['Scrolls read', String(record.scrolls)],
    ['Chests opened', String(record.chests)],
    ['Shrines used', String(record.shrines)],
    ['Portals taken', String(record.portals)],
    ['Torches lit', String(record.torches)],
    ['Peak tide level', record.peakTide.toFixed(1)],
  ];
  ctx.font = FONTS.body;
  rows.forEach(([label, value], i) => {
    const y = 182 + i * 26;
    ctx.fillStyle = COLORS.parchmentDim;
    ctx.fillText(label, statsX + 18, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, statsX + 274, y);
    ctx.textAlign = 'left';
    ctx.font = FONTS.body;
  });

  // Score breakdown.
  const scoreX = 940;
  panelBox(ctx, scoreX, 150, 304, 348);
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText('SCORE BREAKDOWN', scoreX + 18, 178);
  const lines = [
    ['Maze score', record.score - 1000 - record.breakdown.timeBonus
      - record.breakdown.exploredBonus - record.breakdown.heartBonus
      - record.breakdown.noDamage],
    ['Escape', 1000],
    ['Time bonus', record.breakdown.timeBonus],
    ['Charted bonus', record.breakdown.exploredBonus],
    ['Hearts bonus', record.breakdown.heartBonus],
    ['Untouched bonus', record.breakdown.noDamage],
  ];
  let cursorY = 202;
  ctx.font = FONTS.body;
  for (const [label, value] of lines) {
    ctx.fillStyle = COLORS.parchmentDim;
    ctx.fillText(label, scoreX + 18, cursorY);
    ctx.fillStyle = value > 0 ? COLORS.parchment : 'rgba(185,172,141,0.45)';
    ctx.textAlign = 'right';
    ctx.fillText(formatNumber(value), scoreX + 286, cursorY);
    ctx.textAlign = 'left';
    cursorY += 24;
  }
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(scoreX + 18, cursorY - 12, 268, 1.5);
  ctx.fillStyle = COLORS.brassBright;
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText(formatNumber(record.score), scoreX + 18, cursorY + 28);
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = FONTS.tiny;
  ctx.fillText('TOTAL SCORE', scoreX + 20, cursorY + 46);
  cursorY += 68;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText('THE FOUR ESCAPE RANKS', scoreX + 18, cursorY);
  cursorY += 20;
  for (const rank of RANKS) {
    const isYours = rank.id === record.rankId;
    ctx.fillStyle = isYours ? COLORS.brassBright : COLORS.parchmentDim;
    ctx.font = isYours ? '700 13px Georgia, serif' : FONTS.small;
    ctx.fillText(`${isYours ? '▸' : '·'} ${rank.name}`, scoreX + 18, cursorY);
    ctx.textAlign = 'right';
    ctx.fillText(rank.minScore === 0 ? 'any escape' : `${formatNumber(rank.minScore)}+`, scoreX + 286, cursorY);
    ctx.textAlign = 'left';
    cursorY += 18;
  }

  // District completion table along the bottom.
  const tableY = 516;
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText('DISTRICT LEDGER', 38, tableY);
  DISTRICTS.forEach((district, d) => {
    const done = [0, 1, 2, 3].filter(
      (m) => game.progress.completed.includes(mazeGlobalIndex(d, m)),
    ).length;
    const x = 38 + (d % 6) * 205;
    const y = tableY + 12 + Math.floor(d / 6) * 30;
    ctx.fillStyle = district.palette.wall;
    roundRect(ctx, x, y, 190, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11.5px Georgia, serif';
    ctx.fillText(`${d + 1}. ${truncate(district.name, 18)}`, x + 9, y + 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = done === 4 ? COLORS.good : COLORS.brassBright;
    ctx.fillText(`${done}/4`, x + 180, y + 16);
    ctx.textAlign = 'left';
  });

  drawButton(ctx, { x: 452, y: 592, width: 170, height: 42 }, 'Next maze ⏎', true);
  drawButton(ctx, { x: 634, y: 592, width: 150, height: 42 }, 'Retry (R)');
  drawButton(ctx, { x: 796, y: 592, width: 170, height: 42 }, 'District chart (M)');
  ctx.restore();
}

export function drawDefeat(ctx, game) {
  const record = game.ledger;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('THE TIDE KEEPS YOU', VIEW.width / 2, 170);
  ctx.fillStyle = COLORS.parchment;
  ctx.font = 'italic 17px Georgia, serif';
  const cause = record && record.cause ? `Cause of keeping: ${record.cause}.` : '';
  ctx.fillText(cause, VIEW.width / 2, 206);
  if (record) {
    ctx.font = FONTS.body;
    ctx.fillStyle = COLORS.parchmentDim;
    const lines = [
      `${record.districtName} · ${record.mazeName}`,
      `Survived ${formatTimePrecise(record.time)} · ${record.steps} steps · ${record.bells} bells rung · ${record.gems} gems`,
      `Charted ${record.explored}% of the maze before the water closed over the lamp.`,
      'The bells you rang stay rung in the harbour\'s memory. Try again, keeper.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 248 + i * 28));
  }
  drawButton(ctx, { x: 452, y: 592, width: 170, height: 42 }, 'Retry (R)', true);
  drawButton(ctx, { x: 634, y: 592, width: 150, height: 42 }, 'Chart (M)');
  drawButton(ctx, { x: 796, y: 592, width: 170, height: 42 }, 'Next maze');
  ctx.restore();
}

function overlayPanel(ctx, title, subtitle) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,13,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.playHeight);
  panelBox(ctx, 340, 92, 600, 500, '#0c1622');
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.brassBright;
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText(title, VIEW.width / 2, 148);
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillText(subtitle, VIEW.width / 2, 174);
  ctx.restore();
}

export function drawPause(ctx, game) {
  overlayPanel(ctx, 'PAUSED', 'The tide waits. It is good at that.');
  ctx.save();
  ctx.textAlign = 'center';
  if (game.run) {
    ctx.fillStyle = COLORS.parchment;
    ctx.font = FONTS.body;
    ctx.fillText(
      `${game.run.district.name} · ${formatTime(game.run.timer)} · ${game.run.steps} steps · `
      + `${game.run.bellsRung}/${game.run.maze.bellsRequired} bells`,
      VIEW.width / 2, 222,
    );
    ctx.fillStyle = COLORS.parchmentDim;
    ctx.font = 'italic 14px Georgia, serif';
    const hintLines = wrapText(ctx, `Keeper's hint: ${hintAt(game.hintIndex)}`, 520);
    hintLines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 252 + i * 20));
  }
  drawButton(ctx, { x: 540, y: 300, width: 200, height: 42 }, 'Resume (P)', true);
  drawButton(ctx, { x: 540, y: 354, width: 200, height: 42 }, 'Retry maze (R)');
  drawButton(ctx, { x: 540, y: 408, width: 200, height: 42 }, 'District chart (M)');
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = FONTS.small;
  ctx.fillText('H — help · O — settings', VIEW.width / 2, 492);
  ctx.restore();
}

export function drawHelp(ctx, game) {
  overlayPanel(ctx, 'KEEPER\'S HANDBOOK', 'Ring the bells. Mind the water. Chart everything.');
  ctx.save();
  ctx.textAlign = 'left';
  let y = 212;
  ctx.font = FONTS.body;
  for (const [key, action] of KEY_HELP) {
    ctx.fillStyle = COLORS.brassBright;
    ctx.font = '700 13.5px Georgia, serif';
    ctx.fillText(key, 392, y);
    ctx.fillStyle = COLORS.parchment;
    ctx.font = FONTS.body;
    ctx.fillText(action, 580, y);
    y += 24;
  }
  y += 8;
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText('THE NINE SENTRIES', 392, y);
  y += 20;
  ctx.font = FONTS.small;
  SENTRY_ORDER.forEach((id, i) => {
    const type = SENTRY_TYPES[id];
    const columnX = 392 + (i % 2) * 268;
    const rowY = y + Math.floor(i / 2) * 21;
    ctx.fillStyle = type.color;
    ctx.font = '700 12.5px Georgia, serif';
    ctx.fillText(`${type.glyph} ${type.name}`, columnX, rowY);
  });
  y += 5 * 21 + 8;
  ctx.fillStyle = COLORS.parchment;
  ctx.font = 'italic 13.5px Georgia, serif';
  const hint = wrapText(ctx, hintAt(game.hintIndex), 500);
  hint.forEach((line, i) => ctx.fillText(line, 392, y + i * 19));
  drawButton(ctx, { x: 540, y: 586, width: 200, height: 42 }, 'Back (Esc)', true);
  ctx.restore();
}

export function drawSettings(ctx, game) {
  overlayPanel(ctx, 'SETTINGS', 'Tune the harbour to your liking. Saved on this device.');
  const settings = game.settings;
  const rows = [
    ['1', 'Music', settings.music ? 'ON' : 'OFF'],
    ['2', 'Sound effects', settings.sound ? 'ON' : 'OFF'],
    ['3', 'Music volume', `${Math.round(settings.musicVolume * 100)}%`],
    ['4', 'Sound volume', `${Math.round(settings.soundVolume * 100)}%`],
    ['5', 'Screen shake', settings.screenShake ? 'ON' : 'OFF'],
    ['6', 'Minimap labels', settings.minimapLabels ? 'ON' : 'OFF'],
    ['7', 'High-contrast water', settings.highContrastWater ? 'ON' : 'OFF'],
  ];
  ctx.save();
  ctx.textAlign = 'left';
  let y = 232;
  for (const [key, label, value] of rows) {
    ctx.fillStyle = COLORS.brassBright;
    ctx.font = '700 14px Georgia, serif';
    ctx.fillText(key, 420, y);
    ctx.fillStyle = COLORS.parchment;
    ctx.font = FONTS.body;
    ctx.fillText(label, 458, y);
    ctx.fillStyle = value === 'OFF' ? COLORS.parchmentDim : COLORS.good;
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, 860, y);
    ctx.textAlign = 'left';
    y += 40;
  }
  ctx.fillStyle = COLORS.parchmentDim;
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press a number key to change a setting. Progress saves automatically.', VIEW.width / 2, y + 16);
  drawButton(ctx, { x: 540, y: 586, width: 200, height: 42 }, 'Back (Esc)', true);
  ctx.restore();
}
