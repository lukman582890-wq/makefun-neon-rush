// All canvas drawing: road, gantry / finish line, cars, skyline,
// HUD and the full-screen states. Pure presentation — it reads the
// world state object and never mutates it.

import {
  W, H, LAP_LENGTH, TOTAL_LAPS, START_BEHIND, ROAD_LEFT, ROAD_RIGHT,
  MAX_SPEED, STATE,
} from "./config.js";
import { fmtTime, bestLapTime } from "./world.js";

export function drawCar(ctx, x, y, w, h, body, flip) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.rotate(Math.PI); // oncoming cars face down
  ctx.shadowColor = body; ctx.shadowBlur = 18;
  ctx.fillStyle = body;
  roundRect(ctx, -w / 2, -h / 2, w, h, 10); ctx.fill();
  ctx.shadowBlur = 0;
  // cabin
  ctx.fillStyle = "rgba(5,0,25,0.85)";
  roundRect(ctx, -w / 2 + 7, -h / 2 + 16, w - 14, 24, 6); ctx.fill();
  roundRect(ctx, -w / 2 + 8, 6, w - 16, 14, 5); ctx.fill();
  // racing stripe
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillRect(-3, -h / 2 + 4, 6, h - 8);
  // headlights
  ctx.fillStyle = "#fffbe6";
  ctx.beginPath(); ctx.arc(-w / 2 + 8, -h / 2 + 5, 4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(w / 2 - 8, -h / 2 + 5, 4, 0, 7); ctx.fill();
  // tail lights
  ctx.fillStyle = "#ff1744";
  ctx.fillRect(-w / 2 + 4, h / 2 - 8, 10, 4);
  ctx.fillRect(w / 2 - 14, h / 2 - 8, 10, 4);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx) {
  // sky
  var sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#0d0221");
  sky.addColorStop(0.45, "#2b0a4a");
  sky.addColorStop(0.75, "#12042b");
  sky.addColorStop(1, "#070218");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // sun band
  ctx.fillStyle = "rgba(255,45,149,0.20)";
  ctx.fillRect(0, 168, W, 3);
  ctx.fillStyle = "rgba(0,229,255,0.15)";
  ctx.fillRect(0, 176, W, 2);
  // skyline silhouettes (two layers, simple blocks)
  ctx.fillStyle = "#0a0130";
  var bx = [0, 34, 74, 120, 158, 210, 258, 300, 348, 396, 436];
  var bh = [70, 110, 84, 130, 96, 120, 78, 116, 88, 104, 76];
  for (var i = 0; i < bx.length; i++) ctx.fillRect(bx[i], 180 - bh[i], 40, bh[i]);
  ctx.fillStyle = "#ffe600";
  for (var wnd = 0; wnd < 26; wnd++) {
    var wx = (wnd * 67) % 470 + 4, wy = 84 + ((wnd * 41) % 84);
    ctx.globalAlpha = 0.5; ctx.fillRect(wx, wy, 3, 4); ctx.globalAlpha = 1;
  }
  // ground
  ctx.fillStyle = "#05010f";
  ctx.fillRect(0, 180, W, H - 180);
}

