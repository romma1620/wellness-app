import { describe, expect, it } from "vitest";
import {
  createFlake,
  DEFAULT_SNOW,
  flakeCount,
  isSnowSeason,
  parseSnowPref,
  serializeSnowPref,
  stepFlake,
} from "./snow";

/** Детермінований генератор: тести не мають залежати від Math.random. */
function seq(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

describe("isSnowSeason", () => {
  it("грудень, січень і лютий — зима", () => {
    expect(isSnowSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isSnowSeason(new Date(2026, 11, 31))).toBe(true);
    expect(isSnowSeason(new Date(2027, 0, 15))).toBe(true);
    expect(isSnowSeason(new Date(2028, 1, 29))).toBe(true);
  });

  it("решта року — без снігу", () => {
    expect(isSnowSeason(new Date(2026, 10, 30))).toBe(false);
    expect(isSnowSeason(new Date(2027, 2, 1))).toBe(false);
    expect(isSnowSeason(new Date(2027, 6, 15))).toBe(false);
  });
});

describe("parseSnowPref", () => {
  it("розбирає збережені значення туди й назад", () => {
    expect(parseSnowPref(serializeSnowPref(true))).toBe(true);
    expect(parseSnowPref(serializeSnowPref(false))).toBe(false);
  });

  it("нема запису чи сміття → за замовчуванням увімкнено", () => {
    expect(DEFAULT_SNOW).toBe(true);
    expect(parseSnowPref(null)).toBe(true);
    expect(parseSnowPref("maybe")).toBe(true);
  });
});

describe("flakeCount", () => {
  it("масштабується з площею, але в межах 20..90", () => {
    expect(flakeCount(390, 844)).toBe(55);
    expect(flakeCount(100, 100)).toBe(20);
    expect(flakeCount(2560, 1440)).toBe(90);
  });
});

describe("createFlake", () => {
  it("ближні сніжинки більші, швидші й яскравіші за дальні", () => {
    const far = createFlake(400, 800, seq(0), true);
    const near = createFlake(400, 800, seq(1), true);
    expect(near.r).toBeGreaterThan(far.r);
    expect(near.vy).toBeGreaterThan(far.vy);
    expect(near.alpha).toBeGreaterThan(far.alpha);
  });

  it("нова сніжинка народжується над верхнім краєм", () => {
    const f = createFlake(400, 800, seq(0.5), false);
    expect(f.y).toBeLessThan(0);
  });
});

describe("stepFlake", () => {
  it("падає вниз", () => {
    const f = createFlake(400, 800, seq(0.5), true);
    const y0 = f.y;
    stepFlake(f, 0.1, 0, 400, 800, seq(0.5));
    expect(f.y).toBeGreaterThan(y0);
  });

  it("після нижнього краю перероджується згори", () => {
    const f = createFlake(400, 800, seq(0.5), true);
    f.y = 805;
    stepFlake(f, 0.1, 0, 400, 800, seq(0.5));
    expect(f.y).toBeLessThan(0);
  });

  it("виходячи за бічний край, з'являється з протилежного", () => {
    const f = createFlake(400, 800, seq(0.5), true);
    f.x = 401 + f.r;
    f.y = 100;
    stepFlake(f, 0, 0, 400, 800, seq(0.5));
    expect(f.x).toBeLessThan(10);
    expect(f.y).toBe(100);
  });
});
