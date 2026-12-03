// Deterministic seeded PRNG (mulberry32).
// Used by the screenshot states so the same seed always builds the
// same scene: ?shot=play&seed=1 renders a byte-identical frame on
// every load, and a different seed renders a different one.

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