// Start/finish lines live at fixed world positions (0, 1, 2 and 3 laps).
// Each is drawn when it is within sight ahead of (or just behind) the
// car, mapped onto the road with an exponential perspective curve so it
// sweeps down and grows as the car approaches, crossing the car exactly
// when the lap logic says it should.
export function drawFinishLines(ctx, G) {
  var horizon = 180, refY = H - 130; // refY = the car's y
  var carPos = G.distance - START_BEHIND;
  for (var k = 0; k <= TOTAL_LAPS; k++) {
    var depthM = k * LAP_LENGTH - carPos; // metres ahead of the car
    if (depthM < -40 || depthM > 240) continue;
    var y = horizon + (refY - horizon) * Math.exp(-depthM * 12 / 550);
    if (y < horizon + 2 || y > H + 30) continue;
    var t = (y - horizon) / (H - horizon); // 0 at horizon, 1 at bottom
    var left = 168 + (ROAD_LEFT - 168) * t;
    var right = 312 + (ROAD_RIGHT - 312) * t;
    var thick = 5 + t * 30;
    // checkered band: 8 columns x 2 rows across the full road width
    var cols = 8, cw = (right - left) / cols, ch = thick / 2;
    for (var cx = 0; cx < cols; cx++) {
      for (var ry = 0; ry < 2; ry++) {
        ctx.fillStyle = (cx + ry) % 2 === 0 ? "#f5f5f5" : "#0a0a12";
        ctx.fillRect(left + cx * cw, y + ry * ch, cw + 0.5, ch + 0.5);
      }
    }
    // gantry: glowing posts at both edges with a beam across the top
    var postH = 26 + t * 74, postW = 5 + t * 3;
    ctx.fillStyle = "#11112a";
    ctx.fillRect(left - postW, y + thick - postH, postW, postH);
    ctx.fillRect(right, y + thick - postH, postW, postH);
    ctx.fillStyle = "#ffe600";
    ctx.shadowColor = "#ffe600"; ctx.shadowBlur = 10;
    ctx.fillRect(left - postW, y + thick - postH, postW, 4);
    ctx.fillRect(right, y + thick - postH, postW, 4);
    ctx.fillRect(left - postW, y + thick - postH, (right - left) + postW * 2, 3);
    ctx.shadowBlur = 0;
  }
}

export function drawRoad(ctx, G) {
  // road surface with slight perspective: narrower at horizon (y=180)
  var topL = 168, topR = 312, botL = ROAD_LEFT, botR = ROAD_RIGHT, horizon = 180;
  ctx.beginPath();
  ctx.moveTo(topL, horizon); ctx.lineTo(topR, horizon);
  ctx.lineTo(botR, H); ctx.lineTo(botL, H); ctx.closePath();
  var g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, "#101033"); g.addColorStop(1, "#1b1b3a");
  ctx.fillStyle = g; ctx.fill();
  // neon edges
  ctx.strokeStyle = "#ff2d95"; ctx.lineWidth = 4; ctx.shadowColor = "#ff2d95"; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.moveTo(topL, horizon); ctx.lineTo(botL, H); ctx.stroke();
  ctx.strokeStyle = "#00e5ff"; ctx.shadowColor = "#00e5ff";
  ctx.beginPath(); ctx.moveTo(topR, horizon); ctx.lineTo(botR, H); ctx.stroke();
  ctx.shadowBlur = 0;
  // lane dashes scrolling
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  for (var lane = 1; lane <= 2; lane++) {
    for (var y = horizon - 90 + G.roadOffset; y < H; y += 90) {
      if (y < horizon) continue;
      var t = (y - horizon) / (H - horizon); // 0 top, 1 bottom
      var lx = (topL + (botL - topL) * t) + ((topR - topL) + ((botR - botL) - (topR - topL)) * t) * (lane / 3);
      var dashH = 12 + t * 26, dashW = 2 + t * 4;
      ctx.fillRect(lx - dashW / 2, y, dashW, dashH);
    }
  }
  drawFinishLines(ctx, G);
}

