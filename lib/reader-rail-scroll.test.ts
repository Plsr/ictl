import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nextReaderRailVisibility } from "./reader-rail-scroll";

const PAGE = {
  innerHeight: 800,
  scrollHeight: 4000,
};

function decide(
  overrides: Partial<Parameters<typeof nextReaderRailVisibility>[0]> & {
    scrollY: number;
    lastY: number;
    visible: boolean;
  },
) {
  return nextReaderRailVisibility({
    focused: false,
    hovered: false,
    ...PAGE,
    ...overrides,
  });
}

describe("nextReaderRailVisibility", () => {
  it("keeps the rail visible in the top zone", () => {
    assert.deepEqual(
      decide({ scrollY: 24, lastY: 180, visible: false }),
      { visible: true, lastY: 24 },
    );
  });

  it("fades the rail out after a downward scroll past the threshold", () => {
    assert.deepEqual(
      decide({ scrollY: 220, lastY: 200, visible: true }),
      { visible: false, lastY: 220 },
    );
  });

  it("fades the rail in after an upward scroll past the threshold", () => {
    assert.deepEqual(
      decide({ scrollY: 480, lastY: 500, visible: false }),
      { visible: true, lastY: 480 },
    );
  });

  it("keeps the current state for jitter below the threshold", () => {
    assert.deepEqual(
      decide({ scrollY: 206, lastY: 200, visible: true }),
      { visible: true, lastY: 200 },
    );
    assert.deepEqual(
      decide({ scrollY: 194, lastY: 200, visible: false }),
      { visible: false, lastY: 200 },
    );
  });

  it("fades the rail out when a downward scroll arrives at the bottom", () => {
    assert.deepEqual(
      decide({
        scrollY: 3200,
        lastY: 3100,
        visible: true,
        innerHeight: 800,
        scrollHeight: 4000,
      }),
      { visible: false, lastY: 3200 },
    );
  });

  it("does not reveal the rail from bottom overscroll bounce", () => {
    assert.deepEqual(
      decide({
        scrollY: 3210,
        lastY: 3200,
        visible: false,
        innerHeight: 800,
        scrollHeight: 4000,
      }),
      { visible: false, lastY: 3200 },
    );
    assert.deepEqual(
      decide({
        scrollY: 3199,
        lastY: 3200,
        visible: false,
        innerHeight: 800,
        scrollHeight: 4000,
      }),
      { visible: false, lastY: 3199 },
    );
  });

  it("keeps the rail visible while a control is focused or hovered", () => {
    assert.deepEqual(
      decide({
        scrollY: 220,
        lastY: 200,
        visible: true,
        focused: true,
      }),
      { visible: true, lastY: 220 },
    );
    assert.deepEqual(
      decide({
        scrollY: 220,
        lastY: 200,
        visible: true,
        hovered: true,
      }),
      { visible: true, lastY: 220 },
    );
  });
});
