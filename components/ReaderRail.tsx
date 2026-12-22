"use client";

import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";

const TOP_ZONE_PX = 40;
const DIRECTION_DELTA_PX = 10;
const BOTTOM_EPSILON_PX = 2;

export function ReaderRail({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  const lastYRef = useRef(0);
  const focusedRef = useRef(false);
  const hoveredRef = useRef(false);

  useEffect(() => {
    lastYRef.current = Math.max(0, window.scrollY);

    const onScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const lastY = lastYRef.current;

      if (currentY <= TOP_ZONE_PX) {
        lastYRef.current = currentY;
        setVisible(true);
        return;
      }

      const atBottom =
        currentY + window.innerHeight >=
        document.documentElement.scrollHeight - BOTTOM_EPSILON_PX;
      if (atBottom) {
        lastYRef.current = currentY;
        return;
      }

      const delta = currentY - lastY;
      if (delta >= DIRECTION_DELTA_PX) {
        lastYRef.current = currentY;
        if (!focusedRef.current && !hoveredRef.current) {
          setVisible(false);
        }
        return;
      }

      if (delta <= -DIRECTION_DELTA_PX) {
        lastYRef.current = currentY;
        setVisible(true);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const reveal = () => {
    focusedRef.current = true;
    setVisible(true);
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      focusedRef.current = false;
    }
  };

  return (
    <div
      className={[
        "min-w-0 scroll-mt-20",
        "xl:sticky xl:top-20 xl:self-start xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto",
        "xl:transition-opacity xl:duration-200 motion-reduce:transition-none",
        visible ? "xl:opacity-100 xl:pointer-events-auto" : "xl:opacity-0 xl:pointer-events-none",
      ].join(" ")}
      onFocus={reveal}
      onBlur={onBlur}
      onMouseEnter={() => {
        hoveredRef.current = true;
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
      }}
    >
      {children}
    </div>
  );
}