export function drawHUD(ctx, G, demo) {
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(0, 0, W, 58);
  // score + distance, left
  ctx.font = "bold 19px 'Courier New', monospace";
  ctx.textAlign = "left"; ctx.fillStyle = "#00e5ff";
  ctx.fillText("SCORE " + Math.floor(G.score), 14, 26);
  ctx.font = "12px 'Courier New', monospace"; ctx.fillStyle = "#9fd8e8";
  ctx.fillText(Math.floor(G.distance) + " m", 14, 48);
  // lap counter — the centrepiece
  ctx.textAlign = "center";
  ctx.font = "bold 27px 'Courier New', monospace";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = G.lap === TOTAL_LAPS ? "#ff2d95" : "#00e5ff"; ctx.shadowBlur = 14;
  ctx.fillText("LAP " + G.lap + "/" + TOTAL_LAPS, W / 2, 38);
  ctx.shadowBlur = 0;
  // race timer + current lap time, right
  ctx.textAlign = "right"; ctx.font = "bold 19px 'Courier New', monospace";
  ctx.fillStyle = "#ff2d95";
  ctx.fillText(fmtTime(G.elapsed), W - 14, 26);
  ctx.font = "12px 'Courier New', monospace"; ctx.fillStyle = "#e8a0c0";
  ctx.fillText("LAP TIME " + fmtTime(G.elapsed - G.lapStart), W - 14, 48);
  // lap progress bar: how far through the current lap the car is
  var prog = (G.distance - START_BEHIND - (G.lap - 1) * LAP_LENGTH) / LAP_LENGTH;
  if (G.state === STATE.FINISH) prog = 1;
  if (prog < 0) prog = 0; if (prog > 1) prog = 1;
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.fillRect(0, 58, W, 6);
  ctx.fillStyle = G.lap === TOTAL_LAPS ? "#ff2d95" : "#00e5ff";
  ctx.fillRect(0, 58, W * prog, 6);
  // speed bar + readout (km/h matches the metre scale: px/s / 12 * 3.6)
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(14, H - 22, 150, 8);
  ctx.fillStyle = G.speed > 480 ? "#ff1744" : "#ffe600";
  ctx.fillRect(14, H - 22, 150 * (G.speed / MAX_SPEED), 8);
  ctx.font = "bold 13px 'Courier New', monospace";
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "left";
  ctx.fillText(Math.round(G.speed * 0.3) + " km/h", 172, H - 13);
  if (demo) {
    ctx.textAlign = "right"; ctx.fillStyle = "#ffe600";
    ctx.fillText("DEMO AUTOPILOT", W - 14, H - 13);
  }
}

export function drawCentered(ctx, lines) {
  ctx.fillStyle = "rgba(3,0,16,0.72)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  for (var i = 0; i < lines.length; i++) {
    var L = lines[i];
    ctx.font = L.font; ctx.fillStyle = L.color;
    if (L.glow) { ctx.shadowColor = L.color; ctx.shadowBlur = 22; } else ctx.shadowBlur = 0;
    ctx.fillText(L.text, W / 2, L.y);
  }
  ctx.shadowBlur = 0;
}

