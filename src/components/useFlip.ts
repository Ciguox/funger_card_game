import { useLayoutEffect, useRef, type RefObject } from "react";
import { motionMs } from "./motion";

/**
 * Recoloca con animación (FLIP) los elementos con `data-flip-id` de un contenedor cuando entra o sale alguno:
 * cada uno se desliza desde su posición anterior. No anima los cambios sin altas ni bajas (selección, hover…).
 */
export function useFlip(containerRef: RefObject<HTMLElement | null>, duration = 360) {
  const previous = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const origin = container.getBoundingClientRect();
    const elements = [...container.querySelectorAll<HTMLElement>("[data-flip-id]")];
    const next = new Map(elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return [element.dataset.flipId!, { x: rect.left - origin.left, y: rect.top - origin.top }];
    }));
    const changed = next.size !== previous.current.size || [...next.keys()].some((id) => !previous.current.has(id));
    if (changed && motionMs(duration) > 0) {
      for (const element of elements) {
        const before = previous.current.get(element.dataset.flipId!);
        const after = next.get(element.dataset.flipId!)!;
        if (!before || (Math.abs(before.x - after.x) < 1 && Math.abs(before.y - after.y) < 1)) continue;
        element.animate?.(
          [{ transform: `translate(${before.x - after.x}px, ${before.y - after.y}px)` }, { transform: "translate(0, 0)" }],
          { duration: motionMs(duration), easing: "cubic-bezier(.2, .8, .2, 1)" },
        );
      }
    }
    previous.current = next;
  });
}
