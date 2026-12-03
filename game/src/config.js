// Neon Rush — shared constants.
// Every tuning number lives here so the rest of the code stays readable
// and the race feel is defined in exactly one place.

export const W = 480;
export const H = 720;

// Race structure: 3 laps; distance is measured in metres
// (12 px of scroll = 1 m, so a 1100 m lap takes ~31 s at demo speed,
// ~44 s at cruise).
export const LAP_LENGTH = 1100; // metres per lap
export const TOTAL_LAPS = 3;
export const START_BEHIND = 12; // car starts this many metres behind the line
export const PX_PER_METRE = 12;

// Road geometry: 3 lanes inside a slightly trapezoid road.
export const ROAD_LEFT = 70;
export const ROAD_RIGHT = 410; // at the bottom of the screen
export const LANE_COUNT = 3;
export const LANE_W = (ROAD_RIGHT - ROAD_LEFT) / LANE_COUNT;

export function laneCenter(i) {
  return ROAD_LEFT + LANE_W * (i + 0.5);
}

// Speeds, in px per second of world scroll.
export const MAX_SPEED = 620; // full throttle
export const CRUISE = 300;
export const BRAKE_SPEED = 120;
export const STEER_SPEED = 430;

// Game states.
export const STATE = { MENU: 0, PLAY: 1, PAUSE: 2, OVER: 3, FINISH: 4, READY: 5 };

// Palette.
export const COLOR_PLAYER = "#00e5ff";
export const TRAFFIC_COLORS = ["#ff2d95", "#00e5ff", "#ffe600"];
