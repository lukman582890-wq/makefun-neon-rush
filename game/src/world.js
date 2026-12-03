// Game state and simulation: traffic spawning, lap / finish-line
// logic, the demo autopilot, and the deterministic shot states.

import {
  H, LAP_LENGTH, TOTAL_LAPS, START_BEHIND, ROAD_LEFT, ROAD_RIGHT,
  LANE_W, laneCenter, MAX_SPEED, CRUISE, BRAKE_SPEED, STEER_SPEED, STATE,
} from "./config.js";
import { mulberry32 } from "./random.js";

// All mutable simulation state lives in this one object.
export const G = {
  state: STATE.MENU,
  player: null,
  traffic: [],
  particles: [],
  popups: [],
  speed: 0,
  targetSpeed: 0,
  distance: 0,
  score: 0,
  nearMisses: 0,
  best: 0,
  roadOffset: 0,
  spawnTimer: 0,
  elapsed: 0,
  shake: 0,
  flashTimer: 0,
  lap: 1,
  lapStart: 0,
  lapTimes: [],
  bannerText: "",
  bannerTimer: 0,
};

export function reset(demo) {
  G.player = { x: laneCenter(1), y: H - 130, w: 44, h: 76, vx: 0 };
  G.traffic = [];
  G.particles = [];
  G.popups = [];
  G.speed = demo ? CRUISE : 0;
  G.targetSpeed = G.speed;
  G.distance = 0; G.score = 0; G.nearMisses = 0;
  G.roadOffset = 0; G.spawnTimer = 0.6; G.elapsed = 0; G.shake = 0; G.flashTimer = 0;
  G.lap = 1; G.lapStart = 0; G.lapTimes = []; G.bannerText = ""; G.bannerTimer = 0;
}

// ------------------------------ traffic ------------------------------
// Spawns come in "waves" that always leave at least one lane free, so a
// perfect (or demo) driver can always survive.
export function spawnWave() {
  var freeLane = Math.floor(Math.random() * 3);
  var difficulty = raceDifficulty();
  var base = 190 + difficulty * 130; // oncoming base speed
  for (var lane = 0; lane < 3; lane++) {
    if (lane === freeLane) continue;
    if (lane !== freeLane && Math.random() < 0.18) continue; // occasional single car
    var huePick = Math.random();
    G.traffic.push({
      x: laneCenter(lane), y: -90 - Math.random() * 60, w: 44, h: 76,
      vy: base + Math.random() * 70,
      color: huePick < 0.33 ? "#ff2d95" : (huePick < 0.66 ? "#00e5ff" : "#ffe600"),
      passed: false, counted: false
    });
  }
}

export function raceDifficulty() {
  return Math.min(1, G.distance / 6000); // steady ramp across the race
}

export function difficultySpawnGap() {
  var difficulty = raceDifficulty();
  return 1.15 - difficulty * 0.5; // seconds between waves: 1.15 -> 0.65
}

// ------------------------------ demo AI ------------------------------
// Pick the lane whose upcoming stretch is emptiest and steer toward it;
// ease off the throttle if a car is close ahead in our lane.
export function demoDrive(dt) {
  var player = G.player, traffic = G.traffic;
  var bestLane = 0, bestCost = Infinity;
  for (var lane = 0; lane < 3; lane++) {
    var lx = laneCenter(lane), cost = Math.abs(lx - player.x) * 0.02;
    for (var i = 0; i < traffic.length; i++) {
      var t = traffic[i];
      if (t.y > player.y + 90) continue; // already behind us
      var ahead = player.y - t.y; // >0 means ahead
      if (ahead < -40) continue;
      var dx = Math.abs(t.x - lx);
      if (dx < LANE_W * 0.9) {
        // heavy penalty for traffic in this lane, worse when close
        cost += 5000 / (Math.max(ahead, 30));
      } else if (dx < LANE_W * 1.6) {
        cost += 300 / (Math.max(ahead, 30));
      }
    }
    if (cost < bestCost) { bestCost = cost; bestLane = lane; }
  }
  var target = laneCenter(bestLane);
  var dxT = target - player.x;
  player.vx = Math.max(-460, Math.min(460, dxT * 6));

  // throttle: slow down if traffic is close ahead in our lane or in
  // the lane we are steering toward — buys time to change lanes safely
  var danger = false;
  for (var j = 0; j < traffic.length; j++) {
    var c = traffic[j];
    var aheadC = player.y - c.y;
    if (aheadC > 0 && aheadC < 300 &&
        (Math.abs(c.x - player.x) < 44 || Math.abs(c.x - target) < 44)) danger = true;
  }
  G.targetSpeed = danger ? 170 : 430;
  G.speed += (G.targetSpeed - G.speed) * Math.min(1, dt * 2.2);
}

