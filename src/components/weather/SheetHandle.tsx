"use client";

import { useEffect, useRef, type PointerEvent } from "react";

export function SheetHandle({ onDismiss }: { onDismiss: () => void }) {
  const drag = useRef<{
    x: number;
    y: number;
    sheet: HTMLElement;
    transform: string;
  } | null>(null);
  function reset() {
    const current = drag.current;
    if (current) current.sheet.style.transform = current.transform;
    drag.current = null;
  }
  useEffect(() => reset, []);

  function pointer(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    if (event.type === "pointerdown") {
      if (
        event.pointerType !== "touch" ||
        !matchMedia("(max-width: 899px)").matches
      )
        return;
      const sheet =
        event.currentTarget.closest<HTMLElement>("[popover], dialog");
      if (!sheet) return;
      reset();
      drag.current = {
        x: event.clientX,
        y: event.clientY,
        sheet,
        transform: sheet.style.transform,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const current = drag.current;
    if (!current) return;
    const x = Math.abs(event.clientX - current.x);
    const y = event.clientY - current.y;
    if (event.type === "pointermove" && (x <= 12 || x <= Math.abs(y))) {
      current.sheet.style.transform = `translateY(${Math.max(0, y)}px)`;
      return;
    }
    reset();
    if (event.type === "pointerup" && y >= 80 && y > x) onDismiss();
  }

  return (
    <div
      className="sheet-grab"
      aria-hidden="true"
      style={{ touchAction: "none" }}
      onPointerDown={pointer}
      onPointerMove={pointer}
      onPointerUp={pointer}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
    />
  );
}
