"use client";

import { useEffect, useRef, useState } from "react";

type HeaderState = "full" | "compact" | "hidden";

export function SmartHeader({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<HeaderState>("full");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let previousY = window.scrollY;
    let accumulatedDelta = 0;

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - previousY;
      previousY = currentY;

      if (window.innerWidth >= 1024) {
        setState("full");
        accumulatedDelta = 0;
        return;
      }

      if (currentY <= 24) {
        setState("full");
        accumulatedDelta = 0;
        return;
      }

      // Keep the header available while a menu, search field, or other
      // header control has keyboard focus.
      if (containerRef.current?.contains(document.activeElement)) {
        setState("compact");
        accumulatedDelta = 0;
        return;
      }

      if (Math.abs(delta) < 1) return;
      accumulatedDelta += delta;

      if (accumulatedDelta > 12 && currentY > 100) {
        setState("hidden");
        accumulatedDelta = 0;
      } else if (accumulatedDelta < -10) {
        setState("compact");
        accumulatedDelta = 0;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  return (
    <div ref={containerRef} className="cc-smart-header" data-header-state={state}>
      {children}
    </div>
  );
}
