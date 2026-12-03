// Neon Rush — boot and game loop.
// Parses the URL modes, wires input + world + render together and
// drives the requestAnimationFrame loop.
//
// Modes:
//   (none)                    menu, keyboard / touch play
//   ?demo=1                   demo autopilot plays the full race
//   ?shot=start|play|end      frozen deterministic screenshot frame
//   &seed=N                   seed for the shot states (default 1)

import { STATE } from "./config.js";
import { G, reset, update, setupShot, startGame } from "./world.js";
import { keys, touch, bindInput } from "./input.js";
import { render } from "./render.js";

var canvas = document.getElementById("game");
var ctx = canvas.getContext("2d");

var DEMO = /[?&]demo=1/.test(location.search);

// Deterministic screenshot states: ?shot=start|play|end&seed=N
var SHOT = null, SEED = 1;
(function () {
  var m = /[?&]shot=(start|play|end)/.exec(location.search);
  if (m) SHOT = m[1];
  var s = /[?&]seed=(\d+)/.exec(location.search);
  if (s) SEED = parseInt(s[1], 10) || 1;
})();

G.state = DEMO ? STATE.PLAY : STATE.MENU;

bindInput(canvas, {
  isShot: function () { return !!SHOT; },
  getState: function () { return G.state; },
  setState: function (s) { G.state = s; },
  startGame: function () { startGame(DEMO, SHOT); },
}, STATE);

// ------------------------------- loop --------------------------------
reset(DEMO);
if (SHOT) setupShot(SHOT, SEED);
else if (DEMO) G.state = STATE.PLAY;

var lastTs = 0;
function frame(ts) {
  var dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  update(dt, { demo: DEMO, shot: SHOT, keys: keys, touchDir: touch.dir });
  render(ctx, G, DEMO);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
