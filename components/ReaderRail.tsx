"use client";

import { nextReaderRailVisibility } from "@/lib/reader-rail-scroll";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function ReaderRail({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  const lastYRef = useRef(0);
  const visibleRef = useRef(true);
  const railRef = useRef<HTMLDivElement>(null);

  const applyVisible = (nextVisible: boolean) => {
    visibleRef.current = nextVisible;
    setVisible(nextVisible);
  };

  useEffect(() => {
    lastYRef.current = Math.max(0, window.scrollY);

    const onScroll = () => {
      const rail = railRef.current;
      const next = nextReaderRailVisibility({
        scrollY: window.scrollY,
        lastY: lastYRef.current,
        visible: visibleRef.current,
        innerHeight: window.innerHeight,
        scrollHeight: document.documentElement.scrollHeight,
        focused: Boolean(rail?.contains(document.activeElement)),
        hovered: Boolean(rail?.matches(":hover")),
      });
      lastYRef.current = next.lastY;
      applyVisible(next.visible);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div
      ref={railRef}
      className={[
        "min-w-0 scroll-mt-20",
        "xl:sticky xl:top-20 xl:self-start xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto",
        "xl:-mx-3 xl:px-3",
        "xl:transition-opacity xl:duration-200 motion-reduce:transition-none",
        visible ? "xl:opacity-100 xl:pointer-events-auto" : "xl:opacity-0 xl:pointer-events-none",
      ].join(" ")}
      onFocus={() => {
        applyVisible(true);
      }}
    >
      {children}
    </div>
  );
}
