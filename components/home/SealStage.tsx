"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

const MAX_TILT = 11; // degrees, either way

/**
 * Tilts the seal toward the pointer (mouse and pen only; never on touch, never under
 * reduced motion). Writes the transform straight to the element, so moving the pointer
 * doesn't re-render React.
 */
export function SealStage({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  function seal() {
    return ref.current?.querySelector<HTMLElement>(".seal") ?? null;
  }

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const b = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - b.left) / b.width - 0.5) * MAX_TILT * 2);
    const y = Math.round(((e.clientY - b.top) / b.height - 0.5) * MAX_TILT * 2);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = seal();
      if (el) el.style.transform = `rotateX(${-y}deg) rotateY(${x}deg) translate(${x * 0.6}px, ${y * 0.6}px)`;
    });
  }

  function onLeave() {
    cancelAnimationFrame(frame.current);
    const el = seal();
    if (el) el.style.transform = "none";
  }

  return (
    <div ref={ref} className={className} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </div>
  );
}
