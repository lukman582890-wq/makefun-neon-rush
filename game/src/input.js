// Keyboard + touch input state.
// The world module reads `keys` and `touch.dir`; this module only
// tracks them and forwards start / pause intents to the callbacks
// the boot code supplies.

export const keys = {};
export const touch = { dir: 0 }; // -1 left, +1 right, 0 none

function pointerX(canvas, clientX) {
  var r = canvas.getBoundingClientRect();
  return (clientX - r.left) / r.width;
}

// hooks: { isShot(), getState(), startGame(), togglePause() }
// STATE values are passed in to avoid a config import cycle in tests.
export function bindInput(canvas, hooks, STATE) {
  window.addEventListener("keydown", function (e) {
    if (hooks.isShot()) return;
    keys[e.code] = true;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].indexOf(e.code) >= 0) e.preventDefault();
    var state = hooks.getState();
    if (e.code === "KeyP" && state === STATE.PLAY) hooks.setState(STATE.PAUSE);
    else if (e.code === "KeyP" && state === STATE.PAUSE) hooks.setState(STATE.PLAY);
    if ((e.code === "Enter" || e.code === "Space") && state === STATE.MENU) hooks.startGame();
    if ((e.code === "KeyR" || e.code === "Enter" || e.code === "Space") && (state === STATE.OVER || state === STATE.FINISH)) hooks.startGame();
  });
  window.addEventListener("keyup", function (e) { keys[e.code] = false; });

  canvas.addEventListener("touchstart", function (e) {
    e.preventDefault();
    var state = hooks.getState();
    if (state === STATE.MENU || state === STATE.OVER || state === STATE.FINISH) { hooks.startGame(); return; }
    var t = e.changedTouches[0];
    touch.dir = pointerX(canvas, t.clientX) < 0.5 ? -1 : 1;
  }, { passive: false });
  canvas.addEventListener("touchmove", function (e) {
    e.preventDefault();
    var t = e.changedTouches[0];
    touch.dir = pointerX(canvas, t.clientX) < 0.5 ? -1 : 1;
  }, { passive: false });
  canvas.addEventListener("touchend", function (e) { e.preventDefault(); touch.dir = 0; }, { passive: false });
  canvas.addEventListener("mousedown", function () {
    var state = hooks.getState();
    if (state === STATE.MENU || state === STATE.OVER || state === STATE.FINISH) hooks.startGame();
  });
}