export function render(ctx, G, demo) {
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  drawBackground(ctx);
  drawRoad(ctx, G);
  for (var i = 0; i < G.traffic.length; i++)
    drawCar(ctx, G.traffic[i].x, G.traffic[i].y, G.traffic[i].w, G.traffic[i].h, G.traffic[i].color, true);
  // player (skip drawing wreck flash frames on game over)
  if (!(G.state === STATE.OVER && G.flashTimer > 0.18))
    drawCar(ctx, G.player.x, G.player.y, G.player.w, G.player.h, "#00e5ff", false);
  // particles
  for (var p = 0; p < G.particles.length; p++) {
    var pt = G.particles[p];
    ctx.globalAlpha = Math.max(0, pt.life * 2);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  // popups
  ctx.textAlign = "center";
  for (var q = 0; q < G.popups.length; q++) {
    var pu = G.popups[q];
    ctx.globalAlpha = Math.min(1, pu.life * 2);
    ctx.font = "bold 17px 'Courier New', monospace";
    ctx.fillStyle = pu.color;
    ctx.fillText(pu.text, pu.x, pu.y);
  }
  ctx.globalAlpha = 1;
  if (G.flashTimer > 0 && G.state === STATE.OVER) {
    ctx.fillStyle = "rgba(255,40,60," + Math.min(0.5, G.flashTimer) + ")";
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();

  drawHUD(ctx, G, demo);

  // lap-change banner ("LAP 2" / "FINAL LAP") flashing mid-screen
  if (G.bannerTimer > 0 && G.state === STATE.PLAY) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, G.bannerTimer / 0.5);
    ctx.textAlign = "center";
    ctx.font = "bold 46px 'Courier New', monospace";
    ctx.fillStyle = "#ffe600"; ctx.shadowColor = "#ff2d95"; ctx.shadowBlur = 24;
    ctx.fillText(G.bannerText, W / 2, 300);
    ctx.restore();
  }

  if (G.state === STATE.MENU) {
    drawCentered(ctx, [
      { text: "NEON RUSH", y: 250, font: "bold 52px 'Courier New', monospace", color: "#ff2d95", glow: true },
      { text: "NIGHT HIGHWAY RACER", y: 286, font: "bold 17px 'Courier New', monospace", color: "#00e5ff" },
      { text: "3 laps. Dodge traffic, graze it for bonuses.", y: 356, font: "15px 'Courier New', monospace", color: "#ffffff" },
      { text: "← → / A D  steer      ↑ ↓ / W S  speed", y: 392, font: "15px 'Courier New', monospace", color: "#cccccc" },
      { text: "P pause · touch halves to steer", y: 418, font: "15px 'Courier New', monospace", color: "#cccccc" },
      { text: "PRESS ENTER OR TAP TO START", y: 486, font: "bold 19px 'Courier New', monospace", color: "#ffe600", glow: true }
    ]);
  } else if (G.state === STATE.PAUSE) {
    drawCentered(ctx, [
      { text: "PAUSED", y: 340, font: "bold 44px 'Courier New', monospace", color: "#00e5ff", glow: true },
      { text: "Press P to resume", y: 386, font: "16px 'Courier New', monospace", color: "#ffffff" }
    ]);
  } else if (G.state === STATE.OVER) {
    drawCentered(ctx, [
      { text: "WRECKED!", y: 268, font: "bold 48px 'Courier New', monospace", color: "#ff1744", glow: true },
      { text: "Score  " + Math.floor(G.score), y: 330, font: "bold 24px 'Courier New', monospace", color: "#ffffff" },
      { text: "Distance  " + Math.floor(G.distance) + " m", y: 364, font: "18px 'Courier New', monospace", color: "#00e5ff" },
      { text: "Near misses  " + G.nearMisses, y: 394, font: "18px 'Courier New', monospace", color: "#00e5ff" },
      { text: "Best  " + G.best, y: 424, font: "18px 'Courier New', monospace", color: "#ffe600" },
      { text: "Lap reached  " + G.lap + "/" + TOTAL_LAPS + "  ·  Time  " + fmtTime(G.elapsed), y: 452, font: "15px 'Courier New', monospace", color: "#cccccc" },
      { text: "PRESS R OR TAP TO RESTART", y: 492, font: "bold 18px 'Courier New', monospace", color: "#ffe600", glow: true }
    ]);
  } else if (G.state === STATE.FINISH) {
    drawCentered(ctx, [
      { text: "FINISH!", y: 240, font: "bold 52px 'Courier New', monospace", color: "#ffe600", glow: true },
      { text: "RACE COMPLETE — " + TOTAL_LAPS + " LAPS", y: 278, font: "bold 16px 'Courier New', monospace", color: "#00e5ff" },
      { text: "Total time  " + fmtTime(G.elapsed), y: 338, font: "bold 24px 'Courier New', monospace", color: "#ffffff" },
      { text: "Best lap  " + fmtTime(bestLapTime()), y: 372, font: "18px 'Courier New', monospace", color: "#00e5ff" },
      { text: "Score  " + Math.floor(G.score), y: 402, font: "18px 'Courier New', monospace", color: "#ffffff" },
      { text: "Near misses  " + G.nearMisses, y: 430, font: "18px 'Courier New', monospace", color: "#00e5ff" },
      { text: "PRESS R OR TAP TO RACE AGAIN", y: 492, font: "bold 18px 'Courier New', monospace", color: "#ffe600", glow: true }
    ]);
  } else if (G.state === STATE.READY) {
    ctx.textAlign = "center";
    ctx.font = "bold 30px 'Courier New', monospace";
    ctx.fillStyle = "#ffe600"; ctx.shadowColor = "#ffe600"; ctx.shadowBlur = 16;
    ctx.fillText("READY", W / 2, 120);
    ctx.shadowBlur = 0;
  }
}
