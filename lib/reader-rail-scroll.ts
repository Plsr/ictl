export const READER_RAIL_TOP_ZONE_PX = 40;
export const READER_RAIL_DIRECTION_DELTA_PX = 10;
export const READER_RAIL_BOTTOM_EPSILON_PX = 2;

export type ReaderRailScrollInput = {
  scrollY: number;
  lastY: number;
  visible: boolean;
  innerHeight: number;
  scrollHeight: number;
  focused: boolean;
  hovered: boolean;
};

export type ReaderRailScrollResult = {
  visible: boolean;
  lastY: number;
};

export function clampReaderRailScrollY(
  scrollY: number,
  innerHeight: number,
  scrollHeight: number,
): number {
  const maxY = Math.max(0, scrollHeight - innerHeight);
  return Math.min(Math.max(0, scrollY), maxY);
}

export function nextReaderRailVisibility(
  input: ReaderRailScrollInput,
): ReaderRailScrollResult {
  const currentY = clampReaderRailScrollY(
    input.scrollY,
    input.innerHeight,
    input.scrollHeight,
  );

  if (currentY <= READER_RAIL_TOP_ZONE_PX) {
    return { visible: true, lastY: currentY };
  }

  const atBottom =
    currentY + input.innerHeight >=
    input.scrollHeight - READER_RAIL_BOTTOM_EPSILON_PX;
  const delta = currentY - input.lastY;

  // Rubber-banding at the bottom can look like an upward scroll.
  if (atBottom && delta < 0) {
    return { visible: input.visible, lastY: currentY };
  }

  if (delta >= READER_RAIL_DIRECTION_DELTA_PX) {
    return {
      visible: input.focused || input.hovered,
      lastY: currentY,
    };
  }

  if (delta <= -READER_RAIL_DIRECTION_DELTA_PX) {
    return { visible: true, lastY: currentY };
  }

  return { visible: input.visible, lastY: input.lastY };
}