// ------------------------------ update -------------------------------
// opts: { demo, shot, keys, touchDir }
export function update(dt, opts) {
  if (opts.shot) return; // screenshot states are frozen frames
  if (G.state !== STATE.PLAY) return;
  G.elapsed += dt;
  var player = G.player;

  // --- steering ---
  if (opts.demo) {
    demoDrive(dt);
  } else {
    var dir = 0;
    var keys = opts.keys;
    if (keys.ArrowLeft || keys.KeyA) dir -= 1;
    if (keys.ArrowRight || keys.KeyD) dir += 1;
    if (opts.touchDir !== 0) dir = opts.touchDir;
    player.vx = dir * STEER_SPEED;
    // --- throttle ---
    if (keys.ArrowUp || keys.KeyW) G.targetSpeed = MAX_SPEED;
    else if (keys.ArrowDown || keys.KeyS) G.targetSpeed = BRAKE_SPEED;
    else G.targetSpeed = CRUISE;
    G.speed += (G.targetSpeed - G.speed) * Math.min(1, dt * (G.targetSpeed > G.speed ? 0.9 : 2.4));
    if (G.speed < 0) G.speed = 0;
  }
  player.x += player.vx * dt;
  var half = player.w / 2;
  if (player.x < ROAD_LEFT + half) { player.x = ROAD_LEFT + half; }
  if (player.x > ROAD_RIGHT - half) { player.x = ROAD_RIGHT - half; }

  // --- world scroll ---
  G.roadOffset = (G.roadOffset + G.speed * dt) % 90;
  G.distance += G.speed * dt / 12; // 12 px of scroll = 1 metre
  G.score += G.speed * dt / 12;

  // --- lap / finish-line logic ---
  // The car's world position is its distance past the start line (it
  // begins START_BEHIND metres behind it). Crossing the line at the end
  // of lap 3 finishes the race.
  var carPos = G.distance - START_BEHIND;
  if (carPos >= G.lap * LAP_LENGTH) {
    G.lapTimes.push(G.elapsed - G.lapStart);
    G.lapStart = G.elapsed;
    if (G.lap >= TOTAL_LAPS) {
      finishRace();
      return;
    }
    G.lap++;
    G.bannerText = G.lap === TOTAL_LAPS ? "FINAL LAP" : "LAP " + G.lap;
    G.bannerTimer = 1.6;
  }
  if (G.bannerTimer > 0) G.bannerTimer -= dt;

  // --- spawning ---
  G.spawnTimer -= dt;
  if (G.spawnTimer <= 0) {
    spawnWave();
    G.spawnTimer = difficultySpawnGap() * (0.85 + Math.random() * 0.3) * (opts.demo ? 1.3 : 1);
  }

  // --- traffic ---
  for (var i = G.traffic.length - 1; i >= 0; i--) {
    var t = G.traffic[i];
    t.y += (t.vy + G.speed * 0.85) * dt; // oncoming: their speed + ours
    if (t.y > H + 110) { G.traffic.splice(i, 1); continue; }

    // near miss: passes beside us, close but no touch
    if (!t.counted && t.y > player.y + player.h) {
      t.counted = true;
      var gap = Math.abs(t.x - player.x) - (t.w + player.w) / 2;
      if (gap > -6 && gap < 26) {
        G.nearMisses++;
        var bonus = 50;
        G.score += bonus;
        G.popups.push({ x: player.x, y: player.y - 60, text: "NEAR MISS +50", life: 0.9, color: "#00e5ff" });
        burst(player.x + (t.x > player.x ? -26 : 26), player.y, "#00e5ff", 6);
      }
    }

    // collision (shrunk boxes for fairness)
    if (Math.abs(t.x - player.x) < (t.w + player.w) / 2 - 12 &&
        Math.abs(t.y - player.y) < (t.h + player.h) / 2 - 14) {
      crash();
      return;
    }
  }

  // --- fx ---
  for (var p = G.particles.length - 1; p >= 0; p--) {
    var pt = G.particles[p];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    if (pt.life <= 0) G.particles.splice(p, 1);
  }
  for (var q = G.popups.length - 1; q >= 0; q--) {
    G.popups[q].y -= 44 * dt; G.popups[q].life -= dt;
    if (G.popups[q].life <= 0) G.popups.splice(q, 1);
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  if (G.flashTimer > 0) G.flashTimer -= dt;

  // exhaust sparks at speed
  if (G.speed > 200 && Math.random() < 0.35) {
    G.particles.push({ x: player.x + (Math.random() * 16 - 8), y: player.y + 40,
      vx: (Math.random() - 0.5) * 30, vy: 130 + Math.random() * 60,
      life: 0.3 + Math.random() * 0.2, color: "#ff9f1c" });
  }
}

export function burst(x, y, color, n) {
  for (var i = 0; i < n; i++) {
    G.particles.push({ x: x, y: y, vx: (Math.random() - 0.5) * 260,
      vy: (Math.random() - 0.5) * 260, life: 0.4 + Math.random() * 0.4, color: color });
  }
}

export function crash() {
  G.state = STATE.OVER;
  G.shake = 14; G.flashTimer = 0.35;
  burst(G.player.x, G.player.y, "#ff2d95", 26);
  burst(G.player.x, G.player.y, "#ffe600", 18);
  burst(G.player.x, G.player.y, "#ffffff", 10);
  if (Math.floor(G.score) > G.best) G.best = Math.floor(G.score);
}

export function finishRace() {
  G.state = STATE.FINISH;
  if (Math.floor(G.score) > G.best) G.best = Math.floor(G.score);
  burst(G.player.x, G.player.y - 20, "#ffffff", 16);
  burst(G.player.x, G.player.y - 20, "#ffe600", 14);
  burst(G.player.x, G.player.y - 20, "#00e5ff", 14);
}

export function bestLapTime() {
  var b = Infinity;
  for (var i = 0; i < G.lapTimes.length; i++) if (G.lapTimes[i] < b) b = G.lapTimes[i];
  return b === Infinity ? 0 : b;
}

export function fmtTime(s) {
  if (s < 0) s = 0;
  var m = Math.floor(s / 60), sec = s - m * 60;
  return m + ":" + (sec < 10 ? "0" : "") + sec.toFixed(1);
}

export function startGame(demo, shot) {
  if (shot) return; // screenshot states never restart
  reset(demo);
  G.state = STATE.PLAY;
}

// ------------------------- screenshot states -------------------------
// ?shot=start|play|end&seed=N builds one deterministic, frozen frame:
// same seed = same scene, rendered on load with no input needed.
export function setupShot(shot, seed) {
  var rng = mulberry32(seed);
  reset(false);
  if (shot === "start") {
    // On the grid: car just behind the start/finish line, LAP 1/3, 0 km/h.
    G.state = STATE.READY;
    G.speed = 0; G.targetSpeed = 0;
    G.distance = 0; G.lap = 1; G.elapsed = 0; G.lapStart = 0;
    G.traffic = [];
    G.roadOffset = 0;
  } else if (shot === "play") {
    // Frozen mid-race action: lap 2, traffic around, speed on the clock.
    G.state = STATE.PLAY;
    G.lap = 2;
    G.distance = LAP_LENGTH + START_BEHIND + 420; // 420 m into lap 2
    G.elapsed = 46 + rng() * 6;
    G.lapTimes = [G.elapsed - 14];
    G.lapStart = G.elapsed - 14; // 14 s into the lap
    G.speed = 470; G.targetSpeed = 470;
    G.player.x = laneCenter(1) + 12;
    G.roadOffset = 36;
    G.traffic = [];
    var spots = [ [0, 150], [2, 265], [1, 60], [2, 430], [0, 520], [1, 330] ];
    for (var i = 0; i < spots.length; i++) {
      G.traffic.push({
        x: laneCenter(spots[i][0]) + (rng() * 16 - 8),
        y: spots[i][1] + (rng() * 24 - 12),
        w: 44, h: 76, vy: 240,
        color: i % 3 === 0 ? "#ff2d95" : (i % 3 === 1 ? "#00e5ff" : "#ffe600"),
        passed: false, counted: true
      });
    }
  } else if (shot === "end") {
    // Race complete: finish screen with a full, plausible stat line.
    var l1 = 34 + rng() * 4, l2 = 33 + rng() * 4, l3 = 32 + rng() * 4;
    G.lapTimes = [l1, l2, l3];
    G.elapsed = l1 + l2 + l3;
    G.lapStart = G.elapsed - l3;
    G.lap = TOTAL_LAPS;
    G.distance = TOTAL_LAPS * LAP_LENGTH + START_BEHIND;
    G.nearMisses = 11 + Math.floor(rng() * 8);
    G.score = G.distance + G.nearMisses * 50 + Math.floor(rng() * 150);
    G.speed = 0; G.targetSpeed = 0;
    G.traffic = [];
    G.state = STATE.FINISH;
    if (Math.floor(G.score) > G.best) G.best = Math.floor(G.score);
  }
}
