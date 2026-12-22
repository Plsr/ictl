import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampReadingProgress,
  computeReadingProgress,
  formatProgressMeta,
  scrollYForProgress,
  isLayoutScrollTick,
  shouldResumeProgress,
  shouldSaveReadingProgress,
} from "./reading-progress";

const METRICS = {
  scrollY: 400,
  viewportHeight: 800,
  proseTop: 200,
  proseHeight: 2800,
};

describe("clampReadingProgress", () => {
  it("rounds and clamps into 0..100", () => {
    assert.equal(clampReadingProgress(42.4), 42);
    assert.equal(clampReadingProgress(42.5), 43);
    assert.equal(clampReadingProgress(-8), 0);
    assert.equal(clampReadingProgress(140), 100);
  });

  it("returns 0 for NaN and infinities", () => {
    assert.equal(clampReadingProgress(Number.NaN), 0);
    assert.equal(clampReadingProgress(Number.POSITIVE_INFINITY), 0);
    assert.equal(clampReadingProgress(Number.NEGATIVE_INFINITY), 0);
  });
});

describe("computeReadingProgress", () => {
  it("measures progress through the prose container", () => {
    // scrollableHeight = 2800 - 800 = 2000; scrolled into prose = 400 - 200 = 200
    assert.equal(computeReadingProgress(METRICS), 10);
  });

  it("returns 0 at the start of the prose and 100 at the end", () => {
    assert.equal(
      computeReadingProgress({ ...METRICS, scrollY: 200 }),
      0,
    );
    assert.equal(
      computeReadingProgress({ ...METRICS, scrollY: 2200 }),
      100,
    );
  });

  it("clamps values outside the prose range", () => {
    assert.equal(computeReadingProgress({ ...METRICS, scrollY: 0 }), 0);
    assert.equal(computeReadingProgress({ ...METRICS, scrollY: 5000 }), 100);
  });

  it("returns 0 when the prose cannot scroll", () => {
    assert.equal(
      computeReadingProgress({ ...METRICS, proseHeight: 800 }),
      0,
    );
    assert.equal(
      computeReadingProgress({ ...METRICS, proseHeight: 400 }),
      0,
    );
  });

  it("returns 0 for NaN measurements", () => {
    assert.equal(
      computeReadingProgress({ ...METRICS, scrollY: Number.NaN }),
      0,
    );
    assert.equal(
      computeReadingProgress({ ...METRICS, proseHeight: Number.NaN }),
      0,
    );
  });
});

describe("scrollYForProgress", () => {
  const restore = {
    viewportHeight: METRICS.viewportHeight,
    proseTop: METRICS.proseTop,
    proseHeight: METRICS.proseHeight,
    maxScrollY: 3200,
  };

  it("maps a saved percentage back onto the prose scroll range", () => {
    assert.equal(scrollYForProgress(10, restore), 400);
    assert.equal(scrollYForProgress(0, restore), 200);
    assert.equal(scrollYForProgress(100, restore), 2200);
  });

  it("clamps to valid page scroll bounds", () => {
    assert.equal(
      scrollYForProgress(100, { ...restore, maxScrollY: 1500 }),
      1500,
    );
    assert.equal(
      scrollYForProgress(0, { ...restore, proseTop: -40 }),
      0,
    );
  });

  it("returns a clamped start position when the prose cannot scroll", () => {
    assert.equal(
      scrollYForProgress(42, { ...restore, proseHeight: 500 }),
      200,
    );
  });

  it("returns 0 for NaN inputs", () => {
    assert.equal(scrollYForProgress(Number.NaN, restore), 0);
    assert.equal(
      scrollYForProgress(42, { ...restore, maxScrollY: Number.NaN }),
      0,
    );
  });
});

describe("shouldResumeProgress", () => {
  it("resumes only without a hash and inside the open interval", () => {
    assert.equal(shouldResumeProgress(42, false), true);
    assert.equal(shouldResumeProgress(5, false), true);
    assert.equal(shouldResumeProgress(97, false), true);
    assert.equal(shouldResumeProgress(42, false, 49), true);
  });

  it("does not resume at the edges, with a hash, away from the top, or for invalid values", () => {
    assert.equal(shouldResumeProgress(4, false), false);
    assert.equal(shouldResumeProgress(98, false), false);
    assert.equal(shouldResumeProgress(0, false), false);
    assert.equal(shouldResumeProgress(100, false), false);
    assert.equal(shouldResumeProgress(42, true), false);
    assert.equal(shouldResumeProgress(42, false, 50), false);
    assert.equal(shouldResumeProgress(Number.NaN, false), false);
    assert.equal(shouldResumeProgress(42, false, Number.NaN), false);
  });
});

describe("formatProgressMeta", () => {
  it("formats in-progress percentages", () => {
    assert.equal(formatProgressMeta(42), "42% READ");
    assert.equal(formatProgressMeta(1), "1% READ");
    assert.equal(formatProgressMeta(99), "99% READ");
  });

  it("hides empty and completed progress", () => {
    assert.equal(formatProgressMeta(0), null);
    assert.equal(formatProgressMeta(100), null);
    assert.equal(formatProgressMeta(-1), null);
    assert.equal(formatProgressMeta(Number.NaN), null);
  });
});

describe("isLayoutScrollTick", () => {
  it("detects document or viewport size changes on a scroll tick", () => {
    assert.equal(
      isLayoutScrollTick(
        { scrollHeight: 4000, innerHeight: 800 },
        { scrollHeight: 4200, innerHeight: 800 },
      ),
      true,
    );
    assert.equal(
      isLayoutScrollTick(
        { scrollHeight: 4000, innerHeight: 800 },
        { scrollHeight: 4000, innerHeight: 700 },
      ),
      true,
    );
    assert.equal(
      isLayoutScrollTick(
        { scrollHeight: 4000, innerHeight: 800 },
        { scrollHeight: 4000, innerHeight: 800 },
      ),
      false,
    );
  });

  it("ignores non-finite measurements", () => {
    assert.equal(
      isLayoutScrollTick(
        { scrollHeight: Number.NaN, innerHeight: 800 },
        { scrollHeight: 4000, innerHeight: 800 },
      ),
      false,
    );
  });
});

describe("shouldSaveReadingProgress", () => {
  it("saves when progress moves by at least 2% or reaches 100", () => {
    assert.equal(shouldSaveReadingProgress(40, 42), true);
    assert.equal(shouldSaveReadingProgress(40, 41), false);
    assert.equal(shouldSaveReadingProgress(99, 100), true);
    assert.equal(shouldSaveReadingProgress(42, 42), false);
  });
});
